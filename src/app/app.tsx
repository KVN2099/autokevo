"use client";

import { useEffect, useState } from "react";
import { modelInfoAction } from "@/server/actions";
import { HomeView } from "./home-view";
import { ProfileView } from "./profile-view";

type View = "home" | "profile";

export function App() {
  const [view, setView] = useState<View>("home");
  const [model, setModel] = useState<string>("…");
  const [activeCount, setActiveCount] = useState<number>(0);

  useEffect(() => {
    modelInfoAction().then((info) => setModel(info.model));
  }, []);

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="sidebar__brand">
          AUTOKEVO<span className="cursorblink">_</span>
          <div className="sidebar__ver">v0.1.0 // local-llm</div>
        </div>

        <div className="nav">
          <button
            className={`nav__item${view === "home" ? " nav__item--active" : ""}`}
            onClick={() => setView("home")}
          >
            INICIO
          </button>
          <button
            className={`nav__item${view === "profile" ? " nav__item--active" : ""}`}
            onClick={() => setView("profile")}
          >
            PERFIL
          </button>
        </div>

        <div className="sidebar__foot">
          <div className="dotline">
            <span className="dot dot--on" /> EN LÍNEA
          </div>
          <div className="sidebar__model" title="modelo activo">
            {model}
          </div>
        </div>
      </nav>

      <main className="main">
        <header className="topbar">
          <div className="crumbs">
            <span className="c-dim">RAÍZ</span>
            <span className="c-dim"> / </span>
            <span className="crumbs__here">{view === "home" ? "INICIO" : "PERFIL"}</span>
          </div>
          <div className="topbar__badges">
            <span className="badge badge--model" title="modelo local">
              {model}
            </span>
            <span className="badge badge--count" title="tareas activas">
              ACTIVAS: {activeCount}
            </span>
          </div>
        </header>

        <div className="content">
          {view === "home" ? (
            <HomeView onActiveCountChange={setActiveCount} />
          ) : (
            <ProfileView />
          )}
        </div>
      </main>
    </div>
  );
}
