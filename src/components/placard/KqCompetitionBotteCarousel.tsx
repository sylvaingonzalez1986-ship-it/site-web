"use client";

import { useRef, useState, type ReactNode } from "react";
import type { CompetitionCard } from "@/lib/kq-competition-contract";

type HandCard = CompetitionCard & { allowed: boolean; used: boolean; reason: string };
type Props = {
  art: (card: CompetitionCard) => ReactNode;
  blocked?: boolean;
} & (
  { mode: "hand"; cards: HandCard[]; showPlayableFirst?: boolean; onPlay: (code: string) => void; }
  | { mode: "deck"; cards: CompetitionCard[]; deck: readonly string[]; limit: number; onToggle: (code: string) => void; }
);

const rarity = {
  common: ["Commune", "●"],
  uncommon: ["Peu commune", "◆"],
  rare: ["Rare", "✦"],
  epic: ["Épique", "✷"],
} as const;
const rarityCodesByLabel: Record<string, keyof typeof rarity> = {
  commune: "common", "peu commune": "uncommon", rare: "rare", "épique": "epic",
};
export function KqCompetitionBotteCarousel(props: Props) {
  const {cards, mode, art, blocked} = props;
  const [picked, setPicked] = useState<string | undefined>(() =>
    props.mode === "hand" && props.showPlayableFirst ? props.cards.find(card => card.allowed && !card.used)?.code : undefined);
  const swipe = useRef<{x:number;y:number} | undefined>(undefined);
  const swipedAt = useRef(-1000);
  const index = Math.max(0, cards.findIndex(card => card.code === picked));
  const card = cards[index];
  if (!card) return <p>Tu n’as pas de carte en main à cette étape.</p>;
  const move = (offset: number) => setPicked(cards[(index + offset + cards.length) % cards.length].code);
  const hand = mode === "hand" ? props.cards[index] : null;
  const used = Boolean(hand?.used);
  const inDeck = mode === "deck" && props.deck.includes(card.code);
  const full = mode === "deck" && !inDeck && props.deck.length >= props.limit;
  const state = used ? "used" : hand ? hand.allowed ? "playable" : "blocked" : inDeck ? "selected" : "catalogue";
  const label = card.rarity.trim().toLocaleLowerCase("fr");
  const rarityCode = rarityCodesByLabel[label] ?? (Object.hasOwn(rarity,label) ? label as keyof typeof rarity : undefined);
  const [rarityName, mark] = rarityCode ? rarity[rarityCode] : [card.rarity, "◇"];
  return <section className="botte-carousel" data-botte-carousel={mode} aria-roledescription="carrousel"
    aria-label={mode === "hand" ? "Cartes en main" : "Choix des cartes de la Botte"}
    tabIndex={0} onKeyDown={event=>{
      if(cards.length<2 || (event.key!=="ArrowLeft" && event.key!=="ArrowRight")) return;
      event.preventDefault();
      move(event.key==="ArrowLeft"?-1:1);
    }}>
    <div className="botte-navigation">
      <button type="button" className="paper botte-arrow" aria-label="Carte précédente" disabled={cards.length<2} onClick={()=>move(-1)}>‹</button>
      <div>
        <span className="botte-counter" aria-live="polite" aria-atomic="true">{index+1} / {cards.length}</span>
        <small>{cards.length>1 ? "Glisse ou utilise les flèches" : "Une seule carte"}</small>
      </div>
      <button type="button" className="paper botte-arrow" aria-label="Carte suivante" disabled={cards.length<2} onClick={()=>move(1)}>›</button>
    </div>
    <div className="botte-stage" data-stack={cards.length>1}
      onTouchStart={event=>{const p=event.touches[0]; swipe.current=event.touches.length===1 && p ? {x:p.clientX,y:p.clientY} : undefined;}}
      onTouchCancel={()=>{swipe.current=undefined;}}
      onTouchEnd={event=>{
        const start=swipe.current;
        swipe.current=undefined;
        const end=event.changedTouches[0];
        if(!start||!end||cards.length<2) return;
        const dx=end.clientX-start.x,dy=end.clientY-start.y;
        if(Math.abs(dx)>=42 && Math.abs(dx)>Math.abs(dy)*1.3){swipedAt.current=performance.now();move(dx<0?1:-1);}
      }}
      onClickCapture={event=>{if(performance.now()-swipedAt.current<260){event.preventDefault();event.stopPropagation();}}}>
      <article className="botte-card" key={card.code} data-botte-code={card.code} data-botte-state={state} data-botte-rarity={rarityCode} aria-label={card.name}>
        <header className="botte-card-header">
          <div className="botte-title"><span>Carte de la Botte</span><h3>{card.name}</h3></div>
          <div className="botte-xp" aria-label={`Coût : ${card.xp} XP`}><strong>{card.xp}</strong><span>XP</span></div>
        </header>
        <div className="botte-picture">{art(card)}</div>
        <div className="botte-type">
          <span data-rarity-label><strong aria-hidden="true">{mark}</strong> {rarityName}</span>
          <span>{card.timing}</span>
        </div>
        <div className="botte-effect"><p>{card.description}</p></div>
        <footer className="botte-footer">
          <span>BOTTE DU CHANVRIER</span><span>N° {card.code.slice(-3)}</span>
        </footer>
      </article>
    </div>
    {mode === "deck" && !!card.stages?.length && <p aria-live="polite">
      <strong>Selon la situation</strong> · {card.stages.length === 6 ? "Toutes les étapes" : card.stages.join(" · ")}
    </p>}
    {mode === "hand" && hand ? <div className="botte-command" aria-live="polite">
      {hand.allowed && !used ? <button className="gold" type="button" disabled={blocked} onClick={()=>props.onPlay(card.code)}>Jouer {card.name}</button> :
        <p><b>{used?"✓ Déjà jouée":"Indisponible"}</b>{!used && <span>{hand.reason}</span>}</p>}
    </div> : mode === "deck" ? <div className="botte-command">
      <button className={inDeck?"paper":"gold"} type="button" disabled={blocked || full} onClick={()=>props.onToggle(card.code)}>{inDeck ? "✓ Retirer de ma sélection" : "Ajouter à ma sélection"}</button>
      {full && <p>Les {props.limit} places sont prises.</p>}
    </div> : null}
  </section>;
}
