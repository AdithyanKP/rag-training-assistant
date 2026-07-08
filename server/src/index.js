import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { createChat } from './chatService.js';
import { getRandomTip, getUserScores, migrate } from './db.js';

const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get('/health', (_request, response) => {
  response.json({ ok: true });
});

app.get('/tip', async (request, response, next) => {
  try {
    const tip = await getRandomTip(String(request.query.language || 'en'));
    response.json(tip);
  } catch (error) {
    next(error);
  }
});

app.get('/user/:id/scores', async (request, response, next) => {
  try {
    const scores = await getUserScores(Number(request.params.id));
    response.json(scores);
  } catch (error) {
    next(error);
  }
});

app.post('/chat', async (request, response, next) => {
  try {
    const { message, userId = 1, language = 'en' } = request.body;
    if (!message || typeof message !== 'string') {
      response.status(400).json({ error: 'message is required' });
      return;
    }

    const chat = await createChat({
      message,
      userId: Number(userId),
      language
    });

    response.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive'
    });

    response.write(`event: sources\ndata: ${JSON.stringify(chat.sources)}\n\n`);
    for await (const token of chat.stream) {
      response.write(`event: token\ndata: ${JSON.stringify(token)}\n\n`);
    }
    response.write('event: done\ndata: {}\n\n');
    response.end();
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: 'Internal server error', detail: error.message });
});

migrate()
  .then(() => {
    app.listen(config.port, () => {
      console.log(`Training bot API listening on http://localhost:${config.port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start API:', error);
    process.exit(1);
  });
