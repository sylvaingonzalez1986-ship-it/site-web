import { getKqSocialPublicationDay } from "./kanab-quest-social-daily";
import catalogue from "./kq-social-beta/catalogue.json";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "./kanab-quest-social-types";

export const KQ_FIL_POST_ENERGY = 12;
export const KQ_FIL_REPLY_ENERGY = 4;
export const KQ_FIL_REPLY_LIMIT = 3;
export const KQ_FIL_AXES = ["À la ferme", "Relations métier", "Dans le fil public"] as const;
export type KqFilReaction = { entryId: string; person: string; name: string; text: string };
export function kqFilText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFC").trim();
  return text && text.length <= 420 && new TextEncoder().encode(text).length <= 1000 &&
    !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(text) ? text : null;
}
export function kqFilTopics(seen: string[] = []) {
  return KQ_FIL_AXES.flatMap(axis => {
    const item = catalogue.find(scene => scene.axis === axis && !seen.includes(scene.id));
    return item ? [item] : [];
  }).sort((a,b) => catalogue.indexOf(a) - catalogue.indexOf(b)).slice(0,2);
}
export function kqFilTopic(id: string) { return catalogue.find(s => s.id === id); }
export function kqFilNextTopic(snapshot: KqSocialSnapshot, id: string) {
  return kqFilTopics(snapshot.filSeen).find(topic => topic?.id === id) ?? null;
}
export function kqFilChildren(history: KqSocialHistoryEntry[], root: string) {
  return history.filter(e => e.filRootId === root).slice().reverse();
}

export function hasKqFilPost(snapshot: KqSocialSnapshot, day: string) {
  return snapshot.filDay === day || snapshot.history.some(e => e.action === "publish" &&
    (e.filIntegrated || e.narrativeVersion === 3) && getKqSocialPublicationDay(Date.parse(e.createdAt)) === day);
}
