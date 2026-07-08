import crypto from 'node:crypto';
import { embed } from './embeddings.js';
import { loadMarkdownChunks } from './kb.js';
import { ensureCollection, upsertChunks } from './qdrant.js';

function pointId(text) {
  const hash = crypto.createHash('sha1').update(text).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `${((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16)}${hash.slice(17, 20)}`,
    hash.slice(20, 32)
  ].join('-');
}

async function ingest() {
  const chunks = await loadMarkdownChunks();
  const points = [];

  for (const chunk of chunks) {
    const vector = await embed(`${chunk.title}\n${chunk.content}`);
    points.push({
      id: pointId(chunk.id),
      vector,
      payload: chunk
    });
  }

  await ensureCollection(points[0]?.vector.length || 384);
  await upsertChunks(points);
  console.log(`Indexed ${points.length} knowledge chunks.`);
}

ingest().catch((error) => {
  console.error(error);
  process.exit(1);
});
