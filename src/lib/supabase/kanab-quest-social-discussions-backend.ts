import "server-only";
import { KQ_SOCIAL_DISCUSSIONS } from "../kanab-quest-social-discussions-content";
import { isKqDiscussionSnapshot } from "../kanab-quest-social-discussions";
import type { KqDiscussionCommand, KqSocialDiscussionCorpus } from "../kanab-quest-social-discussions-types";
import { createSupabaseServiceClient } from "./admin";

export class KqDiscussionError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const corpus: KqSocialDiscussionCorpus = KQ_SOCIAL_DISCUSSIONS;
const threads = new Map(corpus.threads.map(thread => [thread.id, thread]));

export async function getKqSocialDiscussions(userId: string, command?: KqDiscussionCommand) {
  const thread = command ? threads.get(command.threadId) : undefined;
  if (command && (!thread || (command.choiceId !== null && !thread.choices.some(choice => choice.id === command.choiceId)))) {
    throw new KqDiscussionError("Ce fil ou cette réponse n’est plus disponible.", 400);
  }
  const { data, error } = await createSupabaseServiceClient().rpc("rpc_kq_social_discussions", {
    p_user_id: userId, p_thread_id: thread?.id ?? null, p_choice_id: command?.choiceId ?? null,
    p_required_id: thread?.requires?.threadId ?? null,
  });
  if (error?.message === "discussion_locked") throw new KqDiscussionError("Lis d’abord le fil précédent pour ouvrir cette suite.", 409);
  if (error?.message === "discussion_already_chosen") throw new KqDiscussionError("Une réponse est déjà enregistrée pour ce fil.", 409);
  if (error || !isKqDiscussionSnapshot(data) || data.ownerId.toLowerCase() !== userId.toLowerCase()) {
    throw new KqDiscussionError("Les discussions sont momentanément indisponibles.", 503);
  }
  return data;
}
