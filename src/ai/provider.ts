import { createOllama } from "ollama-ai-provider";

// Talks to the local Ollama server. Note ollama-ai-provider expects the base
// URL to include the /api path. Everything stays on localhost.
export const ollama = createOllama({
  baseURL: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434/api",
});

export const MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5:7b-instruct";
