import type { MonthlyDrawAction, MonthlyDrawPresentation, MonthlyReviewDraw } from "@/lib/monthly-review-draw";

export const MONTHLY_DRAW_RULES_LINK = "/reglement-jeu-promo#tirage-mensuel";
export const MONTHLY_DRAW_ACCOUNT_LINK = "/profil#tirage-mensuel";
export const MONTHLY_DRAW_CHANGED = "monthly-draw:changed";
export const MONTHLY_DRAW_OPEN = "monthly-draw:open";

const endpoint = "/api/contest/monthly-draw";

export function formatDrawDate(value: string, monthOnly = false) {
  return new Intl.DateTimeFormat("fr-FR", {
    ...(monthOnly ? {} : { day: "numeric" }), month: "long", year: "numeric", timeZone: "Europe/Paris",
  }).format(new Date(`${value}T12:00:00Z`));
}

export class MonthlyDrawRequestError extends Error {
  constructor(readonly status: number) {
    super("Le tirage est momentanément indisponible.");
  }
}

export async function fetchMonthlyDraw(signal?: AbortSignal): Promise<MonthlyReviewDraw> {
  const response = await fetch(endpoint, { cache: "no-store", credentials: "same-origin", signal });
  if (!response.ok) throw new MonthlyDrawRequestError(response.status);
  const { draw } = await response.json() as { draw: MonthlyReviewDraw };
  return draw;
}

export async function updateMonthlyDraw(action: MonthlyDrawAction, signal?: AbortSignal): Promise<MonthlyDrawPresentation> {
  const response = await fetch(endpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
    signal,
  });
  if (!response.ok) throw new MonthlyDrawRequestError(response.status);
  const { reveal } = await response.json() as { reveal: MonthlyDrawPresentation };
  return reveal;
}
