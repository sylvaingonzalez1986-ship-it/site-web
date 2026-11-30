"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { AppDialog } from "@/components/ui/AppDialog";
import Link from "@/components/navigation/NavigationLink";
import type { MonthlyDrawOutcome } from "@/lib/monthly-review-draw";
import { formatDrawDate, MONTHLY_DRAW_ACCOUNT_LINK, MONTHLY_DRAW_RULES_LINK } from "./monthly-draw-client";
import styles from "./MonthlyDrawReveal.module.css";

export type RevealPhase = "ready" | "spinning" | "result" | "error";

const motionPreference = "(prefers-reduced-motion: reduce)";
const animationFallbackMs = 3550;

export function MonthlyDrawCoin({ phase, outcome, onRest }: {
  phase: RevealPhase;
  outcome: MonthlyDrawOutcome | null;
  onRest: () => void;
}) {
  const face = phase === "result" ? outcome : null;
  const mark = <span className={styles.mark} />;
  return <div className={styles.stage} data-phase={phase} data-outcome={face ?? undefined} aria-hidden="true">
    <div className={styles.shadow} />
    <div className={styles.flight}>
      <div className={styles.coin} onAnimationEnd={event => {
        if (phase === "spinning" && event.target === event.currentTarget) onRest();
      }}>
        <div className={`${styles.face} ${styles.front}`}>
          {face ? <strong className={face === "won" ? styles.won : styles.lost}>{face === "won" ? "10 g" : "Perdu"}</strong> : mark}
        </div>
        <div className={`${styles.face} ${styles.back}`}>{mark}</div>
        {[1, 2, 3].map(layer => <div key={layer} className={styles.edge} data-layer={layer} />)}
      </div>
    </div>
    {face === "won" ? <div className={styles.sparkles}><i /><i /><i /><i /></div> : null}
  </div>;
}

export default function MonthlyDrawReveal({ drawDate, phase, outcome, onClose, onRest, onReady, onRetry, onVisibleResult, accountHref = MONTHLY_DRAW_ACCOUNT_LINK }: {
  drawDate: string;
  phase: RevealPhase;
  outcome: MonthlyDrawOutcome | null;
  onClose: () => void;
  onRest: () => void;
  onReady: () => void;
  onRetry: () => void;
  onVisibleResult: () => void;
  accountHref?: string;
}) {
  const skipRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const focusResult = useRef(false);

  useEffect(() => {
    if (phase !== "ready") return;
    const begin = () => { if (document.visibilityState === "visible") onReady(); };
    const timer = window.setTimeout(begin, 440);
    document.addEventListener("visibilitychange", begin);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", begin);
    };
  }, [onReady, phase]);

  useEffect(() => {
    if (phase !== "spinning") return;
    const preference = window.matchMedia(motionPreference);
    const finish = () => {
      focusResult.current = document.activeElement === skipRef.current;
      onRest();
    };
    const reduceMotion = () => { if (preference.matches) finish(); };
    reduceMotion();
    preference.addEventListener("change", reduceMotion);
    const timer = window.setTimeout(finish, animationFallbackMs);
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener("change", reduceMotion);
    };
  }, [onRest, phase]);

  useEffect(() => {
    if (phase !== "result") return;
    if (focusResult.current) statusRef.current?.focus({ preventScroll: true });
    const visible = () => { if (document.visibilityState === "visible") onVisibleResult(); };
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [onVisibleResult, phase]);

  const complete = () => {
    focusResult.current = document.activeElement === skipRef.current;
    onRest();
  };

  const message = phase === "result" ? outcome === "won" ? "Tu as gagné 10 g de fleurs CBD !" : "Perdu pour ce tirage. Merci d’avoir participé."
    : phase === "error" ? "Le résultat est momentanément indisponible."
      : "Le tirage est terminé. La pièce révèle ton résultat.";

  return <AppDialog open onClose={onClose} historyManagedByUrl
    title={<h2>Tirage de {formatDrawDate(drawDate, true)}</h2>}
    className={styles.dialog} headerClassName={styles.header} bodyClassName={styles.body}
    dialogProps={{ "data-monthly-draw-reveal": true }}>
    <MonthlyDrawCoin phase={phase} outcome={outcome} onRest={complete} />
    <div className={styles.result}>
      <p className={styles.message} ref={statusRef} role="status" tabIndex={-1}>{message}</p>
      {phase === "spinning" ? <button className={styles.action} ref={skipRef} type="button" onClick={complete}>Voir le résultat <ArrowRight size={17} aria-hidden="true" /></button> : null}
      {phase === "error" ? <button className={styles.action} type="button" onClick={onRetry}>Réessayer</button> : null}
      {phase === "result" ? <Link className={styles.action} href={accountHref} onClick={onClose}>{outcome === "won" ? "Voir mon gain" : "Voir ma participation"} <ArrowRight size={17} aria-hidden="true" /></Link> : null}
      <Link className={styles.rules} href={MONTHLY_DRAW_RULES_LINK} onClick={onClose}>Règlement du tirage</Link>
    </div>
  </AppDialog>;
}
