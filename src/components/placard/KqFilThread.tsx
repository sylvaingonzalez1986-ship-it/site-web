"use client";
import { useState } from "react";
import { kqFilChildren, kqFilText, KQ_FIL_REPLY_ENERGY, KQ_FIL_REPLY_LIMIT } from "@/lib/kq-social-unified";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "@/lib/kanab-quest-social-types";
import type { KqSocialPlayer } from "@/lib/kanab-quest-social-player";
import { KqSocialPublishedPost } from "./KqSocialFeed";
import { useKqPlayerActionTime } from "./KqPlayerActionTime";
import styles from "./KqSocialFeed.module.css";

export function KqFilThread({ root, snapshot, player, busy, onReply }: { root: KqSocialHistoryEntry; snapshot: KqSocialSnapshot;
  player: KqSocialPlayer; busy: boolean; onReply?: (postId: string, text: string) => void; }) {
  const [draft,setDraft] = useState("");
  const workTime = useKqPlayerActionTime("social","fil-reply");
  const turns = kqFilChildren(snapshot.history,root.id), reactions=snapshot.filReactions ?? [];
  const render = (id: string) => {
    const r = reactions.find(x=>x.entryId===id);
    return r ? <article className={styles.comment} data-fil-ai-comment={id}><div className={styles.commentContent}>
      <strong>{r.name}</strong><p>{r.text}</p>
    </div></article> : null;
  };
  const last = [...turns].reverse().map(t=>reactions.find(r=>r.entryId===t.id)).find(Boolean) ?? reactions.find(r=>r.entryId===root.id);
  const text = kqFilText(draft);
  return <KqSocialPublishedPost entry={root} player={player}>
    <div className={styles.comments} aria-label="Discussion sous le post">
      {render(root.id)}
      {turns.map(turn => <div key={turn.id}><article className={styles.comment}><div className={styles.commentContent}>
        <strong>Toi</strong><p>{turn.filText}</p></div></article>{render(turn.id)}</div>)}
      {last && onReply && turns.length < KQ_FIL_REPLY_LIMIT ? <form className={styles.filReply} onSubmit={e=>{e.preventDefault();if(!busy&&text&&snapshot.energy>=KQ_FIL_REPLY_ENERGY){onReply(root.id,text);setDraft("");}}}>
        <label>Répondre à {last.name}<textarea value={draft} maxLength={420} onChange={event=>setDraft(event.target.value)} disabled={busy}/></label>
        <div className={styles.publishRow}><small>{workTime.label}</small><button type="submit" disabled={!text || busy || snapshot.energy < KQ_FIL_REPLY_ENERGY}>Répondre · {KQ_FIL_REPLY_ENERGY} pts de mental</button></div>
      </form> : null}
    </div>
  </KqSocialPublishedPost>;
}
