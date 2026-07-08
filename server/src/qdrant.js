import { config } from './config.js';

async function qdrant(path, options = {}) {
  const response = await fetch(`${config.qdrantUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Qdrant ${response.status}: ${body}`);
  }

  return response.json();
}

export async function ensureCollection(vectorSize = config.vectorSize) {
  const existing = await fetch(`${config.qdrantUrl}/collections/${config.qdrantCollection}`);
  if (existing.ok) return;

  await qdrant(`/collections/${config.qdrantCollection}`, {
    method: 'PUT',
    body: JSON.stringify({
      vectors: { size: vectorSize, distance: 'Cosine' }
    })
  });
}

export async function upsertChunks(points) {
  await qdrant(`/collections/${config.qdrantCollection}/points?wait=true`, {
    method: 'PUT',
    body: JSON.stringify({ points })
  });
}

export async function searchChunks(vector, limit = 4) {
  const data = await qdrant(`/collections/${config.qdrantCollection}/points/search`, {
    method: 'POST',
    body: JSON.stringify({
      vector,
      limit,
      with_payload: true
    })
  });

  return data.result || [];
}
