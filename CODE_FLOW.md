# Code Flow Guide

This file explains how the Multilingual Training Bot works from end to end. Use it as a map while reading the code.

## Big Picture

The app is a small RAG chat system:

1. The React client sends a chat message to the Node API.
2. The API decides what kind of request it is.
3. For quiz, score, leaderboard, or tip questions, the API reads PostgreSQL.
4. For learning questions, the API retrieves Markdown article chunks from Qdrant.
5. The API builds a prompt and sends it to Ollama.
6. Ollama streams tokens back to the API.
7. The API forwards those tokens to the browser using Server-Sent Events.

Main services:

- `client`: React + Vite chat UI.
- `api`: Express server.
- `postgres`: stores users, quizzes, attempts, and tips.
- `qdrant`: stores searchable knowledge-base chunks.
- `ollama`: local LLM and embedding server.

## Important Files

- `client/src/App.jsx`: main chat UI and streaming response handling.
- `server/src/index.js`: Express routes and SSE streaming.
- `server/src/chatService.js`: intent detection and chat orchestration.
- `server/src/db.js`: PostgreSQL schema and database queries.
- `server/src/kb.js`: Markdown article loading and chunking.
- `server/src/ingest.js`: converts Markdown chunks into Qdrant points.
- `server/src/embeddings.js`: creates embeddings using Ollama, with a fallback.
- `server/src/qdrant.js`: Qdrant collection, upsert, and search helpers.
- `server/src/retrieval.js`: vector retrieval with lexical fallback.
- `server/src/llm.js`: prompt building and Ollama response streaming.
- `docker-compose.yml`: starts the complete local stack.

## Startup Flow

Run:

```powershell
docker compose up
```

Compose starts the services in this order:

1. `postgres` starts and waits until `pg_isready` passes.
2. `qdrant` starts for vector storage.
3. `ollama` starts and waits until `ollama list` works.
4. `ollama-models` pulls the chat and embedding models.
5. `api` installs dependencies, seeds Postgres, ingests Markdown into Qdrant, and starts Express.
6. `client` installs dependencies and starts Vite on port `5173`.

The browser opens:

```text
http://localhost:5173
```

## Frontend Flow

File: `client/src/App.jsx`

The UI keeps these main pieces of state:

- `language`: selected response language.
- `input`: current text in the message box.
- `isStreaming`: prevents sending another message while a response is streaming.
- `messages`: chat history shown on screen.
- `sessionId`: generated once per browser session.

When the user sends a message:

1. `sendMessage()` adds the user message to `messages`.
2. It also adds an empty assistant message.
3. It sends a `POST /chat` request to the API.
4. It reads the response stream with `response.body.getReader()`.
5. It parses Server-Sent Events using `parseSse()`.
6. For `sources` events, it updates the assistant message source list.
7. For `token` events, it appends text to the assistant message.

The frontend expects the API to stream events like this:

```text
event: sources
data: ["python-basics.md"]

event: token
data: "A "

event: token
data: "list "

event: done
data: {}
```

## API Route Flow

File: `server/src/index.js`

Important routes:

- `GET /health`: used by Docker health checks.
- `GET /tip?language=en`: returns a random tip.
- `GET /user/:id/scores`: returns quiz history for a user.
- `POST /chat`: main chat endpoint.

The `/chat` route:

1. Reads `message`, `userId`, and `language` from the request body.
2. Validates that `message` exists.
3. Calls `createChat()` from `chatService.js`.
4. Starts an SSE response.
5. Sends source article names first.
6. Streams each LLM token as a separate SSE event.
7. Sends a final `done` event.

## Chat Orchestration

File: `server/src/chatService.js`

This file decides how to answer the user.

First, `detectIntent()` checks the message text:

- Leaderboard words return `leaderboard`.
- Quiz or score words return `scores`.
- Tip words return `tip`.
- Everything else returns `rag`.

Then `createChat()` runs the correct path:

- `scores`: calls `getUserScores(userId)`.
- `leaderboard`: calls `getLeaderboard()`.
- `tip`: calls `getRandomTip(language)`.
- `rag`: calls `retrieveContext(message)`.

After that, it builds a prompt using:

- the user message,
- selected language,
- learner profile,
- database facts,
- retrieved article chunks.

Finally, it returns:

```js
{
  sources,
  stream: streamCompletion(prompt)
}
```

The API route uses `sources` for citations and `stream` for the response tokens.

## Database Flow

File: `server/src/db.js`

PostgreSQL stores structured product data:

- `users`: learner profiles.
- `quizzes`: quiz names.
- `quiz_questions`: questions, options, and correct answers.
- `quiz_attempts`: score history per user.
- `tips`: daily tips by language.

The `migrate()` function creates tables if they do not exist.

The `seed.js` script inserts sample users, quizzes, attempts, and tips. It uses `on conflict` and `where not exists` checks so it can run repeatedly without duplicating most data.

Database query helpers:

- `getUser(userId)`: loads learner profile.
- `getRandomTip(language)`: loads one tip, with English fallback.
- `getUserScores(userId)`: loads recent quiz attempts.
- `getLeaderboard()`: calculates top learners from the last 7 days.

