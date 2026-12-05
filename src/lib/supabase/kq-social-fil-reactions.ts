import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseServiceClient } from "./admin";
import { getKqSocialFeedOutcome } from "../kanab-quest-social-feed";
import { hitRateLimit } from "../security-rate-limit";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "../kanab-quest-social-types";
import { kqFilChildren, type KqFilReaction } from "../kq-social-unified";
import { pilotReply, strongModel } from "../kq-social-beta/dialogue.mjs";
import { planReaction } from "../kq-social-beta/reaction-angle.mjs";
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
  if (!key?.startsWith("sk-") || !entry.filIntegrated || !snapshot.history.some(e => e.id === entry.id)) return;
  const root = entry.filRootId ? snapshot.history.find(e => e.id === entry.filRootId && e.action === "publish") : entry;
  if (!root || root.action !== "publish") return;
  const post = root.filText ?? getKqSocialFeedOutcome(root)?.text;
  if (!post) return;
  const db = createSupabaseServiceClient();
  // Reserve once per committed action. No duplicate provider calls on replay or failure.
  const ticket = await db.from("kq_social_fil_reactions")
    .upsert({ user_id:userId, entry_id:entry.id }, {onConflict:"user_id,entry_id",ignoreDuplicates:true})
    .select("entry_id").maybeSingle();
  if (ticket.error || !ticket.data) return;
  const quota = await hitRateLimit({key:"kq-social-beta-daily",windowSeconds:86400,maxHits:16});
  if (!quota.allowed) return;

  const digest = createHash("sha256").update(post).digest("hex");
  const plan = planReaction({post,digest,scene:undefined,choice:undefined});
  let person: string | undefined = plan.person?.id;
  let exchange: {nora: string; player: string; previousPlayer?: string} | undefined;
  if (entry.filRootId && entry.filText) {
    const earlier = kqFilChildren(snapshot.history,root.id).filter(e=>e.id!==entry.id && e.createdAt<=entry.createdAt);
    const reactions = await readKqFilReactions(userId,snapshot);
    const previous = [...earlier.map(e=>e.id).reverse(),root.id].map(id=>reactions.find(r=>r.entryId===id)).find(Boolean);
    if (!previous) return; // A scripted previous comment is not passed off as a model response.
    person=previous.person; exchange={nora:previous.text,player:entry.filText,previousPlayer:earlier.at(-1)?.filText};
  }
  if (!person || !Object.hasOwn(neighbors,person)) return;

  const response = await pilotReply({ key:digest,post,character:person,exchange,
    facts:["Discussion fictive de L’Arène. Ne prétends pas connaître le compte du joueur."],
    allowQuestion:false,closing:!!exchange,tone:plan.person?.tone,proactive:!exchange,
    editorialAngle:undefined,prior:undefined,stance:exchange?null:plan.stance,focusText:true }, {
      reserve:async()=>true,chosenModel:strongModel,
      send:(endpoint:string,body:unknown,options:{signal:AbortSignal})=>fetch("https://api.openai.com/v1"+endpoint,{
        method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json"},
        signal:options.signal,redirect:"error",cache:"no-store",body:JSON.stringify(body),
      }),
    });
  if (response.kind!=="reply" || !("text" in response) || typeof response.text!=="string") return;
  const name = (neighbors as Record<string,{name:string}>)[person].name;
  await db.from("kq_social_fil_reactions").update({person,display_name:name,body:response.text})
    .eq("user_id",userId).eq("entry_id",entry.id).is("body",null);
}
