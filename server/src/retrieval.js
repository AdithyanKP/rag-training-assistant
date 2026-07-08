import { embed } from './embeddings.js';
import { loadMarkdownChunks } from './kb.js';
import { searchChunks } from './qdrant.js';

const stopWords = new Set([
  'a',
  'an',
  'and',
  'are',
  'for',
  'how',
  'in',
  'is',
  'me',
  'of',
  'on',
  'or',
  'the',
  'to',
  'what'
]);

function terms(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || []).filter((term) => term.length > 2 && !stopWords.has(term));
}

function lexicalScore(message, content) {
  const queryTerms = new Set(terms(message));
  const contentTerms = terms(content);
  return contentTerms.reduce((score, term) => score + (queryTerms.has(term) ? 1 : 0), 0);
}

async function fallbackSearch(message, limit) {
  const chunks = await loadMarkdownChunks();
  return chunks
    .map((chunk) => ({
      score: lexicalScore(message, `${chunk.title} ${chunk.content}`),
      payload: chunk
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export async function retrieveContext(message, limit = 4) {
  try {
    const vector = await embed(message);
    const results = await searchChunks(vector, limit);
    if (results.length > 0) {
      const scored = results.map((item) => ({
        ...item,
        lexicalScore: lexicalScore(message, `${item.payload.title} ${item.payload.content}`)
      }));
      const filtered = scored.filter((item) => item.lexicalScore > 0);
      return filtered.length > 0 ? filtered : results;
    }
  } catch (error) {
    console.warn(`Qdrant retrieval unavailable, using lexical fallback: ${error.message}`);
  }

  return fallbackSearch(message, limit);
}
