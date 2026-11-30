import type { KqDiscussionCommand, KqDiscussionSnapshot, KqDiscussionThread, KqSocialDiscussionCorpus } from "./kanab-quest-social-discussions-types";

export const KQ_DISCUSSION_INDEX = "fil";

export function isKqDiscussionId(value: unknown): value is string {
  return typeof value === "string" && value !== KQ_DISCUSSION_INDEX && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
}

export function kqDiscussionHref(threadId = KQ_DISCUSSION_INDEX) {
  return `/arene/placard?view=social&discussion=${encodeURIComponent(threadId)}`;
}

export function kqDiscussionSchoolHref(href: string, threadId: string) {
  const url = new URL(href, "https://quartier.invalid");
  if (url.origin !== "https://quartier.invalid" || url.pathname !== "/arene/placard" || url.searchParams.get("view") !== "school") {
    throw new Error("Lien QuizzShow invalide.");
  }
  url.searchParams.set("discussion", threadId);
  return url.pathname + url.search + url.hash;
}

export function kqDiscussionPracticeId(lessonHref: string) {
  return new URL(lessonHref, "https://quartier.invalid").searchParams.get("passage");
}

export function parseKqDiscussionCommand(value: unknown): KqDiscussionCommand | null {
  if (!value || typeof value !== "object" || !Object.hasOwn(value, "threadId") || !Object.hasOwn(value, "choiceId")
    || Object.keys(value).length !== 2 || !("threadId" in value) || !("choiceId" in value)) return null;
  const { threadId, choiceId } = value;
  return isKqDiscussionId(threadId) && (choiceId === null || isKqDiscussionId(choiceId)) ? { threadId, choiceId } : null;
}

export function isKqDiscussionSnapshot(value: unknown): value is KqDiscussionSnapshot {
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1
    || !("ownerId" in value) || typeof value.ownerId !== "string" || !("history" in value) || !Array.isArray(value.history)) return false;
  const isTime = (timestamp: unknown) => typeof timestamp === "string" && Number.isFinite(Date.parse(timestamp));
  return value.history.every(entry => entry && parseKqDiscussionCommand({ threadId: entry.threadId, choiceId: entry.choiceId }) && isTime(entry.readAt)
    && (entry.choiceId === null ? entry.chosenAt === null : isTime(entry.chosenAt)));
}

export function projectKqDiscussions(corpus: KqSocialDiscussionCorpus, snapshot: KqDiscussionSnapshot) {
  const history = new Map(snapshot.history.map(entry => [entry.threadId, entry]));
  const threadById = new Map(corpus.threads.map(thread => [thread.id, thread]));
  const status = (thread: KqDiscussionThread) => {
    if (history.has(thread.id)) return "read";
    return !thread.requires || history.has(thread.requires.threadId) ? "new" : "locked";
  };
  const unread = corpus.threads.filter(thread => status(thread) === "new");
  const read = corpus.threads.filter(thread => status(thread) === "read");
  const locked = corpus.threads.filter(thread => status(thread) === "locked");
  const hasPriorExchange = (thread: KqDiscussionThread) => snapshot.history.some(entry => entry.threadId !== thread.id && entry.choiceId !== null
    && threadById.get(entry.threadId)?.choices.some(choice => choice.id === entry.choiceId && choice.feedback.authorId === thread.authorId));
  return { history, threadById, status, unread, read, locked, hasPriorExchange };
}
