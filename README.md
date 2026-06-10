# autokevo — self-hosted terminal-style AI to-do

A personal AI to-do app with a **terminal/REPL aesthetic**, served as an installable **PWA**. You type free-form notes; a **local LLM** (via [Ollama](https://ollama.com)) turns them into structured tasks, informed by your task history. Everything runs on your own laptop — the web app, the database, and the model. Reach it from your phone anywhere over **Tailscale**.

```
  __ _ _   _| |_ ___ | | _____ _   _____
 / _` | | | | __/ _ \| |/ / _ \ \ / / _ \
| (_| | |_| | || (_) |   <  __/\ V / (_) |
 \__,_|\__,_|\__\___/|_|\_\___| \_/ \___/
```

## How it works

```
Phone / Browser (PWA)  --HTTPS over Tailscale-->  Next.js app (laptop)
                                                   |  +-- SQLite (Drizzle)
                                                   +-- Ollama LLM :11434
```

Nothing leaves your machine. The "Vercel AI SDK" used here is just a local npm
library (`ai`) for calling Ollama and enforcing structured (Zod) output — it does
**not** require any cloud hosting.

## Stack

- **Next.js 15** (App Router) + React 19 + TypeScript
- **SQLite** + **Drizzle ORM** (`better-sqlite3`)
- **Ollama** local model, OpenAI-compatible API
- **Vercel AI SDK** (`ai`) + `ollama-ai-provider` + `zod` for structured task output
- Plain-CSS terminal theme, manual PWA (manifest + service worker)

## Prerequisites

- Node.js 20+
- [Ollama](https://ollama.com) installed and running
- (For remote access) [Tailscale](https://tailscale.com) on the laptop + your phone

## Setup

```bash
# 1. Install and start a local model
ollama pull qwen2.5:7b-instruct      # or llama3.1:8b-instruct, llama3.2:3b, etc.
ollama serve                          # usually already running as a service

# 2. Configure env (optional — defaults shown in .env.example)
cp .env.example .env

# 3. Install deps and run
npm install
npm run dev                           # http://localhost:3000
```

The SQLite database is created automatically at `./data/todo.db` on first run.

### Production

```bash
npm run build
npm run start                         # serves on :3000
```

## Remote access over Tailscale

A service worker / PWA needs a secure context (HTTPS), which `tailscale serve`
provides for free on your tailnet:

```bash
# Expose the running app over HTTPS on your tailnet
tailscale serve --bg 3000
tailscale serve status                # shows the https://<machine>.<tailnet>.ts.net URL
```

Open that URL on your phone, then use the browser's **"Add to Home Screen"** to
install the PWA. Because access is gated by Tailscale, only your own devices can
reach the app — it is never exposed to the public internet. Keep the Next.js and
Ollama processes bound to localhost/the tailnet.

## Using the terminal

Type a note and the AI proposes tasks (confirm with `y`/`n`):

```
❯ prep slides for monday review, call the dentist, renew car registration before the 15th
```

Or use terminal-style commands:

| Command          | Description                                     |
| ---------------- | ----------------------------------------------- |
| `<free text>`    | describe anything → AI turns it into tasks      |
| `ai <text>`      | force AI task generation                        |
| `ls`             | list active tasks                               |
| `ls -a`          | list all tasks (including done)                 |
| `add <title>`    | add a single task manually (no AI)              |
| `done <id>`      | mark a task done                                |
| `start <id>`     | mark a task in-progress                         |
| `todo <id>`      | move a task back to todo                        |
| `rm <id>`        | delete a task                                   |
| `model`          | show the active model + endpoint                |
| `clear`          | clear the screen                                |
| `help`           | show command help                               |

## Configuration

Environment variables (see `.env.example`):

- `OLLAMA_BASE_URL` — Ollama API base (default `http://127.0.0.1:11434/api`)
- `OLLAMA_MODEL` — model name (default `qwen2.5:7b-instruct`)
- `DATABASE_PATH` — SQLite file path (default `./data/todo.db`)

## Project structure

```
src/
  app/            # Next.js App Router (layout, page, terminal UI, SW registration)
  ai/             # Ollama provider, Zod schema, generateTasks (history-aware)
  db/             # Drizzle schema + SQLite client
  server/         # task repository + server actions
  lib/            # shared types
public/           # manifest, service worker, icon
```

## Roadmap ideas

- Recurring tasks + reminders / push notifications
- Local embeddings to retrieve the most relevant historical tasks as context
- Voice input, calendar integration
- App PIN/password as a second layer behind Tailscale
