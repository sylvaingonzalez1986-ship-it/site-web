"use client";

import Image from "next/image";
import { ArrowRight, Check, Minus, Plus, X } from "lucide-react";
import { shopFrontSrc } from "./kq-shop-front";
import { useKqSceneMotion } from "./useKqSceneMotion";
import styles from "./KqCommercialProgress.module.css";

const shop = "/placard/channel-cbd-shop-sylvain-v2.webp";
const heads = ["crop", "bob", "long", "buzz", "curls"].map(hair => `/contest/avatars/chanvrier-v6/head-${hair}.webp`);
type Kind = "shops" | "clients" | "visits";
const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
export function knownCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

/** Bounded, exact display of recorded gains/losses. Never estimates missing receipt counts. */
export function networkPieces(total?: number, delta?: number) {
  const count = knownCount(total);
  const change = typeof delta === "number" && Number.isSafeInteger(delta) && (count === undefined || delta <= count) ? delta : undefined;
  const changed = Math.min(3, Math.abs(change ?? 0));
  const stable = Math.min(5 - changed, Math.max(0, (count ?? 0) - Math.max(0, change ?? 0)));
  return { count, change, changed, stable, hidden: Math.max(0, (count ?? 0) - (change && change > 0 ? changed : 0) - stable) };
}
function Piece({ kind, index, state }: { kind: Kind; index: number; state: "stable" | "gain" | "loss" }) {
  return <span className={styles.piece} data-piece={state} style={{ "--order": index } as React.CSSProperties}>
    <Image src={kind === "shops" ? shop : heads[index % heads.length]} width={64} height={56} sizes="64px" alt="" />
    {state !== "stable" && <span className={styles.mark}>{state === "gain" ? <Plus size={15}/> : <Minus size={15}/>}</span>}
  </span>;
}
export function KqNetworkProgress({ kind, total, delta, label, deltaLabel, animate = false }: {
  kind: "shops" | "clients"; total?: number; delta?: number; label: string; deltaLabel?: string; animate?: boolean;
}) {
  const { count, change, changed, stable, hidden } = networkPieces(total, delta);
  const { ref, status } = useKqSceneMotion<HTMLDivElement>();
  return <div ref={ref} className={styles.network} data-commercial-network={kind} data-network-delta={change ?? "unknown"} data-network-total={count ?? "unknown"} data-fresh={animate || undefined} data-motion-state={status}>
    <div className={styles.headline}><b>{label}</b><strong>{count === undefined ? "—" : fmt(count)}</strong></div>
    <div className={styles.street} aria-hidden="true">
      {Array.from({ length: stable }, (_, i) => <Piece key={`stable-${i}`} kind={kind} index={i} state="stable"/>)}
      {hidden > 0 && <span className={styles.remaining}>+{fmt(hidden)}</span>}
      {Array.from({ length: changed }, (_, i) => <Piece key={`change-${i}`} kind={kind} index={stable+i} state={change! > 0 ? "gain" : "loss"}/>)}
      {stable === 0 && changed === 0 && hidden === 0 && <span className={styles.emptySlot}><Image src={kind === "shops" ? shop : heads[0]} width={64} height={56} alt=""/></span>}
    </div>
    {deltaLabel ? <span className={styles.delta} data-sign={change === undefined || change === 0 ? "stable" : change > 0 ? "positive" : "negative"}>{deltaLabel}</span> : null}
  </div>;
}

/** Audience is an estimate of visits and packet orders, not a population or a real sale. */
export function KqAudienceProgress({ visits, orders }: { visits: number; orders: number }) {
  const valid = [visits, orders].every(v => Number.isFinite(v) && v >= 0);
  return <div className={styles.audience} data-commercial-audience>
    <div className={styles.audienceHeader}><b>Clients potentiels</b><small>Estimations / jour</small></div>
    <div className={styles.funnel}>
      <div><span className={styles.visitors} aria-hidden="true">{heads.slice(0,3).map(src => <Image key={src} src={src} width={44} height={44} sizes="44px" alt="" />)}</span><strong>{valid ? fmt(visits) : "—"}</strong><small>visites</small></div>
      <ArrowRight size={20} aria-hidden="true"/>
      <div><Image src="/placard/boutique/packaging-kraft-v2.webp" width={58} height={54} sizes="58px" alt="" /><strong>{valid ? fmt(orders) : "—"}</strong><small>paquets estimés</small></div>
    </div>
  </div>;
}

export function KqContactArt({ shopId, success, children }: { shopId?: string | null; success?: boolean; children?: React.ReactNode }) {
  const front = success === false ? undefined : shopFrontSrc(shopId);
  return <div className={styles.contactArt} data-contact-result={success === undefined ? "contact" : success ? "success" : "miss"}>
    <div className={styles.contactIllustration} aria-hidden="true">
      <Image src={front ?? shop} data-shop-front={front ? shopId : undefined} unoptimized={!!front} width={90} height={60} alt="" sizes="90px" />
      {success !== undefined && <span data-success={success}>{success ? <Check size={18}/> : <X size={18}/>}</span>}
    </div>
    <div className={styles.contactCopy}>{children}</div>
  </div>;
}
