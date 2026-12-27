import type { SylvainState } from "./kanab-quest-sylvain-guide";
import type { FarmGuideDestination } from "./kanab-quest-guide-navigation";

/** A shorter entrance to the existing learning paths, not a second tutorial. */
export const FIRST_MINUTE_DESTINATIONS = {
  farm: { view: "workshop", section: "equipment" },
  arena: { view: "competition", href: "/arene/placard?view=competition&guide=loic-dice" },
  cards: { view: "shop", href: "/arene/placard?view=shop&section=buddies&guide=first-packs" },
} as const satisfies Record<string, FarmGuideDestination>;

export function showFirstMinutes({ state, history, hub, authenticated, practiceOnly }: {
  state: SylvainState;
  history: "checking" | "ready" | "partial" | "error";
  hub: boolean;
  authenticated: boolean;
  practiceOnly: boolean;
}) {
  // An incomplete history is not proof of a new farm. A resumed or dismissed
  // guide retains exactly its existing behaviour, including every saved step.
  return hub && authenticated && !practiceOnly && history === "ready" && state.mode === "invited"
    && state.completed.length === 0 && state.skipped.length === 0 && !state.selected && !state.cycle && !state.cycleHistory?.length;
}

/** Offer a practice match while a first sowing is waiting, never before receipt. */
export function showPracticeWhileWaiting(state: SylvainState, current?: string, replay = false) {
  return state.mode === "active" && !replay && current === "next" && state.completed.includes("launch");
}

/** These are entry-only shortcuts, never a permanent mode inherited by an unrelated building. */
export function clearFirstMinuteGuideForView(search: URLSearchParams, nextView: string) {
  const marker = search.get("guide");
  if ((marker === "loic-dice" && nextView !== "competition") || (marker === "first-packs" && nextView !== "shop")) search.delete("guide");
}
