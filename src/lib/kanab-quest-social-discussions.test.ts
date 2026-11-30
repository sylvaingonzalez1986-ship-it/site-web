import { describe, expect, it } from "vitest";
import { KQ_SOCIAL_DISCUSSIONS } from "./kanab-quest-social-discussions-content";
import { isKqDiscussionId, isKqDiscussionSnapshot, kqDiscussionHref, kqDiscussionPracticeId, kqDiscussionSchoolHref, parseKqDiscussionCommand, projectKqDiscussions } from "./kanab-quest-social-discussions";
import type { KqDiscussionSnapshot, KqSocialDiscussionCorpus } from "./kanab-quest-social-discussions-types";

const corpus: KqSocialDiscussionCorpus = KQ_SOCIAL_DISCUSSIONS;
const initial: KqDiscussionSnapshot = { version: 1, ownerId: "10000000-0000-4000-8000-000000000001", history: [] };

describe("authored discussion catalogue", () => {
  it("keeps twelve stable threads, six characters, and three connected arcs with real choice recalls", () => {
    expect(corpus.threads).toHaveLength(12);
    expect(corpus.characters).toHaveLength(6);
    expect(corpus.arcs).toHaveLength(3);
    const { threadById } = projectKqDiscussions(corpus, initial);
    const characters = new Set(corpus.characters.map(character => character.id));
    expect(characters.size).toBe(6);
    expect(threadById.size).toBe(12);
    for (const arc of corpus.arcs) {
      const scenes = corpus.threads.filter(thread => thread.arcId === arc.id);
      expect(scenes.length).toBeGreaterThanOrEqual(3);
      expect(scenes.length).toBeLessThanOrEqual(5);
      expect(scenes.map(scene => scene.requires?.threadId)).toEqual([undefined, ...scenes.slice(0, -1).map(scene => scene.id)]);
      expect(scenes.some(scene => scene.lesson?.quizId)).toBe(true);
      expect(scenes.some(scene => !!scene.recalls?.length)).toBe(true);
    }
    for (const thread of corpus.threads) {
      expect(isKqDiscussionId(thread.id)).toBe(true);
      expect(characters.has(thread.authorId)).toBe(true);
      for (const message of [...(thread.replies ?? []), ...(thread.recalls ?? []), ...thread.choices.map(choice => choice.feedback)]) {
        expect(characters.has(message.authorId)).toBe(true);
      }
      for (const recall of thread.recalls ?? []) {
        const previous = threadById.get(recall.threadId);
        expect(previous?.arcId).toBe(thread.arcId);
        expect(previous?.choices.some(choice => choice.id === recall.choiceId)).toBe(true);
        expect(corpus.threads.indexOf(previous!)).toBeLessThan(corpus.threads.indexOf(thread));
      }
      const choiceIds = thread.choices.map(choice => choice.id);
      expect(choiceIds.every(isKqDiscussionId)).toBe(true);
      expect(new Set(choiceIds).size).toBe(choiceIds.length);
      if (thread.lesson) {
        expect(kqDiscussionSchoolHref(thread.lesson.href, thread.id)).toContain(`discussion=${thread.id}`);
        if (thread.lesson.quizId) expect(kqDiscussionPracticeId(thread.lesson.href)).toMatch(/^formation-/);
      }
    }
  });

  it("prioritizes available unread scenes and keeps the same resume point without elapsed time", () => {
    const beginning = corpus.threads.find(thread => !thread.requires && corpus.threads.some(next => next.requires?.threadId === thread.id))!;
    const next = corpus.threads.find(thread => thread.requires?.threadId === beginning.id)!;
    const unread = projectKqDiscussions(corpus, initial);
    expect(unread.unread).toContain(beginning);
    expect(unread.locked).toContain(next);
    const afterReading = projectKqDiscussions(corpus, { ...initial, history: [{
      threadId: beginning.id, choiceId: null, readAt: "2026-11-26T00:00:00.000Z", chosenAt: null,
    }] });
    expect(afterReading.unread).toContain(next);
    expect(afterReading.read).toContain(beginning);
    expect(kqDiscussionHref(next.id)).toMatch(/\?view=social&discussion=/);
  });

  it("can reach every ending through every response or a read without replying", () => {
    for (const arc of corpus.arcs) {
      const scenes = corpus.threads.filter(thread => thread.arcId === arc.id);
      let routes = [initial];
      for (const scene of scenes) {
        routes = routes.flatMap(snapshot => {
          const before = projectKqDiscussions(corpus, snapshot);
          expect(before.unread).toContain(scene);
          return [null, ...scene.choices.map(choice => choice.id)].map(choiceId => ({ ...snapshot, history: [...snapshot.history, {
            threadId: scene.id, choiceId, readAt: "2026-11-26T00:00:00.000Z", chosenAt: choiceId ? "2026-11-26T00:00:00.000Z" : null,
          }] }));
        });
      }
      for (const state of routes) expect(projectKqDiscussions(corpus, state).read).toEqual(scenes);
    }
  });

  it("rejects unknown save versions, malformed commands and external lesson links", () => {
    expect(isKqDiscussionSnapshot({ ...initial, version: 2 })).toBe(false);
    expect(parseKqDiscussionCommand({ threadId: "fil", choiceId: null })).toBeNull();
    expect(parseKqDiscussionCommand({ threadId: "tissage", choiceId: [] })).toBeNull();
    expect(() => kqDiscussionSchoolHref("https://example.com/arene/placard?view=school", "tissage")).toThrow();
  });

  it("derives prior exchanges from the person who actually responded to a registered choice", () => {
    const thread = corpus.threads.find(candidate => candidate.id === "corde-tiroir")!;
    const later = corpus.threads.find(candidate => candidate.id === "corde-vitrine")!;
    const readAt = "2026-11-26T00:00:00.000Z";
    expect(projectKqDiscussions(corpus, { ...initial, history: [{ threadId: thread.id, readAt, choiceId: null, chosenAt: null }] }).hasPriorExchange(later)).toBe(false);
    const result = projectKqDiscussions(corpus, { ...initial, history: [{ threadId: thread.id, readAt, choiceId: "verso", chosenAt: readAt }] });
    expect(result.hasPriorExchange(later)).toBe(true);
    expect(result.hasPriorExchange(thread)).toBe(false);
  });
});
