"use server";

import {
  addTask,
  deleteDone,
  deleteTask,
  getSetting,
  listTasks,
  saveGeneratedTasks,
  setSetting,
  setStatus,
} from "./tasks";
import { generateDailyPlan, generateTasks } from "@/ai/generate";
import { MODEL } from "@/ai/provider";
import type { ProposedTask, Task, TaskStatus } from "@/lib/types";

const SYSTEM_PROMPT_KEY = "system_prompt";

export async function listTasksAction(includeDone: boolean): Promise<Task[]> {
  return listTasks(includeDone);
}

export async function addTaskAction(title: string): Promise<Task> {
  return addTask(title);
}

export async function setStatusAction(
  id: number,
  status: TaskStatus,
): Promise<Task | null> {
  return setStatus(id, status);
}

export async function deleteTaskAction(id: number): Promise<boolean> {
  return deleteTask(id);
}

export async function clearDoneAction(): Promise<number> {
  return deleteDone();
}

export async function getSystemPromptAction(): Promise<string> {
  return getSetting(SYSTEM_PROMPT_KEY, "");
}

export async function setSystemPromptAction(value: string): Promise<boolean> {
  setSetting(SYSTEM_PROMPT_KEY, value.trim());
  return true;
}

export async function saveTasksAction(items: ProposedTask[]): Promise<Task[]> {
  return saveGeneratedTasks(items);
}

export async function modelInfoAction(): Promise<{ model: string; baseUrl: string }> {
  return {
    model: MODEL,
    baseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434/api",
  };
}

export type GenerateResult =
  | { ok: true; tasks: ProposedTask[] }
  | { ok: false; error: string };

export async function generateTasksAction(
  description: string,
): Promise<GenerateResult> {
  try {
    const tasks = await generateTasks(description);
    return { ok: true, tasks };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error talking to Ollama";
    return { ok: false, error: message };
  }
}

export async function suggestDailyAction(): Promise<GenerateResult> {
  try {
    const tasks = await generateDailyPlan();
    return { ok: true, tasks };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error talking to Ollama";
    return { ok: false, error: message };
  }
}
