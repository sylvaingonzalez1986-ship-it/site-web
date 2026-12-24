import type { KqGameState } from "./kanab-quest-game";

export function getKqCultureFollowup(state: Pick<KqGameState, "phase" | "stageIndex" | "cultureDead" | "care" | "incidentView">) {
  const { care, incidentView, phase, stageIndex, cultureDead } = state;
  if (!care || cultureDead || phase === "complete" || stageIndex >= 5) return null;
  const live = incidentView?.observations.filter(item => item.stage !== "controlled");
  const needsInspection = live ? live.some(item => !item.awaitingEffect || item.observedDay === undefined) : care.problems.length > 0;
  if (live?.some(item => item.afterRelease === "rising" && !item.awaitingEffect))
    return { tone: "notice" as const, label: "Le foyer progresse après le lâcher", action: "Examiner", vitality: care.vitality };
  if (live?.some(item => item.afterRelease === "watch" && !item.awaitingEffect))
    return { tone: "notice" as const, label: "Foyer encore actif après le lâcher", action: "Examiner", vitality: care.vitality };
  if (needsInspection) return { tone: "notice" as const, label: "Des signes à examiner", action: "Examiner", vitality: care.vitality };
  if (live?.some(item => item.awaitingEffect) || care.interventions.length > 0)
    return { tone: "waiting" as const, label: "Soin appliqué · effet à vérifier", action: "Voir le suivi", vitality: care.vitality };
  const damage = incidentView?.impact;
  if (damage && (damage.yieldLoss || damage.qualityLoss || damage.terpeneLoss))
    return { tone: "stable" as const, label: "Pas de signe actif · dégâts persistants", action: "Voir le suivi", vitality: care.vitality };
  return care.vitality <= 60
    ? { tone: "notice" as const, label: "Vitalité à surveiller", action: "Voir le suivi", vitality: care.vitality }
    : { tone: "calm" as const, label: "En forme", action: "Voir le suivi", vitality: care.vitality };
}

/** Reuse only the first already visible sign. The inspection reveals the other clues. */
export function getKqCultureVisibleClue(view: KqGameState["incidentView"]) {
  const active = view?.observations.filter(item => item.stage !== "controlled") ?? [];
  const first = active.find(item => (!item.awaitingEffect || item.observedDay === undefined) && item.symptoms[0]?.trim());
  const alert = active.find(item => !item.awaitingEffect && item.afterRelease === "rising" && item.symptoms[0]?.trim())
    ?? active.find(item => !item.awaitingEffect && item.afterRelease && item.symptoms[0]?.trim());
  return (alert ?? first)?.symptoms[0] ?? null;
}

export function getKqCultureHealthGauge(vitality: number) {
  const value = Number.isFinite(vitality) ? Math.min(100, Math.max(0, vitality)) : 0;
  if (value <= 30) return { value, tone: "poor", label: "En difficulté" } as const;
  if (value <= 60) return { value, tone: "fragile", label: "Fragilisée" } as const;
  return { value, tone: "healthy", label: "En forme" } as const;
}
