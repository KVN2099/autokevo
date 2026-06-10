import "server-only";
import { desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { aiGenerations, settings, tasks, type TaskRow } from "@/db/schema";
import type { ProposedTask, Task, TaskStatus } from "@/lib/types";

function rowToTask(row: TaskRow): Task {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags ?? "[]");
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.dueDate,
    dueTime: row.dueTime,
    category: row.category,
    tags,
    source: row.source,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    completedAt: row.completedAt,
  };
}

// Order: active before done, then high->low priority, then newest first.
const PRIORITY_ORDER = sql`CASE ${tasks.priority} WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END`;
const STATUS_ORDER = sql`CASE ${tasks.status} WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 ELSE 2 END`;

export function listTasks(includeDone = false): Task[] {
  const rows = includeDone
    ? db
        .select()
        .from(tasks)
        .orderBy(STATUS_ORDER, PRIORITY_ORDER, desc(tasks.createdAt))
        .all()
    : db
        .select()
        .from(tasks)
        .where(ne(tasks.status, "done"))
        .orderBy(STATUS_ORDER, PRIORITY_ORDER, desc(tasks.createdAt))
        .all();
  return rows.map(rowToTask);
}

export function getTask(id: number): Task | null {
  const row = db.select().from(tasks).where(eq(tasks.id, id)).get();
  return row ? rowToTask(row) : null;
}

export function addTask(title: string, source: "manual" | "ai" = "manual"): Task {
  const row = db
    .insert(tasks)
    .values({ title: title.trim(), source })
    .returning()
    .get();
  return rowToTask(row);
}

export function setStatus(id: number, status: TaskStatus): Task | null {
  const row = db
    .update(tasks)
    .set({
      status,
      completedAt: status === "done" ? sql`(CURRENT_TIMESTAMP)` : null,
      updatedAt: sql`(CURRENT_TIMESTAMP)`,
    })
    .where(eq(tasks.id, id))
    .returning()
    .get();
  return row ? rowToTask(row) : null;
}

export function deleteTask(id: number): boolean {
  const row = db.delete(tasks).where(eq(tasks.id, id)).returning().get();
  return Boolean(row);
}

export function deleteDone(): number {
  const rows = db
    .delete(tasks)
    .where(eq(tasks.status, "done"))
    .returning()
    .all();
  return rows.length;
}

export function getSetting(key: string, fallback = ""): string {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string): void {
  db.insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: sql`(CURRENT_TIMESTAMP)` },
    })
    .run();
}

export function saveGeneratedTasks(items: ProposedTask[]): Task[] {
  if (items.length === 0) return [];
  const rows = db
    .insert(tasks)
    .values(
      items.map((t) => ({
        title: t.title.trim(),
        description: t.description?.trim() || null,
        priority: t.priority,
        dueDate: t.dueDate || null,
        dueTime: t.dueTime || null,
        category: t.category?.trim() || null,
        tags: JSON.stringify(t.tags ?? []),
        source: "ai" as const,
      })),
    )
    .returning()
    .all();
  return rows.map(rowToTask);
}

export function logGeneration(prompt: string, rawResponse: string, model: string): void {
  db.insert(aiGenerations).values({ prompt, rawResponse, model }).run();
}

// A compact summary of recent tasks, fed to the LLM so generated tasks match
// the user's phrasing, categories, and priorities.
export function getRecentTasksForContext(limit = 30): string {
  const rows = db
    .select()
    .from(tasks)
    .orderBy(desc(tasks.createdAt))
    .limit(limit)
    .all();

  if (rows.length === 0) return "(no previous tasks yet)";

  return rows
    .map((r) => {
      const parts = [
        `- ${r.title}`,
        `[${r.status}/${r.priority}]`,
        r.category ? `cat=${r.category}` : "",
        r.dueDate ? `due=${r.dueDate}` : "",
        r.dueTime ? `at=${r.dueTime}` : "",
      ].filter(Boolean);
      return parts.join(" ");
    })
    .join("\n");
}

// Context for the daily planner: unfinished (carry-over) tasks plus recently
// completed ones, so the model can reschedule open work and infer recurring
// habits.
export function getDailyContext(): {
  carryover: string;
  completed: string;
  carryoverCount: number;
} {
  const incomplete = db
    .select()
    .from(tasks)
    .where(ne(tasks.status, "done"))
    .orderBy(STATUS_ORDER, PRIORITY_ORDER, desc(tasks.createdAt))
    .all();

  const completed = db
    .select()
    .from(tasks)
    .where(eq(tasks.status, "done"))
    .orderBy(desc(tasks.completedAt))
    .limit(40)
    .all();

  const fmt = (r: TaskRow) =>
    [
      `- ${r.title}`,
      `[${r.priority}]`,
      r.category ? `cat=${r.category}` : "",
      r.dueDate ? `due=${r.dueDate}` : "",
      r.dueTime ? `at=${r.dueTime}` : "",
    ]
      .filter(Boolean)
      .join(" ");

  return {
    carryover: incomplete.length
      ? incomplete.map(fmt).join("\n")
      : "(no unfinished tasks)",
    completed: completed.length
      ? completed.map(fmt).join("\n")
      : "(no completed tasks yet)",
    carryoverCount: incomplete.length,
  };
}

export function countActive(): number {
  const row = db
    .select({ n: sql<number>`count(*)` })
    .from(tasks)
    .where(ne(tasks.status, "done"))
    .get();
  return row?.n ?? 0;
}
