# Multilingual Training Bot

A multilingual AI-powered training assistant built with Node.js, Ollama, and Qdrant. The application uses Retrieval-Augmented Generation (RAG) to answer learner questions by combining vector search over training documents with relevant database information. It supports multilingual interactions, streaming responses, semantic search, and context-aware answers, making it suitable for knowledge bases, internal documentation, and employee training platforms.

For the review/demo summary, see [SUBMISSION_NOTES.md](SUBMISSION_NOTES.md). For a detailed code walkthrough, see [CODE_FLOW.md](CODE_FLOW.md).

## Prerequisites

- Docker Desktop for Windows
- A normal Windows terminal such as PowerShell, Windows Terminal, or Command Prompt
- Node.js 18+ only if you want to run the app outside Docker

## Quick Start

From this folder, create the local environment file:

```powershell
Copy-Item .env.example .env
```

Start the full stack:

```powershell
docker compose up
```

Open `http://localhost:5173`.

Docker Compose starts PostgreSQL, Qdrant, Ollama, pulls the required Ollama models, seeds PostgreSQL, ingests the Markdown knowledge base into Qdrant, then runs the API and React client. The first run can take several minutes while the models download.

Stop everything with:

```powershell
docker compose down
```

To reset all database, vector, and Ollama data:

```powershell
docker compose down -v
```

## Local Development Without Docker App Containers

If you prefer running Node on Windows and only using Docker for infrastructure:

```powershell
Copy-Item .env.example .env
docker compose up -d postgres qdrant ollama
docker compose exec ollama ollama pull tinyllama
docker compose exec ollama ollama pull nomic-embed-text
npm install
npm run seed
npm run ingest
npm run dev
```

In another terminal:

```powershell
npm run dev:client
```

## API

- `POST /chat` streams SSE tokens. Body: `{ "message": "...", "sessionId": "demo", "userId": 1, "language": "en" }`
- `GET /tip?language=en`
- `GET /user/1/scores`

The bot detects score, leaderboard, and tip requests from PostgreSQL. General learning questions use Markdown retrieval from Qdrant and cite source article names.
