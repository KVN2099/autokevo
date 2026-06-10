import { generateObject } from "ai";
import { createOllama } from "ollama-ai-provider";
import { z } from "zod";
import Database from "better-sqlite3";

const ollama = createOllama({
  baseURL: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434/api",
});
const MODEL = process.env.OLLAMA_MODEL ?? "gemma3:4b";

const schema = z.object({
  tasks: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        priority: z.enum(["low", "medium", "high"]).catch("medium"),
        dueDate: z.string().optional(),
        dueTime: z.string().optional(),
        category: z.string().optional(),
        tags: z.array(z.string()).default([]).catch([]),
      }),
    )
    .default([])
    .catch([]),
});

const db = new Database("data/todo.db");
const all = db.prepare("SELECT * FROM tasks").all();
const fmt = (r) =>
  [`- ${r.title}`, `[${r.priority}]`, r.category ? `cat=${r.category}` : "", r.due_time ? `at=${r.due_time}` : ""]
    .filter(Boolean)
    .join(" ");
const carryover = all.filter((r) => r.status !== "done").map(fmt).join("\n") || "(no unfinished tasks)";
const completed = all.filter((r) => r.status === "done").map(fmt).join("\n") || "(no completed tasks yet)";

const now = new Date();
const today = now.toISOString().slice(0, 10);
const nowTime = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

// Proven transformation-style system prompt (same shape as the working path).
const system = [
  "You are a personal to-do assistant. Turn the user's free-form note into a",
  "clean list of discrete, atomic, actionable tasks.",
  "Rules:",
  "- Split compound notes into separate tasks (one action each).",
  "- When the user describes a plan for the day, assign each task a concrete time (dueTime),",
  "  spacing them across the rest of the day starting from the current time.",
  "- Infer priority. Reuse the user's categories.",
  "- Write every task field (title, description, category, tags) in Spanish (español).",
  `Today's date is ${today}. The current local time is ${nowTime}.`,
].join("\n");

// Synthesize a natural-language note from history (this is what the model handles well).
const unfinishedTitles = all.filter((r) => r.status !== "done").map((r) => r.title);
const habitTitles = all.filter((r) => r.status === "done").map((r) => r.title);
const note = [
  "Arma mi plan para el resto de hoy con horarios.",
  unfinishedTitles.length
    ? `Quiero retomar estas tareas pendientes: ${unfinishedTitles.join(", ")}.`
    : "",
  habitTitles.length
    ? `Normalmente también hago: ${habitTitles.join(", ")}; inclúyelas si tiene sentido hoy.`
    : "",
].filter(Boolean).join(" ");

const prompt = [
  "The user's note to convert into tasks:",
  `"""${note}"""`,
].join("\n");
console.log("--- note ---\n" + note);

console.log(`model: ${MODEL}`);
console.log("--- carryover ---\n" + carryover);
console.log("--- completed ---\n" + completed);
console.time("generate");
const { object } = await generateObject({ model: ollama(MODEL), schema, mode: "json", temperature: 0, system, prompt });
console.timeEnd("generate");
console.log(`tasks: ${object.tasks.length}`);
console.log(object.tasks.map((t) => `  - ${t.title}${t.dueTime ? ` @ ${t.dueTime}` : ""} [${t.priority}/${t.category ?? "-"}]`).join("\n"));
