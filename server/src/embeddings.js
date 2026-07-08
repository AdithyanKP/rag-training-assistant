import { config } from './config.js';

export function hashEmbedding(text, size = config.vectorSize) {
  const vector = Array(size).fill(0);
  const words = text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];

  for (const word of words) {
    let hash = 2166136261;
    for (let i = 0; i < word.length; i += 1) {
      hash ^= word.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    vector[Math.abs(hash) % size] += 1;
  }

  const norm = Math.hypot(...vector) || 1;
  return vector.map((value) => value / norm);
}

export async function embed(text) {
  try {
    const response = await fetch(`${config.ollamaUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.embedModel, prompt: text })
    });

    if (!response.ok) throw new Error(`Ollama embeddings failed: ${response.status}`);
    const data = await response.json();
    if (Array.isArray(data.embedding)) return data.embedding;
  } catch (error) {
    console.warn(`Using deterministic fallback embeddings: ${error.message}`);
  }

  return hashEmbedding(text);
}
