"use client";

import { useState } from "react";
import { AdminArenaFeedbackPanel } from "@/components/admin/AdminArenaFeedbackPanel";
import { AdminPlacardOperationsPanel } from "@/components/admin/AdminPlacardOperationsPanel";

const SECTIONS = [
  { id: "operations", label: "Pilotage" },
  { id: "feedback", label: "Messages des joueurs" },
  { id: "maintenance", label: "Maintenance" },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

export function AdminGamePanel() {
  const [section, setSection] = useState<Section>("operations");
  const [visitedFeedback, setVisitedFeedback] = useState(false);

  return (
    <section className="grid gap-6">
      <header className="cartoon-border bg-cream p-6 md:p-8">
        <h2 className="font-display text-3xl text-ink">Jeu du Placard</h2>
        <p className="mt-2 text-sm text-charcoal">Le suivi du jeu, les messages des joueurs et les outils de maintenance.</p>
        <nav className="mt-5 flex flex-wrap gap-2" aria-label="Administration du jeu">
          {SECTIONS.map(({ id, label }) => (
            <button key={id} type="button" className={`btn-cartoon ${section === id ? "btn-primary" : "btn-secondary"}`}
              aria-pressed={section === id} aria-controls={id === "feedback" ? "admin-game-feedback" : "admin-game-operations"}
              onClick={() => {
                if (id === "feedback") setVisitedFeedback(true);
                setSection(id);
              }}
            >{label}</button>
          ))}
        </nav>
      </header>
      <div id="admin-game-feedback" hidden={section !== "feedback"}>
        {visitedFeedback ? <AdminArenaFeedbackPanel /> : null}
      </div>
      <div id="admin-game-operations" hidden={section === "feedback"}>
        <AdminPlacardOperationsPanel mode={section === "maintenance" ? "maintenance" : "operations"} />
      </div>
    </section>
  );
}
