export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";
export type TaskSource = "manual" | "ai";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  dueTime: string | null;
  category: string | null;
  tags: string[];
  source: TaskSource;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

// A task proposed by the LLM but not yet persisted.
export interface ProposedTask {
  title: string;
  description?: string;
  priority: TaskPriority;
  dueDate?: string;
  dueTime?: string;
  category?: string;
  tags: string[];
}
