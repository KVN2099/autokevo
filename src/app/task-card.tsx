"use client";

import type { ProposedTask, Task, TaskPriority } from "@/lib/types";

export function prioClass(p: TaskPriority): string {
  return p === "high" ? "prio--high" : p === "low" ? "prio--low" : "prio--medium";
}

export function prioLabel(p: TaskPriority): string {
  return p === "high" ? "alta" : p === "low" ? "baja" : "media";
}

export function statusGlyph(status: Task["status"]): string {
  return status === "done" ? "[x]" : status === "in_progress" ? "[~]" : "[ ]";
}

function MetaRow({
  priority,
  dueDate,
  dueTime,
  category,
  tags,
}: {
  priority: TaskPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  category?: string | null;
  tags: string[];
}) {
  return (
    <div className="meta">
      <span className={`badge badge--prio ${prioClass(priority)}`}>{prioLabel(priority)}</span>
      {dueTime ? <span className="badge badge--when">@ {dueTime}</span> : null}
      {dueDate ? <span className="badge badge--when">{dueDate}</span> : null}
      {category ? <span className="badge badge--cat">#{category}</span> : null}
      {tags.map((t) => (
        <span key={t} className="badge badge--tag">
          +{t}
        </span>
      ))}
    </div>
  );
}

export type SuggestionStatus = "pending" | "accepted" | "rejected";

export function SuggestionCard({
  task,
  status,
  savedId,
  onAccept,
  onReject,
}: {
  task: ProposedTask;
  status: SuggestionStatus;
  savedId?: number;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <div className={`scard scard--${status}`}>
      <div className="scard__main">
        <div className="scard__title">{task.title}</div>
        {task.description ? (
          <div className="scard__desc">{task.description}</div>
        ) : null}
        <MetaRow
          priority={task.priority}
          dueDate={task.dueDate}
          dueTime={task.dueTime}
          category={task.category}
          tags={task.tags ?? []}
        />
      </div>
      <div className="scard__actions">
        {status === "pending" ? (
          <>
            <button className="btn btn--accept btn--sm" onClick={onAccept}>
              aceptar
            </button>
            <button className="btn btn--reject btn--sm" onClick={onReject}>
              rechazar
            </button>
          </>
        ) : status === "accepted" ? (
          <span className="scard__stamp c-green">aceptada{savedId ? ` #${savedId}` : ""}</span>
        ) : (
          <span className="scard__stamp c-dim">rechazada</span>
        )}
      </div>
    </div>
  );
}

export function TaskRowItem({
  task,
  onToggleDone,
  onStart,
  onDelete,
}: {
  task: Task;
  onToggleDone: () => void;
  onStart: () => void;
  onDelete: () => void;
}) {
  const done = task.status === "done";
  return (
    <div className={`tcard${done ? " tcard--done" : ""}`}>
      <button
        className="tcard__check"
        title={done ? "marcar no hecha" : "marcar hecha"}
        onClick={onToggleDone}
      >
        <span className={prioClass(task.priority)}>{statusGlyph(task.status)}</span>
      </button>
      <div className="tcard__body">
        <div className="tcard__title">
          <span className="c-dim">{`#${task.id} `}</span>
          <span className={done ? "task__done" : undefined}>{task.title}</span>
        </div>
        {(task.dueTime || task.dueDate || task.category || task.tags.length) && (
          <MetaRow
            priority={task.priority}
            dueDate={task.dueDate}
            dueTime={task.dueTime}
            category={task.category}
            tags={task.tags}
          />
        )}
      </div>
      <div className="tcard__actions">
        {!done && task.status !== "in_progress" ? (
          <button className="btn btn--ghost btn--xs" onClick={onStart} title="iniciar">
            iniciar
          </button>
        ) : null}
        <button className="btn btn--ghost btn--xs btn--danger" onClick={onDelete} title="borrar">
          borrar
        </button>
      </div>
    </div>
  );
}
