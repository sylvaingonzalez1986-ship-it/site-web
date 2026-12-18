import { readContestDraft, type ContestNotebookDraft } from "./contest-notebook-draft";

/** Deliberately separate from real notebook drafts, including for the same account. */
export const notebookPracticeKey = (owner: string) => `kq:loic:notebook:practice:v1:${encodeURIComponent(owner)}`;
export const notebookPracticeProofKey = (owner: string) => `kq:loic:notebook:proof:v1:${encodeURIComponent(owner)}`;
export const KQ_NOTEBOOK_PRACTICE_ROUTE = "/arene/carnet/regular?learn=notebook";
export const KQ_NOTEBOOK_PRACTICE_ENTRY = "tutorial-flower";
export const notebookPracticeGuideKey = (owner: string) => `kq:loic:notebook:guide:v1:${encodeURIComponent(owner)}`;
export const KQ_NOTEBOOK_PRACTICED = "kq:loic:notebook-practiced";
export const KQ_NOTEBOOK_PRACTICE_PROOF = "finished-fictional-notebook:v1";

export function readNotebookPractice(raw: string | null, owner: string, entryId: string): (ContestNotebookDraft & { modeConfirmed: boolean }) | null {
  const draft = readContestDraft(raw, owner, entryId, null);
  if (!draft) return null;
  return { ...draft, modeConfirmed: (draft as ContestNotebookDraft & { modeConfirmed?: unknown }).modeConfirmed === true };
}

export function readNotebookPracticeSteps(raw: string | null): string[] {
  try {
    const saved: unknown = JSON.parse(raw ?? "null");
    return Array.isArray(saved) && saved.every(id => typeof id === "string" && /^notebook:[a-z_-]+$/.test(id)) ? [...new Set<string>(saved)] : [];
  } catch { return []; }
}
