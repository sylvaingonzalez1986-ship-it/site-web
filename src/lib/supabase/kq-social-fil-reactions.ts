import "server-only";
import { createSupabaseServiceClient } from "./admin";
import { hitRateLimit } from "../security-rate-limit";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "../kanab-quest-social-types";
import type { KqFilReaction } from "../kq-social-unified";
import { buildKqFilReactionInput } from "../kq-social-fil-context";
import { pilotReply, strongModel } from "../kq-social-beta/dialogue.mjs";
import { neighbors } from "../kq-social-beta/dist/neighbors.mjs";

type Row = { entry_id: string; person: string | null; display_name: string | null; body: string | null };
const asReaction = (row: Row): KqFilReaction | null => row.person && row.display_name && row.body
  ? { entryId: row.entry_id, person: row.person, name: row.display_name, text: row.body } : null;
export async function readKqFilReactions(userId: string, snapshot: KqSocialSnapshot): Promise<KqFilReaction[]> {
  const keys = snapshot.history.filter(e => e.filIntegrated).map(e => e.id);
  if (!keys.length) return [];
  const {data,error} = await createSupabaseServiceClient().from("kq_social_fil_reactions")
    .select("entry_id,person,display_name,body").eq("user_id",userId).in("entry_id",keys);
  if (error || !data) return [];
  return (data as Row[]).flatMap(row => {const reaction=asReaction(row);return reaction?[reaction]:[];});
}

export async function generateKqFilReaction(userId: string, snapshot: KqSocialSnapshot, entry: KqSocialHistoryEntry) {
  const key = process.env.KQ_SOCIAL_BETA_OPENAI_API_KEY?.trim();
  if (!key?.startsWith("sk-") || !entry.filIntegrated) return;
  const reactions = entry.action === "reply" ? await readKqFilReactions(userId, snapshot) : [];
  const input = buildKqFilReactionInput(snapshot, entry.id, reactions);
  if (!input || !Object.hasOwn(neighbors, input.character)) return;
  const db = createSupabaseServiceClient();
  // Reserve once per committed action. No duplicate provider calls on replay or failure.
  const ticket = await db.from("kq_social_fil_reactions")
    .upsert({ user_id:userId, entry_id:entry.id }, {onConflict:"user_id,entry_id",ignoreDuplicates:true})
    .select("entry_id").maybeSingle();
  if (ticket.error || !ticket.data) return;
  const quota = await hitRateLimit({key:"kq-social-beta-daily",windowSeconds:86400,maxHits:16});
  if (!quota.allowed) return;

  const response = await pilotReply(input, {
      reserve:async()=>true,chosenModel:strongModel,
      send:(endpoint:string,body:unknown,options:{signal:AbortSignal})=>fetch("https://api.openai.com/v1"+endpoint,{
        method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json"},
        signal:options.signal,redirect:"error",cache:"no-store",body:JSON.stringify(body),
      }),
    });
  if (response.kind!=="reply" || !("text" in response) || typeof response.text!=="string") return;
  const person = input.character;
  const name = (neighbors as Record<string,{name:string}>)[person].name;
  await db.from("kq_social_fil_reactions").update({person,display_name:name,body:response.text})
    .eq("user_id",userId).eq("entry_id",entry.id).is("body",null);
}
