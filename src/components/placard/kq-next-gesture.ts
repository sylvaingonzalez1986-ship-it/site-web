import type { KqPlacardResume } from "@/lib/kanab-quest-hub";
import type { DailyCulture, DailyTourAction } from "@/lib/kq-daily-tour";
import type { KqGesture } from "./KqGestureArt";

function cultureGesture(culture: DailyCulture): KqGesture {
  return culture.kind === "bilan" ? "des" : culture.kind;
}

export function dailyGesture(action: DailyTourAction): KqGesture {
  if (action.kind === "culture") return cultureGesture(action.culture);
  if (action.kind === "arena") return action.result ? "trophee" : "cartes";
  return action.exposed ? "ranger" : action.matured ? "affinage" : "vendre";
}

const actions: Record<KqPlacardResume["kind"], KqGesture | undefined> = {
  drying: "sechage", storage: "ranger", culture: "culture", market: "vendre",
  trim: "taille", jury: "jury", curing: "affinage", "new-culture": "culture",
  finance: "finances", sales: "vendre", workday: "equipe", inspection: "qualite",
  "culture-waiting": "culture", unknown: undefined,
};

export function resumeGesture(kind: KqPlacardResume["kind"], culture?: DailyCulture): KqGesture | undefined {
  return kind === "culture" && culture ? cultureGesture(culture) : actions[kind];
}