## Knowledge Base Flow

Files:

- `server/kb/*.md`
- `server/src/kb.js`
- `server/src/ingest.js`

Markdown articles live in `server/kb`.

`loadMarkdownChunks()`:

1. Reads all `.md` files from `server/kb`.
2. Finds the article title from the first `# Heading`.
3. Splits each article around `##` sections.
4. Returns chunks with this shape:

```js
{
  id,
  article,
  title,
  content
}
```

`ingest.js`:

1. Loads Markdown chunks.
2. Creates an embedding for each chunk.
3. Converts each chunk ID into a deterministic UUID-style Qdrant point ID.
4. Ensures the Qdrant collection exists.
5. Upserts all points into Qdrant.

This makes the Markdown searchable during chat.

## Embeddings and Retrieval

Files:

- `server/src/embeddings.js`
- `server/src/qdrant.js`
- `server/src/retrieval.js`

For learning questions, the system needs relevant article chunks.

`embed(text)` tries to call Ollama:

```text
POST /api/embeddings
```

If Ollama embeddings fail, it uses `hashEmbedding()`, a deterministic local fallback. This keeps the app usable even when the embedding model is not available.

`retrieveContext(message)`:

1. Embeds the user message.
2. Searches Qdrant for similar chunks.
3. Returns the best matches.
4. If Qdrant fails, falls back to lexical keyword search over the Markdown files.

This fallback is useful for demos because the bot can still answer from articles even if vector search is temporarily unavailable.

## LLM Prompt and Streaming

File: `server/src/llm.js`

`buildPrompt()` creates the final instruction sent to Ollama. It includes:

- assistant role,
- response language,
- learner profile,
- database facts,
- retrieved knowledge chunks,
- original user message.

`streamCompletion(prompt)` calls Ollama:

```text
POST /api/generate
```

It asks Ollama to stream JSON lines. Each line can contain a partial response token. The server yields each token back to `index.js`, and `index.js` forwards it to the browser as SSE.

If Ollama chat fails, `streamCompletion()` uses `fallbackTokens()`. That fallback either returns database facts or tells the user that relevant training material was found and Ollama should be started for a fuller answer.

## Example: Learning Question

User asks:

```text
What is a list comprehension in Python?
```

Flow:

1. Browser calls `POST /chat`.
2. `chatService.js` detects intent as `rag`.
3. `retrieval.js` embeds the question.
4. Qdrant returns matching chunks from `python-basics.md`.
5. `llm.js` builds a prompt with those chunks.
6. Ollama generates a conversational answer.
7. API streams tokens to the browser.
8. Browser displays the answer and source article name.

## Example: Score Question

User asks:

```text
How did I do on my last quiz?
```

Flow:

1. Browser calls `POST /chat`.
2. `chatService.js` detects intent as `scores`.
3. `db.js` queries `quiz_attempts`.
4. `formatScores()` turns rows into plain facts.
5. `llm.js` builds a prompt with those facts.
6. Ollama turns the facts into a conversational answer.
7. API streams the answer to the browser.

No Qdrant retrieval is needed for this path.

## Example: Tip Question

User asks:

```text
Give me today's tip
```

Flow:

1. `chatService.js` detects intent as `tip`.
2. `getRandomTip(language)` loads a tip from Postgres.
3. The selected UI language is passed into the prompt.
4. Ollama responds in the selected language.

## Environment Variables

Important values are defined in `.env.example`:

```text
POSTGRES_URL=postgres://postgres:postgres@localhost:5432/training_bot
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=training_chunks
OLLAMA_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=llama3.2
OLLAMA_EMBED_MODEL=nomic-embed-text
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
```

Inside Docker, `docker-compose.yml` overrides some URLs:

- API uses `postgres`, `qdrant`, and `ollama` as service hostnames.
- Browser still uses `localhost` because it runs on your Windows host.

That is why `VITE_API_URL` is `http://localhost:4000`, but the API talks to `http://qdrant:6333` and `http://ollama:11434`.

## How To Read The Code

Recommended order:

1. Start with `docker-compose.yml` to understand the services.
2. Read `server/src/index.js` to see the HTTP API.
3. Read `server/src/chatService.js` to understand answer routing.
4. Read `server/src/db.js` for the database model.
5. Read `server/src/kb.js`, `ingest.js`, and `retrieval.js` for RAG.
6. Read `server/src/llm.js` for prompt and streaming.
7. Read `client/src/App.jsx` to see how the browser consumes the stream.

## Common Debugging Notes

If the API fails during ingest, check:

- Ollama is running.
- The embedding model is pulled.
- Qdrant is reachable.
- Point IDs are valid UUIDs or unsigned integers.

If the UI cannot reach the API, check:

- API is listening on `http://localhost:4000`.
- `VITE_API_URL` points to `http://localhost:4000`.
- CORS `CLIENT_ORIGIN` is `http://localhost:5173`.

If answers are too basic, check:

- Ollama chat model is pulled.
- `server/kb` has relevant Markdown articles.
- `npm run ingest` or the Docker `api` startup completed successfully.

