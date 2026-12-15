"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import styles from "./KqCultureLoading.module.css";

const atlas = "/placard/ui/culture-sprout-poses-v1.webp";

export function KqLoadingSprout({ compact = false }: { compact?: boolean }) {
  const [ready, setReady] = useState(false);
  const [pose, setPose] = useState<number | null>(null);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function syncMotion() {
      window.clearInterval(timer);
      if (document.hidden || reduced.matches) {
        setPose(null);
        return;
      }
      let step = 0;
      setPose(0);
      // Discrete frames avoid relying on CSS animation of a clipped image.
      timer = window.setInterval(() => {
        step = (step + 1) % 6;
        setPose(Math.min(3, step));
      }, 170);
    }
    syncMotion();
    reduced.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    return () => {
      window.clearInterval(timer);
      reduced.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
    };
  }, []);
  const inspectImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) setReady(true);
  }, []);

  return <span className={styles.illustration} data-culture-sprout="" data-sprout-pose={pose ?? undefined} data-compact={compact || undefined} aria-hidden="true">
    {!ready && <svg className={styles.fallback} viewBox="0 0 90 70" fill="none" focusable="false" data-sprout-fallback="">
      <path d="M14 59c13-6 28-8 43-5 8 1 14 3 19 5-9 5-20 7-31 7s-23-2-31-7Z" fill="#c69455" stroke="#674622" strokeWidth="2"/>
      <g className={styles.fallbackGrowth} data-sprout-growth="">
      <path d="M45 58c-1-15-1-29 1-41M44 44l-13-9m14 7 15-12" stroke="#284b31" strokeWidth="3" strokeLinecap="round"/>
      <path d="M44 47 29 44 31 42 21 38 26 37 17 30l13 3-1-3 8 5-1-4c8 5 10 10 8 16Zm2-1c1-8 4-13 9-16l-1 4 9-7-1 4 12-4-7 8 4-1-8 6 3 1-20 5Zm0-11c-8-4-13-12-13-22l6 6 1-4 3 6 3-16 4 15 3-5 2 4 7-7c-3 12-9 20-16 23Z" fill="#7fae58" stroke="#284b31" strokeWidth="1.7" strokeLinejoin="round"/>
      </g>
    </svg>}
    {/* One eager, cropped sprite; no optimizer or hydration is required for the fallback. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={inspectImage} className={styles.atlas} src={atlas} alt="" draggable={false} loading="eager" decoding="async"
      data-sprout-ready={ready || undefined} data-culture-sprout-stem="" onLoad={() => setReady(true)} />
  </span>;
}

export function KqGameLoading({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className} role="status" data-kq-game-loading="">
    <span className={styles.statusLine}><KqLoadingSprout compact /><span>{children}</span></span>
  </div>;
}
