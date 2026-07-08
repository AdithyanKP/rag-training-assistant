import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPrompt } from '../src/llm.js';

test('buildPrompt creates a concise generation prompt from retrieved context', () => {
  const prompt = buildPrompt({
    message: 'What is a list comprehension in Python?',
    language: 'en',
    context: [
      {
        payload: {
          article: 'python-basics.md',
          content: 'A list comprehension builds a new list from an iterable.'
        }
      }
    ],
    databaseFacts: ''
  });

  assert.match(prompt, /You are answering in English/);
  assert.match(prompt, /Context:/);
  assert.match(prompt, /python-basics\.md/);
  assert.match(prompt, /Question:\nWhat is a list comprehension in Python\?/);
  assert.match(prompt, /Final answer:/);
  assert.doesNotMatch(prompt, /Learner:/);
});
