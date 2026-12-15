import Image from "next/image";
import { Flame } from "lucide-react";
import { getBuddieArtwork, hasModernBuddieArtwork } from "@/lib/buddie-artwork";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { doesKqCardMatchSituation, getKqSituation, KQ_BUDDIES, type KqGameState, type KqSupportCard } from "@/lib/kanab-quest-game";
import type { KqOfficialFlower } from "@/lib/kanab-quest-api";
import { getKqPlayerCardPermission } from "@/lib/kanab-quest-player-feedback";
import { KqCardEffectGuide as CardEffectGuide } from "./KqCardEffectGuide";
import styles from "./KanabQuestDicePrototype.module.css";

export const KQ_SUPPORT_CATEGORY_LABELS: Record<KqSupportCard["category"], string> = {
  substrate: "Mode de culture", pbi: "Auxiliaire PBI", equipment: "Équipement", "know-how": "Savoir-faire", luck: "Coup de chance",
};

export const KQ_FLOWER_STAT_LABELS = { appearance: "Apparence", aroma: "Terpènes & arômes", vigor: "Vigueur", mastery: "Maîtrise", regularity: "Régularité", cannabinoids: "Potentiel cannabinoïde" } as const;
const BUDDIE_RARITY_LABELS = { common: "Commun", silver: "Argent", gold: "Or", epic: "Épique", legendary: "Légendaire" } as const;
const formatKqScore = (value: number) => value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
type FlowerStatKey = keyof typeof KQ_FLOWER_STAT_LABELS;
export type KqFlowerTcgStatus = KqOfficialFlower["status"] | "new";

const FLOWER_TCG_STATUS_COPY: Record<KqFlowerTcgStatus, { label: string; note: string }> = {
  new: { label: "Nouvelle Fleur", note: "Usage unique · brûlée après son duel" },
  available: { label: "Prête à jouer", note: "Usage unique · brûlée après son duel" },
  queued: { label: "Dans la file", note: "Retirable avant le tirage aléatoire" },
  locked: { label: "Duel engagé", note: "Verrouillée · burn au verdict" },
  burned: { label: "Brûlée", note: "Carte consommée définitivement" },
};

export function KqFlowerTcgCard({
  varietyName,
  varietyCode,
  tier,
  quality,
  stats,
  imageUrl,
  reference,
  status = "available",
  statusLabel,
  selected = false,
}: {
  varietyName: string;
  varietyCode?: string;
  tier: string;
  quality: number;
  stats: Record<string, number>;
  imageUrl?: string;
  reference: string;
  status?: KqFlowerTcgStatus;
  statusLabel?: string;
  selected?: boolean;
}) {
  const buddie = KQ_BUDDIES.find((item) => item.code === varietyCode || item.name === varietyName);
  const buddieArtwork = getBuddieArtwork(buddie?.code ?? varietyCode ?? "", imageUrl);
  const statusCopy = FLOWER_TCG_STATUS_COPY[status];
  const statKeys = (Object.keys(KQ_FLOWER_STAT_LABELS) as FlowerStatKey[]).filter(key => typeof stats[key] === "number");

  return (
    <article
      className={styles.flowerTcgCard}
      data-status={status}
      data-selected={selected || undefined}
      aria-label={`Carte Fleur ${varietyName}, qualité ${quality}, ${statusLabel ?? statusCopy.label}`}
    >
      <header className={styles.flowerTcgHeader}>
        <span>Kanab Quest · Carte Fleur</span>
        <em>#{String(buddie?.cardNumber ?? 0).padStart(3, "0")}</em>
      </header>
      <div className={styles.flowerTcgArtwork} data-buddie-scene={hasModernBuddieArtwork(buddie?.code ?? varietyCode ?? "") || undefined}>
        {buddieArtwork ? (
          <Image
            src={buddieArtwork}
            alt={`Illustration du Buddie ${varietyName}`}
            fill
            sizes="(max-width: 700px) 82vw, 310px"
          />
        ) : (
          <span className={styles.flowerTcgArtworkFallback} aria-hidden="true">
            {varietyName.slice(0, 1)}
          </span>
        )}
        <span className={styles.flowerTcgTier}>{tier}</span>
        <span className={styles.flowerTcgQuality}><strong>{quality}</strong><small>Qualité</small></span>
      </div>
      <div className={styles.flowerTcgIdentity}>
        <span>{buddie ? BUDDIE_RARITY_LABELS[buddie.rarity] : "Fleur officielle"}</span>
        <h3>{varietyName}</h3>
        <small>{reference}</small>
      </div>
      <dl className={styles.flowerTcgStats}>
        {statKeys.map((stat) => (
          <div key={stat}>
            <dt>{KQ_FLOWER_STAT_LABELS[stat]}</dt>
            <dd>{formatKqScore(stats[stat] ?? 0)}</dd>
          </div>
        ))}
      </dl>
      <footer className={styles.flowerTcgFooter}>
        <span><Flame /> {statusLabel ?? statusCopy.label}</span>
        <small>{statusCopy.note}</small>
      </footer>
    </article>
  );
}
export { KqGameDie } from "./KqGameDie";

