"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addTaskAction,
  clearDoneAction,
  deleteTaskAction,
  generateTasksAction,
  listTasksAction,
  saveTasksAction,
  setStatusAction,
  suggestDailyAction,
} from "@/server/actions";
import type { ProposedTask, Task } from "@/lib/types";
import {
  SuggestionCard,
  TaskRowItem,
  type SuggestionStatus,
} from "./task-card";

interface SuggestionItem {
  task: ProposedTask;
  status: SuggestionStatus;
  savedId?: number;
}

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "note"; text: string; tone: "info" | "error" | "ok" | "warn" }
  | { id: number; role: "suggestions"; items: SuggestionItem[] };

// Distributive Omit so each union member keeps its own fields.
type DistributiveOmit<T, K extends keyof never> = T extends unknown
  ? Omit<T, K>
  : never;
type NewMessage = DistributiveOmit<Message, "id">;

export function HomeView({
  onActiveCountChange,
}: {
  onActiveCountChange: (n: number) => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showDone, setShowDone] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  const idRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  const addMessage = useCallback((m: NewMessage) => {
    setMessages((prev) => [...prev, { ...m, id: idRef.current++ } as Message]);
  }, []);

  const refreshTasks = useCallback(
    async (includeDone: boolean) => {
      const list = await listTasksAction(includeDone);
      setTasks(list);
      onActiveCountChange(list.filter((t) => t.status !== "done").length);
    },
    [onActiveCountChange],
  );

  useEffect(() => {
    refreshTasks(showDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDone]);

  useEffect(() => {
    addMessage({
      role: "note",
      tone: "info",
      text: 'Describe tu día o una meta y te sugeriré tareas programadas. ej. "hoy quiero estudiar para mi certificación de ML".',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  // Auto-suggest a daily plan the first time the app is opened each day.
  const dailyRan = useRef(false);
  useEffect(() => {
    if (dailyRan.current) return;
    dailyRan.current = true;
    const todayKey = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem("autokevo:lastDaily") === todayKey) return;
      localStorage.setItem("autokevo:lastDaily", todayKey);
    } catch {
      return;
    }
    const t = setTimeout(() => suggestDaily(true), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleGenerate(description: string) {
    setBusy(true);
    const result = await generateTasksAction(description);
    setBusy(false);

    if (!result.ok) {
      addMessage({ role: "note", tone: "error", text: `error llm: ${result.error}` });
      addMessage({
        role: "note",
        tone: "warn",
        text: "¿ollama está corriendo? revisa el modelo en la barra superior.",
      });
      return;
    }
    if (result.tasks.length === 0) {
      addMessage({ role: "note", tone: "warn", text: "no se generaron tareas — intenta reformular." });
      return;
    }
    addMessage({
      role: "suggestions",
      items: result.tasks.map((task) => ({ task, status: "pending" as const })),
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    addMessage({ role: "user", text });

    if (manualMode) {
      const task = await addTaskAction(text);
      addMessage({
        role: "note",
        tone: "ok",
        text: `tarea agregada: #${task.id} ${task.title}`,
      });
      await refreshTasks(showDone);
      return;
    }

    await handleGenerate(text);
  }

  async function suggestDaily(auto: boolean) {
    if (busy) return;
    addMessage({
      role: "note",
      tone: "info",
      text: auto
        ? "Buenos días — aquí está el plan sugerido para hoy, según tus tareas pendientes y completadas:"
        : "Generando el plan de hoy según tu historial…",
    });
    setBusy(true);
    const result = await suggestDailyAction();
    setBusy(false);

    if (!result.ok) {
      addMessage({ role: "note", tone: "error", text: `error llm: ${result.error}` });
      return;
    }
    if (result.tasks.length === 0) {
      addMessage({
        role: "note",
        tone: "warn",
        text: "no hay suficiente historial para sugerir un plan todavía.",
      });
      return;
    }
    addMessage({
      role: "suggestions",
      items: result.tasks.map((task) => ({ task, status: "pending" as const })),
    });
  }

  function updateSuggestion(
    msgId: number,
    index: number,
    patch: Partial<SuggestionItem>,
  ) {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.role !== "suggestions") return m;
        const items = m.items.map((it, i) => (i === index ? { ...it, ...patch } : it));
        return { ...m, items };
      }),
    );
  }

  async function acceptSuggestion(msgId: number, index: number, task: ProposedTask) {
    const [saved] = await saveTasksAction([task]);
    updateSuggestion(msgId, index, { status: "accepted", savedId: saved?.id });
    await refreshTasks(showDone);
  }

  function rejectSuggestion(msgId: number, index: number) {
    updateSuggestion(msgId, index, { status: "rejected" });
  }

  async function acceptAll(msgId: number) {
    const msg = messages.find((m) => m.id === msgId);
    if (!msg || msg.role !== "suggestions") return;
    const pending = msg.items
      .map((it, i) => ({ it, i }))
      .filter(({ it }) => it.status === "pending");
    if (pending.length === 0) return;
    const saved = await saveTasksAction(pending.map(({ it }) => it.task));
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || m.role !== "suggestions") return m;
        let k = 0;
        const items = m.items.map((it) =>
          it.status === "pending"
            ? { ...it, status: "accepted" as const, savedId: saved[k++]?.id }
            : it,
        );
        return { ...m, items };
      }),
    );
    await refreshTasks(showDone);
  }

  async function toggleDone(task: Task) {
    await setStatusAction(task.id, task.status === "done" ? "todo" : "done");
    await refreshTasks(showDone);
  }

  async function startTask(task: Task) {
    await setStatusAction(task.id, "in_progress");
    await refreshTasks(showDone);
  }

  async function removeTask(task: Task) {
    await deleteTaskAction(task.id);
    await refreshTasks(showDone);
  }

  async function clearDone() {
    const n = await clearDoneAction();
    addMessage({ role: "note", tone: "ok", text: `se borraron ${n} tarea(s) completada(s).` });
    await refreshTasks(showDone);
  }

  const activeCount = tasks.filter((t) => t.status !== "done").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const doneCount = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="home">
      <section className="panel chat">
        <div className="panel__head">
          <span className="panel__title">CHAT // GENERADOR_TAREAS</span>
          <div className="qa">
            <button
              className="btn btn--primary btn--xs"
              onClick={() => suggestDaily(false)}
              disabled={busy}
            >
              plan de hoy
            </button>
            <button
              className={`btn btn--xs ${manualMode ? "btn--primary" : "btn--ghost"}`}
              onClick={() => setManualMode((v) => !v)}
              title="agregar tareas manualmente, sin IA"
            >
              manual{manualMode ? " ✓" : ""}
            </button>
            <button className="btn btn--ghost btn--xs" onClick={() => refreshTasks(showDone)}>
              actualizar
            </button>
            <button className="btn btn--ghost btn--xs" onClick={() => setMessages([])}>
              limpiar chat
            </button>
          </div>
        </div>

        <div className="chat__log" ref={logRef}>
          {messages.map((m) => {
            if (m.role === "user") {
              return (
                <div key={m.id} className="msg msg--user">
                  <span className="msg__prompt">❯</span> {m.text}
                </div>
              );
            }
            if (m.role === "note") {
              return (
                <div key={m.id} className={`msg msg--note tone--${m.tone}`}>
                  {m.text}
                </div>
              );
            }
            const pending = m.items.filter((it) => it.status === "pending").length;
            return (
              <div key={m.id} className="msg msg--suggestions">
                <div className="suggest__head">
                  <span className="c-cyan">
                    {m.items.length} tarea(s) propuesta(s)
                  </span>
                  {pending > 1 ? (
                    <button
                      className="btn btn--accept btn--xs"
                      onClick={() => acceptAll(m.id)}
                    >
                      aceptar todo
                    </button>
                  ) : null}
                </div>
                <div className="suggest__list">
                  {m.items.map((it, i) => (
                    <SuggestionCard
                      key={i}
                      task={it.task}
                      status={it.status}
                      savedId={it.savedId}
                      onAccept={() => acceptSuggestion(m.id, i, it.task)}
                      onReject={() => rejectSuggestion(m.id, i)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
          {busy ? <div className="msg msg--note tone--info">pensando… (llm local)</div> : null}
        </div>

        <form className="chat__form" onSubmit={handleSubmit}>
          <span className="chat__prompt">{manualMode ? "+" : "❯"}</span>
          <input
            className="chat__input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              manualMode
                ? "nueva tarea (sin IA)…"
                : "describe tu día o una meta…"
            }
            autoComplete="off"
            autoCapitalize="sentences"
            spellCheck={false}
            enterKeyHint="send"
            disabled={busy}
          />
          <button className="btn btn--primary btn--sm" type="submit" disabled={busy}>
            {manualMode ? "agregar" : "enviar"}
          </button>
        </form>
      </section>

      <aside className="rail">
        <section className="panel">
          <div className="panel__head">
            <span className="panel__title">ESTADÍSTICAS</span>
          </div>
          <div className="stats">
            <div className="stat">
              <div className="stat__num c-cyan">{activeCount}</div>
              <div className="stat__label">activas</div>
            </div>
            <div className="stat">
              <div className="stat__num c-yellow">{inProgress}</div>
              <div className="stat__label">en&nbsp;curso</div>
            </div>
            <div className="stat">
              <div className="stat__num c-green">{doneCount}</div>
              <div className="stat__label">hechas</div>
            </div>
          </div>
        </section>

        <section className="panel rail__tasks">
          <div className="panel__head">
            <span className="panel__title">TAREAS_ACTIVAS</span>
            <div className="qa">
              <button
                className={`btn btn--xs ${showDone ? "btn--primary" : "btn--ghost"}`}
                onClick={() => setShowDone((v) => !v)}
              >
                {showDone ? "todas" : "activas"}
              </button>
              <button className="btn btn--ghost btn--xs" onClick={clearDone}>
                borrar hechas
              </button>
            </div>
          </div>
          <div className="tasklist">
            {tasks.length === 0 ? (
              <div className="msg tone--info">aún no hay tareas.</div>
            ) : (
              tasks.map((t) => (
                <TaskRowItem
                  key={t.id}
                  task={t}
                  onToggleDone={() => toggleDone(t)}
                  onStart={() => startTask(t)}
                  onDelete={() => removeTask(t)}
                />
              ))
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
