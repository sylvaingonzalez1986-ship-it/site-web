"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { AppDialog } from "@/components/ui/AppDialog";
import Link from "@/components/navigation/NavigationLink";
import type { MonthlyDrawOutcome } from "@/lib/monthly-review-draw";
import { formatDrawDate, MONTHLY_DRAW_ACCOUNT_LINK } from "./monthly-draw-client";
import styles from "./MonthlyDrawReveal.module.css";

export type RevealPhase = "ready" | "spinning" | "result";

const reducedMotion = "(prefers-reduced-motion: reduce)";
const edges = Array.from({ length: 19 }, (_, i) => i - 9);
const confetti = Array.from({ length: 48 }, (_, i) => i);

type Gesture = { id: number; left: number; top: number; start: number };
type Throw = { x: number; y: number; power: number; direction: number };

function flight(node: HTMLElement, coin: HTMLElement, gesture: Throw, finish: () => void) {
  const { x, y, power, direction } = gesture;
  const width = node.parentElement!.parentElement!.clientWidth;
  const duration = 1620 + 240 * power;
  const start = performance.now();
  let frame: number;
  const move = (now: number) => {
    const t = Math.max(0, Math.min(1, (now - start) / duration));
    const height = t < .69 ? Math.sin(Math.PI * t / .69)
      : t < .9 ? .18 * Math.sin(Math.PI * (t - .69) / .21) : .044 * Math.sin(Math.PI * (t - .9) / .1);
    const tail = 1 - Math.min(1, t / .68);
    const sway = Math.sin(t * Math.PI * 2) * direction * (1 - t);
    const dx = x * tail + width * .055 * sway;
    const dy = y * tail - width * (.18 + .09 * power) * height;
    const angle = 8 * (1 - t) + 360 * (power > .68 ? 4 : 3) * (1 - Math.pow(1 - t, 1.56));
    node.style.transform = `translate3d(${dx}px,${dy}px,0) scale(${1 - .16 * height})`;
    coin.style.transform = `rotateX(${angle}deg) rotateY(${-12 * (1 - t) + 24 * sway}deg) rotateZ(${-6 * tail + 15 * sway}deg)`;
    if (t < 1) frame = requestAnimationFrame(move);
    else finish();
  };
  frame = requestAnimationFrame(move);
  return () => cancelAnimationFrame(frame);
}

function MonthlyDrawCoin({ phase, face, onReady, onRest }: {
  phase: RevealPhase;
  face: MonthlyDrawOutcome | null;
  onReady: () => void;
  onRest: () => void;
}) {
  const coin = useRef<HTMLSpanElement>(null);
  const fly = useRef<HTMLSpanElement>(null);
  const contact = useRef<Gesture | null>(null);
  const gesture = useRef<Throw>({ x: 0, y: 0, power: .6, direction: 1 });

  useEffect(() => {
    const body = fly.current;
    const disk = coin.current;
    if (phase !== "spinning" || !body || !disk) return;
    const preference = window.matchMedia(reducedMotion);
    if (preference.matches) { onRest(); return; }
    const finish = () => { if (preference.matches) onRest(); };
    preference.addEventListener("change", finish);
    const stop = flight(body, disk, gesture.current, onRest);
    const fallback = window.setTimeout(onRest, 2300);
    return () => {
      stop();
      preference.removeEventListener("change", finish);
      window.clearTimeout(fallback);
      body.style.transform = disk.style.transform = "";
    };
  }, [phase, onRest]);

  const cancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (contact.current?.id !== event.pointerId) return;
    contact.current = null;
    delete event.currentTarget.dataset.dragging;
    if (fly.current) fly.current.style.transform = "";
    if (coin.current) coin.current.style.transform = "";
    gesture.current = { x: 0, y: 0, power: .6, direction: 1 };
  };
  const begin = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0 || phase !== "ready") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    contact.current = { id: event.pointerId, left: event.clientX, top: event.clientY, start: performance.now() };
    event.currentTarget.dataset.dragging = "true";
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const origin = contact.current;
    if (!origin || origin.id !== event.pointerId || !fly.current || !coin.current || window.matchMedia(reducedMotion).matches) return;
    const x = Math.max(-21, Math.min(21, (event.clientX - origin.left) * .32));
    const y = Math.max(-36, Math.min(15, (event.clientY - origin.top) * .36));
    gesture.current.x = x;
    gesture.current.y = y;
    fly.current.style.transform = `translate(${x}px,${y}px)`;
    coin.current.style.transform = `rotateX(${8 + y * .55}deg) rotateY(${-12 + x}deg) rotateZ(-6deg)`;
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    const origin = contact.current;
    if (!origin || origin.id !== event.pointerId) return;
    const dy = origin.top - event.clientY;
    const dx = event.clientX - origin.left;
    if (dy < 18 && Math.hypot(dx, dy) >= 17) { cancel(event); return; }
    contact.current = null;
    delete event.currentTarget.dataset.dragging;
    gesture.current.power = dy >= 18 ? Math.min(1, .4 + dy / Math.max(110, performance.now() - origin.start)) : .52;
    gesture.current.direction = dx < 0 ? -1 : 1;
    onReady();
  };
  return <button aria-label="Lancer la pièce pour révéler le résultat" type="button" className={styles.touch}
    disabled={phase !== "ready"} onPointerDown={begin} onPointerMove={move} onPointerUp={release}
    onLostPointerCapture={cancel} onPointerCancel={cancel} onClick={event => { if (event.detail === 0) onReady(); }}>
    <span ref={fly} className={styles.fly} aria-hidden="true">
      <span ref={coin} className={styles.coin}>
        {edges.map(i => <span key={i} className={styles.rim} style={{
          transform: `translateZ(${i * .165}cqw)`, borderColor: i % 8 === 0 ? "#063723" : "#c17515",
        }} />)}
        {["front","back"].map(side => <span key={side} className={styles.side} data-side={side}>
          <span className={styles.inset}>
            {face === "won" && side === "front" ? <span className={styles.gain}><small>Bon pour</small>10 g<b>★</b></span>
              : <span className={styles.seal} />}
          </span>
        </span>)}
      </span>
    </span>
  </button>;
}

