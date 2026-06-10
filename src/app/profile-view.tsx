"use client";

import { useEffect, useState } from "react";
import {
  getSystemPromptAction,
  setSystemPromptAction,
} from "@/server/actions";

const PRESETS: { label: string; text: string }[] = [
  {
    label: "Plan de estudio",
    text: "Estoy estudiando para certificaciones. Cuando describa una meta de estudio, divídela en un horario realista para hoy con horas específicas (ej. 'Leer capítulo 1 a las 3:00 PM', 'Practicar preguntas a las 5:00 PM'). Mantén sesiones de ~45-60 min con descansos cortos. Etiqueta las tareas con la materia.",
  },
  {
    label: "Trabajo profundo",
    text: "Prioriza el enfoque. Agrupa tareas similares, junta el trabajo ligero y programa la tarea más difícil al inicio. Marca lo ambiguo como prioridad baja.",
  },
  {
    label: "Mandados",
    text: "Prefiero mandados cortos y concretos. Agrega siempre una categoría como 'mandados', 'casa' o 'salud', y solo asigna horas cuando yo las mencione.",
  },
];

export function ProfileView() {
  const [prompt, setPrompt] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const value = await getSystemPromptAction();
      setPrompt(value);
      setLoaded(true);
    })();
  }, []);

  async function save() {
    setSaving(true);
    await setSystemPromptAction(prompt);
    setSaving(false);
    setSavedAt(new Date().toLocaleTimeString());
  }

  return (
    <div className="profile">
      <section className="panel">
        <div className="panel__head">
          <span className="panel__title">PERFIL // PROMPT_SISTEMA</span>
          {savedAt ? <span className="c-dim">guardado {savedAt}</span> : null}
        </div>
        <div className="panel__body">
          <p className="profile__hint">
            Estas instrucciones permanentes se envían al modelo local cada vez que
            sugiere tareas. Úsalas para definir tus preferencias — estilo de
            horarios, categorías por defecto, tono, horas de trabajo, etc.
          </p>

          <div className="profile__presets">
            <span className="c-dim">plantillas:</span>
            {PRESETS.map((p) => (
              <button
                key={p.label}
                className="btn btn--ghost btn--xs"
                onClick={() => setPrompt(p.text)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <textarea
            className="profile__textarea"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              loaded
                ? "ej. Cuando describa una meta de estudio, arma un horario con horas para hoy…"
                : "cargando…"
            }
            rows={12}
            spellCheck={false}
            disabled={!loaded}
          />

          <div className="profile__actions">
            <button
              className="btn btn--primary btn--sm"
              onClick={save}
              disabled={saving || !loaded}
            >
              {saving ? "guardando…" : "guardar preferencias"}
            </button>
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => setPrompt("")}
              disabled={!loaded}
            >
              limpiar
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head">
          <span className="panel__title">EJEMPLO</span>
        </div>
        <div className="panel__body">
          <p className="profile__hint">
            Con la plantilla <strong>Plan de estudio</strong> activa, al escribir en
            la pestaña Inicio:
          </p>
          <div className="example">
            <div className="msg msg--user">
              <span className="msg__prompt">❯</span> hoy quiero estudiar para mi
              certificación de ML
            </div>
            <div className="example__out c-dim">
              → Leer capítulo 1 <span className="c-cyan">@ 3:00 PM</span>
              <br />→ Practicar preguntas <span className="c-cyan">@ 5:00 PM</span>
              <br />→ Repasar apuntes <span className="c-cyan">@ 7:00 PM</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
