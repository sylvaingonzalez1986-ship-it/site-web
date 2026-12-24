"use client";

import { useState } from "react";
import MonthlyDrawReveal, { type RevealPhase } from "@/components/contest/MonthlyDrawReveal";
import { MonthlyDrawSummary } from "@/components/contest/MonthlyReviewDraw";
import type { MonthlyDrawOutcome, MonthlyReviewDraw } from "@/lib/monthly-review-draw";

const drawDate = "2027-01-01";
type Scenario = MonthlyDrawOutcome | "not-participant" | "pending" | "error";
const scenarios: Record<Scenario, string> = {
  won: "Gagnant", lost: "Perdant", "not-participant": "Non-participant", pending: "Tirage en attente", error: "Erreur réseau",
};

export function MonthlyDrawDemo() {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [phase, setPhase] = useState<RevealPhase | null>(null);
  const [hasLaunched, setHasLaunched] = useState(false);
  const [hasConsulted, setHasConsulted] = useState(false);
  const outcome = scenario === "won" || scenario === "lost" ? scenario : null;

  const select = (value: Scenario) => {
    setScenario(value);
    setHasLaunched(value === "won" || value === "lost");
    setHasConsulted(false);
    setPhase(value === "won" || value === "lost" ? "ready" : null);
  };

  const data: MonthlyReviewDraw | null = scenario && scenario !== "error" ? {
    prizeGrams: 10, nextDrawDate: "2027-02-01", periodStartsOn: "2026-08-01", rulesVersion: "clients-v2",
    eligible: scenario !== "not-participant", approvedReviewCount: null,
    current: { drawDate, state: hasConsulted ? "revealed" : hasLaunched ? "launched" : outcome ? "unrevealed" : scenario === "pending" ? "pending" : "not-participant", outcome: hasLaunched ? outcome : null, reservationExpiresAt: null },
    latestDraw: scenario === "pending" ? null : { drawDate, participantCount: 34, viewerWon: hasLaunched && scenario === "won" },
    rewards: hasLaunched && scenario === "won" ? [{ claimId: "fixture", drawDate, status: "available", consulted: hasConsulted }] : [], history: [],
  } : null;

  return <div className="mx-auto max-w-xl px-3 pb-8 pt-24" data-monthly-draw-demo>
    <h1 className="font-display text-4xl">Tirage mensuel · démonstration</h1>
    <p className="my-3">Ces scénarios utilisent des données fictives. Choisis un état à afficher.</p>
    <div className="flex flex-wrap gap-2">
      {(Object.keys(scenarios) as Scenario[]).map(value => <button key={value} type="button" className="btn-cartoon btn-primary min-h-11 px-3" onClick={() => select(value)}>{scenarios[value]}</button>)}
    </div>
    {scenario ? <MonthlyDrawSummary account draw={data} error={scenario === "error"} onRefresh={() => select(scenario)}
      onOpen={() => setPhase("ready")} onConsult={async () => setHasConsulted(true)} /> : null}
    {phase && outcome ? <MonthlyDrawReveal demo firstName="Camille" nextDrawDate="2027-02-01" eligible drawDate={drawDate} phase={phase} outcome={outcome}
      accountHref="#tirage-mensuel" onReady={() => { setHasLaunched(true); setPhase("spinning"); }}
      onRest={() => { setHasLaunched(true); setPhase("result"); }} onVisibleResult={() => undefined}
      onClose={() => { if (phase === "result") setHasConsulted(true); setPhase(null); }} /> : null}
  </div>;
}