function firstOfMonth(date: string) {
  return formatDrawDate(date).replace(/^1 /, "1er ");
}

export default function MonthlyDrawReveal({ drawDate, phase, outcome, onClose, onRest, onReady, onVisibleResult,
  accountHref = MONTHLY_DRAW_ACCOUNT_LINK, firstName, nextDrawDate, eligible, demo = false }: {
  drawDate: string;
  phase: RevealPhase;
  outcome: MonthlyDrawOutcome;
  onClose: () => void;
  onRest: () => void;
  onReady: () => void;
  onVisibleResult: () => void;
  accountHref?: string;
  firstName?: string;
  nextDrawDate: string;
  eligible: boolean | null;
  demo?: boolean;
}) {
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase !== "result") return;
    status.current?.focus({ preventScroll: true });
    const present = () => { if (document.visibilityState === "visible") onVisibleResult(); };
    present();
    document.addEventListener("visibilitychange", present);
    return () => document.removeEventListener("visibilitychange", present);
  }, [onVisibleResult, phase]);

  const ready = phase === "ready";
  const result = phase === "result";
  const face = result ? outcome : null;
  const won = face === "won";
  const name = firstName?.trim();
  const greeting = name && name.length <= 11 ? ", " + name : "";
  const next = firstOfMonth(nextDrawDate);
  const nextHint = eligible === null ? `Prochain tirage le ${next}.` : eligible
    ? `Tu remplis déjà les conditions pour le tirage du ${next}.`
    : `Pour le ${next}, tu n’as pas de commande admissible à ce jour.`;
  return <AppDialog open onClose={onClose} historyManagedByUrl label={`Tirage du Club du ${firstOfMonth(drawDate)}`}
    className={styles.dialog} headerClassName={styles.header} bodyClassName={styles.body}
    dialogProps={{ "data-monthly-draw-reveal": true }}>
    <div className={styles.pop} data-phase={phase} data-outcome={face ?? undefined}>
      <div className={styles.scene}>
        <div className={styles.titles}>
          <p className={styles.date}><time dateTime={drawDate}>{firstOfMonth(drawDate)}</time>{demo ? " · Simulation" : null}</p>
          <h2 data-long-name={greeting.length > 10 || undefined}>{result ? (won ? "Bravo" : "Merci") + greeting + " !" : "Le tirage du Club"}</h2>
          <p className={styles.prize}>{result ? won ? "Le bon est à toi !" : "À bientôt au Club" : "Un bon de 10 g de fleurs CBD"}</p>
        </div>
        <div className={styles.stars} aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
        {ready ? <svg className={styles.gesture} aria-hidden="true" viewBox="0 0 48 62" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M29 56 Q41 32 12 9 M9 26 L10 7 L30 8" stroke="#07533e" strokeWidth="4.3" />
          <path d="M37 18 Q43 25 43 33" stroke="#e49a17" strokeWidth="3.6" />
        </svg> : null}
        <MonthlyDrawCoin phase={phase} face={face} onReady={onReady} onRest={onRest} />
        {won ? <div className={styles.burst} aria-hidden="true">{confetti.map(i =>
          <i key={i} style={{ left: (i * 37 % 98) + "%", animationDelay: (i * 67 % 500) + "ms" }} />)}</div> : null}
      </div>
      <div className={styles.paper}>
        <div className={styles.feedback} role="status" tabIndex={-1} ref={status}>
          <strong>{result ? won ? "Tu as gagné 10 g de fleurs CBD !" : "Pas de gain cette fois"
            : ready ? "Glisse la pièce vers le haut" : "Ton résultat arrive…"}</strong>
          <p>{result ? won ? "Utilise ton bon dans le panier avec une commande payée." : nextHint
            : ready ? "Le tirage est fait. À toi de découvrir le résultat." : "Tu pourras le retrouver dans ton Club."}</p>
        </div>
        {result ? <Link className={styles.action} href={accountHref} onClick={onClose}
          onNavigate={event => {
            const target = new URL(accountHref, window.location.href);
            if (target.pathname !== window.location.pathname || !target.hash) return;
            // ProfilePanel listens for native fragment navigation to switch to the loyalty tab.
            event.preventDefault();
            if (window.location.hash === target.hash) {
              document.getElementById(target.hash.slice(1))?.scrollIntoView({ block: "start" });
            } else {
              window.location.hash = target.hash;
            }
          }}>{won ? "Voir mon bon" : "Voir ma participation"}</Link>
          : <button className={styles.action} type="button" onClick={ready ? onReady : onRest}>{ready ? "Lancer la pièce" : "Voir le résultat"}</button>}
        <div className={styles.links}>
          {ready ? <button type="button" onClick={onRest}>Voir sans animation</button> : null}
          <button type="button" onClick={onClose}>{ready ? "Plus tard" : "Fermer"}</button>
        </div>
      </div>
    </div>
  </AppDialog>;
}
