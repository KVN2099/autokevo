import { z } from "zod";

// Small local models occasionally omit fields or return slightly off values
// (e.g. an unknown priority, a missing tags array). The schema is intentionally
// tolerant: only `title` is strictly required; everything else falls back to a
// safe default so a minor deviation never fails the whole generation.
export const taskItemSchema = z.object({
  title: z.string().describe("Short, imperative task title. No trailing period."),
  description: z
    .string()
    .optional()
    .describe("Optional one-line detail or context. Omit if the title says it all."),
  priority: z
    .enum(["low", "medium", "high"])
    .describe("Urgency/importance inferred from the text.")
    .catch("medium"),
  dueDate: z
    .string()
    .optional()
    .describe("ISO date (YYYY-MM-DD) only if a deadline is clearly implied."),
  dueTime: z
    .string()
    .optional()
    .describe(
      "Time of day like '3:00 PM' or '15:00' when the task is part of a daily plan or schedule. Omit if no time is implied.",
    ),
  category: z
    .string()
    .optional()
    .describe("A short bucket like work, home, errands, health. Reuse the user's existing categories when possible."),
  tags: z
    .array(z.string())
    .describe("Zero or more short lowercase tags.")
    .default([])
    .catch([]),
});

export const taskListSchema = z.object({
  tasks: z
    .array(taskItemSchema)
    .describe("The discrete, atomic tasks extracted from the user's input.")
    .default([])
    .catch([]),
});

export type TaskListOutput = z.infer<typeof taskListSchema>;
