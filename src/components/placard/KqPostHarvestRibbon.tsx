import Image from "next/image";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import type { KqHarvestState } from "@/lib/kanab-quest-harvests";
import styles from "./KqPostHarvestRibbon.module.css";
import { postHarvestReference, type KqLotPassportStep } from "@/lib/kq-postharvest-passport";
import { KQ_HARVEST_COMMERCE_ART } from "./KqPostHarvestArtwork";

export type KqPostHarvestStage = KqLotPassportStep;
const stages = [
  { id: "drying", label: "Séchoir", art: "/placard/warehouse-v3/flower-drying-room.webp", tone: "sky" },
  { id: "storage", label: "Stockage", art: "/placard/ui/navigation/warehouse-v2.webp", tone: "sage" },
  { id: "jury", label: "Jury", art: "/placard/ui/help-quality-v1.webp", tone: "apricot" },
  { id: "commerce", label: "Vente", art: KQ_HARVEST_COMMERCE_ART, tone: "blue" },
] as const;

export function postHarvestStage(state: KqHarvestState, drying = false): KqPostHarvestStage {
  if (drying) return "drying";
  if (state === "jury" || state === "queued" || state === "duel") return "jury";
  if (state === "ready" || state === "empty") return "commerce";
  return "storage";
}

/** An illustrated location marker, never a set of buttons or proof of a server action. */
export function KqPostHarvestRibbon({ stage, label, flowerId, runId, confirmed = [] }: { stage: KqPostHarvestStage; label?: string; flowerId?: string; runId?: string; confirmed?: readonly KqPostHarvestStage[] }) {
  return <section className={styles.ribbon} data-postharvest-ribbon={stage} data-passport-lot={flowerId} data-passport-run={!flowerId ? runId : undefined} aria-label="Parcours post-récolte">
    <div className={styles.caption}><span>{flowerId ? <>Lot <b>{postHarvestReference(flowerId)}</b></> : runId ? <>Culture <b>{postHarvestReference(runId)}</b></> : "Du lot à la vente"}</span><strong>{label ?? stages.find(s => s.id === stage)?.label}</strong></div>
    <ol className={styles.route}>
      {stages.map((s, i) => <li key={s.id} data-current={s.id === stage || undefined} data-verified={confirmed.includes(s.id) || undefined} aria-current={s.id === stage ? "step" : undefined}>
        <span className={styles.illustration} data-tone={s.tone}><Image src={s.art} alt="" width={64} height={64} sizes="64px" unoptimized />{confirmed.includes(s.id) ? <span className={styles.verified} aria-hidden="true"><Check size={13}/></span> : s.id === stage && <span className={styles.marker} aria-hidden="true">●</span>}</span>
        <span>{s.label}{confirmed.includes(s.id) && <span className="sr-only"> · enregistré</span>}</span>{i < stages.length - 1 && <ArrowRight className={styles.arrow} size={12} aria-hidden="true" />}
      </li>)}
    </ol>
  </section>;
}

/** A short one-shot, only on an authoritative receipt. Replays aren't celebrations. */
export function KqPostHarvestReceiptArt({ stage, replay = false }: { stage: KqPostHarvestStage; replay?: boolean }) {
  const entry = stages.find(s => s.id === stage)!;
  return <span className={styles.receiptArt} data-postharvest-receipt-art={stage} data-replayed={replay || undefined} aria-hidden="true">
    <Image src={entry.art} alt="" width={76} height={76} unoptimized />
    <span className={styles.receiptSeal}><Check size={18}/></span>
  </span>;
}

export function KqPostHarvestPending({ text = "Confirmation du jeu en cours" }: { text?: string }) {
  return <div className={styles.pending} role="status" data-postharvest-pending><Clock3 size={18} aria-hidden="true" /><span>{text}</span></div>;
}
