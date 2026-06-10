import "server-only";
import { generateObject } from "ai";
import { ollama, MODEL } from "./provider";
import { taskListSchema } from "./schema";
import {
  getDailyContext,
  getRecentTasksForContext,
  getSetting,
  logGeneration,
} from "@/server/tasks";
import type { ProposedTask } from "@/lib/types";

// All generated task fields are written in Spanish.
const LANGUAGE_RULE =
  "- Write every task field (title, description, category, tags) in Spanish (español).";

function buildSystem(custom: string, today: string, nowTime: string): string {
  const base = [
    "You are a personal to-do assistant. Turn the user's free-form note into a",
    "clean list of discrete, atomic, actionable tasks.",
    "",
    "Rules:",
    "- Split compound notes into separate tasks (one action each).",
    "- Write concise imperative titles (e.g. 'Read chapter 1', 'Call dentist').",
    "- Infer priority (low/medium/high) from urgency and language.",
    "- Only set dueDate (YYYY-MM-DD) when a deadline is clearly implied.",
    "- When the user describes a plan for a day or a study/work session, break it",
    "  into ordered steps and assign each a concrete time of day (dueTime), spacing",
    "  them sensibly across the remaining day starting from the current time.",
    "- Reuse the user's existing categories and phrasing style when it fits.",
    "- Do not invent tasks that were not implied by the note.",
    LANGUAGE_RULE,
    "",
    `Today's date is ${today}. The current local time is ${nowTime}.`,
  ];

  if (custom.trim()) {
    base.push(
      "",
      "The user has provided these personal preferences and standing instructions.",
      "Follow them when generating tasks:",
      custom.trim(),
    );
  }

  return base.join("\n");
}

function buildPrompt(description: string, history: string): string {
  return [
    "The user's recent task history (for style/category context):",
    history,
    "",
    "The user's note to convert into tasks:",
    `"""${description}"""`,
  ].join("\n");
}

export async function generateTasks(description: string): Promise<ProposedTask[]> {
  const history = getRecentTasksForContext();
  const custom = getSetting("system_prompt", "");
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const nowTime = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const { object } = await generateObject({
    model: ollama(MODEL),
    schema: taskListSchema,
    // JSON mode is the most reliable structured-output path for local Ollama
    // models; temperature 0 keeps the structure deterministic.
    mode: "json",
    temperature: 0,
    system: buildSystem(custom, today, nowTime),
    prompt: buildPrompt(description, history),
  });

  try {
    logGeneration(description, JSON.stringify(object), MODEL);
  } catch {
    // logging is best-effort
  }

  return object.tasks.map((t) => ({
    title: t.title,
    description: t.description,
    priority: t.priority,
    dueDate: t.dueDate,
    dueTime: t.dueTime,
    category: t.category,
    tags: t.tags ?? [],
  }));
}

export async function generateDailyPlan(): Promise<ProposedTask[]> {
  const custom = getSetting("system_prompt", "");
  const { carryover, completed } = getDailyContext();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const nowTime = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const system = [
    "You are a personal daily planner. Propose a focused, realistic set of tasks",
    "for the rest of today based on the user's history.",
    "",
    "Rules:",
    "- Carry over and reschedule unfinished tasks, giving each a time today (dueTime).",
    "- Respect any due dates already set; surface tasks due today or overdue first.",
    "- Infer recurring habits from recently completed tasks and suggest the ones",
    "  that plausibly recur (e.g. daily review, exercise) — but do not duplicate a",
    "  task that is already unfinished.",
    "- Keep it realistic: 3-7 tasks, spaced from the current time.",
    "- Set priority from urgency. Reuse the user's categories.",
    LANGUAGE_RULE,
    "",
    `Today's date is ${today}. The current local time is ${nowTime}.`,
    custom.trim() ? `\nUser preferences:\n${custom.trim()}` : "",
  ].join("\n");

  const prompt = [
    "Unfinished tasks (carry over / reschedule for today):",
    carryover,
    "",
    "Recently completed tasks (infer habits/patterns):",
    completed,
    "",
    "Propose the plan for the rest of today.",
  ].join("\n");

  const { object } = await generateObject({
    model: ollama(MODEL),
    schema: taskListSchema,
    mode: "json",
    temperature: 0,
    system,
    prompt,
  });

  try {
    logGeneration("[daily-plan]", JSON.stringify(object), MODEL);
  } catch {
    // best-effort
  }

  return object.tasks.map((t) => ({
    title: t.title,
    description: t.description,
    priority: t.priority,
    dueDate: t.dueDate,
    dueTime: t.dueTime,
    category: t.category,
    tags: t.tags ?? [],
  }));
}
