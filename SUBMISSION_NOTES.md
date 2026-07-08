# Submission Notes

## What This Project Demonstrates

This project is a multilingual AI training bot built as a practical RAG application. It combines a React chat UI, an Express API, PostgreSQL, Qdrant, Markdown knowledge-base ingestion, and a local Ollama model.

The implementation focuses on a reliable end-to-end product flow rather than only a model wrapper:

1. The user sends a chat message from the frontend.
2. The API detects whether the request needs database facts or knowledge-base retrieval.
3. Learning questions retrieve relevant Markdown chunks from Qdrant.
4. Score, leaderboard, and tip questions query PostgreSQL.
5. The final prompt combines the user question, retrieved context, selected language, and database facts.
6. Ollama generates a concise answer, and the API streams it back to the UI.

## Key Engineering Decisions

- **RAG-first design:** The bot grounds learning answers in local Markdown articles instead of relying only on the model's memory.
- **Database-aware responses:** User scores, tips, leaderboard data, quiz information, and profiles live in PostgreSQL and are queried when relevant.
- **Local model only:** The system uses Ollama, matching the assignment constraint of avoiding paid hosted APIs.
- **Vector retrieval:** Qdrant stores article chunks and supports semantic retrieval before generation.
- **Resilient fallbacks:** Embeddings and answer generation include deterministic fallback behavior so the app remains testable even when Ollama is unavailable or memory-constrained.
- **Simple prompt shape:** The final LLM prompt uses a direct `Context / Question / Final answer` structure to reduce prompt echoing and improve small local model behavior.
- **Multilingual control:** The API normalizes the selected language to English, Hindi, or Spanish before prompting the model.

## Demo Script

Use these questions to show the core features:

```text
What is a list comprehension in Python?
```

Expected: The bot answers from `python-basics.md` and displays the source article.

```text
Why is input validation important?
```

Expected: The bot retrieves from `web-security.md`.

```text
How did I do on my last quiz?
```

Expected: The bot queries PostgreSQL and answers using Priya's latest quiz attempt.

```text
Who is on the leaderboard?
```

Expected: The bot queries recent quiz attempts and returns ranked learners.

```text
Give me today's tip
```

Expected: The bot queries the `tips` table and responds in the selected UI language.

## Tradeoffs And Next Steps

- Chat memory is currently kept in the frontend UI session, but full persistent conversation memory is intentionally left out to keep the machine-test scope focused and reliable.
- A production version could store chat turns by `sessionId` in PostgreSQL and include a short rolling summary in the prompt.
- The current intent detection is lightweight keyword matching. A production version could use a classifier or structured tool-calling pattern.
- Local LLM quality depends on the available machine memory and selected Ollama model. The project includes fallbacks to keep the RAG and database paths demonstrable.

## How To Review

Start with:

- `README.md` for setup.
- `CODE_FLOW.md` for the full system walkthrough.
- `server/src/chatService.js` for orchestration.
- `server/src/retrieval.js` for RAG retrieval.
- `server/src/llm.js` for prompt construction and streaming.
- `server/src/db.js` and `server/src/seed.js` for database schema and sample data.
