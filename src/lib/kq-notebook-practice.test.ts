import { expect, it } from "vitest";
import { CONTEST_SCORE_CRITERIA } from "@/types/contest";
import { CONTEST_NOTEBOOK_DRAFT_VERSION, contestDraftKey } from "./contest-notebook-draft";
import { KQ_NOTEBOOK_PRACTICE_ENTRY, notebookPracticeGuideKey, notebookPracticeKey, notebookPracticeProofKey, readNotebookPractice, readNotebookPracticeSteps } from "./kq-notebook-practice";

it("keeps the player, page and explicit evaluations isolated from the real notebook", () => {
  const ownerId = "player-1", entryId = KQ_NOTEBOOK_PRACTICE_ENTRY;
  const draft = { ownerId, entryId, version: CONTEST_NOTEBOOK_DRAFT_VERSION, baseReviewVersion: "new", savedAt: Date.now(),
    pageIndex: 2, scores: Object.fromEntries(CONTEST_SCORE_CRITERIA.map(criterion => [criterion, 65])), consumptionMethod: "vaporizer",
    consumptionDetails: "", comment: "", evaluatedCriteria: ["appearance"], aromaTags: [{ tag: "citrus" }], terpeneGuesses: [], modeConfirmed: true };
  expect(new Set([notebookPracticeKey(ownerId), notebookPracticeKey("player-2"), notebookPracticeGuideKey(ownerId), notebookPracticeProofKey(ownerId), contestDraftKey(ownerId, entryId)]).size).toBe(5);
  expect(readNotebookPractice(JSON.stringify(draft), ownerId, entryId)).toMatchObject({ pageIndex: 2, evaluatedCriteria: ["appearance"], modeConfirmed: true });
  expect(readNotebookPractice(JSON.stringify({ ...draft, modeConfirmed: "yes" }), ownerId, entryId)?.modeConfirmed).toBe(false);
  expect(readNotebookPractice(JSON.stringify(draft), "player-2", entryId)).toBeNull();
  expect(readNotebookPractice(JSON.stringify(draft), ownerId, "other-entry")).toBeNull();
  expect(readNotebookPractice(JSON.stringify({ ...draft, pageIndex: 15 }), ownerId, entryId)).toBeNull();
});

it("restores step acknowledgments without grading defaults or trusting malformed storage", () => {
  expect(readNotebookPracticeSteps('["notebook:mode","notebook:mode","notebook:score-drying_curing"]')).toEqual(["notebook:mode", "notebook:score-drying_curing"]);
  expect(readNotebookPracticeSteps('["notebook:mode","farm:confirm-sale"]')).toEqual([]);
});