export function KqCardArtwork({ code, name, producerName, imageUrl }: { code: string; name: string; producerName?: string; imageUrl?: string }) {
  const src = imageUrl || getKqCardArtwork(code);
  return src ? (
    <span className={styles.cardArtwork} data-game-card-artwork>
      <Image src={src} alt={`Illustration de la carte ${name}`} fill sizes="(max-width: 760px) 190px, 220px" />
      {producerName ? <b className={styles.cardArtworkProducer}>{producerName}</b> : null}
    </span>
  ) : null;
}

export function KqSupportCardView({ card, state, copies, handCopies, deckCopies, onPlay, compact = false }: { card: KqSupportCard; state: KqGameState; copies: number | null; handCopies: number; deckCopies: number; onPlay: (code: string) => void; compact?: boolean }) {
  const permission = copies === null ? { allowed: false, reason: "Album à vérifier" } : getKqPlayerCardPermission(state, card, copies);
  const currentSituation = getKqSituation(state);
  const matchesSituation = Boolean(currentSituation && doesKqCardMatchSituation(card, currentSituation));
  const exhausted = card.category !== "pbi"
    && state.usedCards.filter((code) => code === card.code).length >= state.deckCodes.filter((code) => code === card.code).length;
  const active = state.playedThisStage.includes(card.code);
  const unavailable = copies !== null && copies <= 0;
  const album = copies === null ? "album à vérifier" : `album ×${copies}`;
  const status = active ? "Active puis brûlée" : exhausted ? "Copies du deck brûlées" : unavailable ? "Aucune copie restante" : permission.allowed ? "Jouable maintenant" : permission.reason;
  return (
    <button
      type="button"
      className={styles.supportCard}
      data-category={card.category}
      data-rarity={card.rarity}
      data-action-card={card.code}
      data-card-playable={permission.allowed}
      data-situation-match={matchesSituation}
      data-active={active || undefined}
      data-compact={compact || undefined}
      onClick={() => onPlay(card.code)}
      aria-haspopup="dialog"
      aria-label={`Consulter ${card.name}. ${card.xpCost} XP. ${status}. ${card.description}`}
    >
      {compact ? <span className={styles.cardQuickHeading}><strong>{card.name}</strong><b>{card.xpCost}<small> XP</small></b></span> : null}
      <span className={styles.cardQuickStatus} data-card-status data-playable={permission.allowed}>{status}</span>
      <KqCardArtwork code={card.code} name={card.name} />
      {!compact ? <span className={styles.cardCost}>{card.xpCost}<small>XP</small></span> : null}
      <span className={styles.cardCollection}>{card.category === "pbi" ? `Réserve PBI · ${album}` : `Main ×${handCopies} · deck ×${deckCopies} · ${album}`}</span>
      {!compact ? <strong>{card.name}</strong> : null}
      {!compact && <><em>{KQ_SUPPORT_CATEGORY_LABELS[card.category]}</em>
      <span className={styles.cardCompatibility} data-matches={matchesSituation}>{matchesSituation ? "Adaptée à cet incident" : "Pour un autre incident"}</span>
      <CardEffectGuide card={card} /></>}
      {compact ? <p className={styles.cardQuickEffect}>{card.description}</p> : null}
      <small className={styles.cardReason}>{compact ? "Examiner la carte" : permission.reason}</small>
    </button>
  );
}

