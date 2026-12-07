import { createHash } from "node:crypto";
import { getKqSocialFeedOutcome } from "./kanab-quest-social-feed";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "./kanab-quest-social-types";
import { KQ_FIL_REPLY_LIMIT, kqFilTopic, kqFilText, type KqFilReaction } from "./kq-social-unified";
import { priceStableStance } from "./kq-social-beta/grounding.mjs";
import { planReaction } from "./kq-social-beta/reaction-angle.mjs";

/** Reconstruct only the thread that the server actually committed. History is newest first. */
export function buildKqFilReactionInput(snapshot: KqSocialSnapshot, entryId: string, reactions: KqFilReaction[] = []) {
  const index = snapshot.history.findIndex(item => item.id === entryId);
  const entry = snapshot.history[index];
  if (!entry?.filIntegrated || (entry.action !== "publish" && entry.action !== "reply")) return null;

  const before = snapshot.history.slice(index + 1);
  const isPost = (item: KqSocialHistoryEntry) => item.filIntegrated && item.action === "publish" && item.platform;
  const root = entry.action === "publish" ? entry : before.find(item => item.id === entry.filRootId);
  if (!root || !isPost(root)) return null;
  const post = root.filText ?? getKqSocialFeedOutcome(root)?.text;
  if (!post) return null;

  const key = createHash("sha256").update(post).digest("hex");
  const topic = root.choiceId === "fil-publish" ? kqFilTopic(root.scenarioId) : undefined;
  const template = topic?.options.findIndex(option => kqFilText(option) === post) ?? -1;
  const plan = planReaction({ post, digest: key, scene: template >= 0 ? topic : undefined, choice: template });
  const stance = plan.stance?.id === "prix-stable" || (topic?.id === "terrain-1" && template === 0) ? priceStableStance : plan.stance;
  const facts: string[] = [];
  if (topic && (template >= 0 || (topic.id === "terrain-1" && stance?.id === "prix-stable"))) {
    const scene = `Situation fictive avant le post : ${topic.scene}`;
    if (Buffer.byteLength(scene) <= 480) facts.push(scene);
  }

  let character: string | undefined = plan.person?.id;
  let exchange: { nora: string; player: string; previousPlayer?: string } | undefined;
  let closing = false;
  if (entry.action === "reply") {
    if (!entry.filText) return null;
    const previousTurns = before.filter(item => item.filIntegrated && item.action === "reply" && item.filRootId === root.id);
    // Do not mix a generated comment on an older turn with a different player's message.
    const addressedTurn = [...previousTurns, root].find(item => reactions.some(reaction => reaction.entryId === item.id));
    const previous = addressedTurn && reactions.find(reaction => reaction.entryId === addressedTurn.id);
    if (!previous) return null;
    character = previous.person;
    exchange = { nora: previous.text, player: entry.filText,
      previousPlayer: addressedTurn?.action === "reply" ? addressedTurn.filText : undefined };
    closing = previousTurns.length + 1 >= KQ_FIL_REPLY_LIMIT;
  }
  if (!character) return null;

  return {
    key, post, character, facts, exchange,
    closing, unifiedThread: true, focusText: true,
    // One concrete question is optional on an authored opening. Replies need not prompt again.
    allowQuestion: !exchange && (plan.person?.allowQuestion === true || (topic?.id === "terrain-1" && template === 0)),
    tone: exchange ? undefined : plan.person?.tone,
    proactive: !exchange,
    editorialAngle: exchange ? undefined : plan.angle,
    prior: exchange ? undefined : plan.prior,
    stance: exchange ? null : stance,
  };
}
