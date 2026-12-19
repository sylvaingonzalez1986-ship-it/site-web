"use client";
import { useRef, useState } from "react";
import { canRetryKqFilPost } from "@/lib/kq-fil-retry";
import { kqFilChildren, kqFilText, KQ_FIL_REPLY_ENERGY, KQ_FIL_REPLY_LIMIT } from "@/lib/kq-social-unified";
import type { KqSocialHistoryEntry, KqSocialSnapshot } from "@/lib/kanab-quest-social-types";
import type { KqSocialPlayer } from "@/lib/kanab-quest-social-player";
import { KqSocialPublishedPost } from "./KqSocialFeed";
import { useKqPlayerActionTime } from "./KqPlayerActionTime";
import styles from "./KqSocialFeed.module.css";

export function KqFilThread({ root, snapshot, player, busy, onReply, onRetry, retryNow, receipt }: { root: KqSocialHistoryEntry; snapshot: KqSocialSnapshot;
  player: KqSocialPlayer; busy: boolean; receipt?: KqSocialHistoryEntry; retryNow?: number; onRetry?: (postId: string) => Promise<string>; onReply?: (postId: string, text: string) => void; }) {
  const [draft,setDraft] = useState("");
  const [submitted,setSubmitted] = useState<{ text: string; previousIds: Set<string> } | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryMessage, setRetryMessage] = useState("");
  const retryLock = useRef(false);
  async function retry() {
    if (!onRetry || retryLock.current || busy) return;
    retryLock.current = true;
    setRetrying(true);
    setRetryMessage("");
    try { setRetryMessage(await onRetry(root.id)); }
    finally { retryLock.current = false; setRetrying(false); }
  }
  const workTime = useKqPlayerActionTime("social","fil-reply");
  const turns = kqFilChildren(snapshot.history,root.id), reactions=snapshot.filReactions ?? [];
  const render = (id: string) => {
    const r = reactions.find(x=>x.entryId===id);
    return r ? <article className={styles.comment} data-fil-ai-comment={id}><div className={styles.commentContent}>
      <strong>{r.name}</strong><p>{r.text}</p>
    </div></article> : null;
  };
  const last = [...turns].reverse().map(t=>reactions.find(r=>r.entryId===t.id)).find(Boolean) ?? reactions.find(r=>r.entryId===root.id);
  const lastTurn = turns.at(-1);
  const waitingForReply = lastTurn && !reactions.some(reaction => reaction.entryId === lastTurn.id);
  const published = submitted && turns.some(turn => !submitted.previousIds.has(turn.id) && turn.filText === submitted.text);
  const inputValue = published ? "" : draft;
  const text = kqFilText(inputValue);
  const feedback = (entry: KqSocialHistoryEntry) => receipt?.id === entry.id && <p className={styles.filReceipt}
    role="status" data-social-inline-result={entry.id}>
    {entry.action === "reply" ? "Réponse publiée" : "Post publié"}
    {entry.energyDelta !== 0 ? ` · ${entry.energyDelta < 0 ? "−" : "+"}${Math.abs(entry.energyDelta)} pts de mental` : ""}
  </p>;
  return <KqSocialPublishedPost entry={root} player={player}>
    <div className={styles.comments} aria-label="Discussion sous le post">
      {feedback(root)}
      {render(root.id)}
      {turns.map(turn => <div key={turn.id}><article className={styles.comment}><div className={styles.commentContent}>
        <strong>Toi</strong><p translate="no">{turn.filText}</p>{feedback(turn)}</div></article>{render(turn.id)}</div>)}
      {waitingForReply && last && onReply && <p className={styles.filWaiting} role="status">{(retryNow ?? 0) - Date.parse(lastTurn.createdAt) < 45000
        ? "La réaction à ta dernière réponse peut prendre un instant." : "Pas encore de réaction à ta dernière réponse."}</p>}
      {!last && onRetry && <div className={styles.filRetry}>
        <p role="status">{retrying ? "Recherche d’une réaction…" : retryMessage || (canRetryKqFilPost(root, retryNow ?? 0) ? "Pas encore de réaction." : "Laisse un instant aux personnages pour réagir.")}</p>
        {!retrying && canRetryKqFilPost(root, retryNow ?? 0) && <button type="button" disabled={busy}
          data-fil-retry onClick={() => void retry()}>Relancer la réaction</button>}
      </div>}
      {last && onReply && turns.length < KQ_FIL_REPLY_LIMIT ? <form className={styles.filReply} onSubmit={e=>{e.preventDefault();if(!busy&&text&&snapshot.energy>=KQ_FIL_REPLY_ENERGY){setSubmitted({text,previousIds:new Set(turns.map(turn => turn.id))});onReply(root.id,text);}}}>
        <label>Répondre à {last.name}<textarea value={inputValue} maxLength={420} onChange={event=>{setDraft(event.target.value);setSubmitted(null);}} disabled={busy}/></label>
        <div className={styles.publishRow}><small>{workTime.label}</small><button type="submit" disabled={!text || busy || snapshot.energy < KQ_FIL_REPLY_ENERGY}>Répondre · {KQ_FIL_REPLY_ENERGY} pts de mental</button></div>
      </form> : null}
    </div>
  </KqSocialPublishedPost>;
}
