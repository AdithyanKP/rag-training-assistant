import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url).pathname });
dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  postgresUrl:
    process.env.POSTGRES_URL ||
    "postgres://postgres:postgres@localhost:5432/training_bot",
  qdrantUrl: process.env.QDRANT_URL || "http://localhost:6333",
  qdrantCollection: process.env.QDRANT_COLLECTION || "training_chunks",
  ollamaUrl: process.env.OLLAMA_URL || "http://localhost:11434",
  chatModel: process.env.OLLAMA_CHAT_MODEL || "tinyllama",
  embedModel: process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  vectorSize: 384,
};
