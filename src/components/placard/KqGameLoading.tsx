"use client";

import { useCallback, useState, type ReactNode } from "react";
import styles from "./KqCultureLoading.module.css";

const animated = "/placard/ui/culture-sprout-grow-v2.png";
const still = "/placard/ui/culture-sprout-still-v2.webp";

export function KqLoadingSprout({ compact = false }: { compact?: boolean }) {
  const [ready, setReady] = useState(false);
  const inspectImage = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth > 0) setReady(true);
  }, []);

  return <span className={styles.illustration} data-culture-sprout="" data-compact={compact || undefined} data-sprout-ready={ready || undefined} aria-hidden="true">
    <svg className={styles.fallback} viewBox="0 0 90 70" fill="none" focusable="false" data-sprout-fallback="">
      <path d="M14 59c13-6 28-8 43-5 8 1 14 3 19 5-9 5-20 7-31 7s-23-2-31-7Z" fill="#c69455" stroke="#674622" strokeWidth="2"/>
      <g className={styles.fallbackGrowth} data-sprout-growth="">
      <path d="M45 58c-1-15-1-29 1-41M44 44l-13-9m14 7 15-12" stroke="#284b31" strokeWidth="3" strokeLinecap="round"/>
      <path d="M44 47 29 44 31 42 21 38 26 37 17 30l13 3-1-3 8 5-1-4c8 5 10 10 8 16Zm2-1c1-8 4-13 9-16l-1 4 9-7-1 4 12-4-7 8 4-1-8 6 3 1-20 5Zm0-11c-8-4-13-12-13-22l6 6 1-4 3 6 3-16 4 15 3-5 2 4 7-7c-3 12-9 20-16 23Z" fill="#7fae58" stroke="#284b31" strokeWidth="1.7" strokeLinejoin="round"/>
      </g>
    </svg>
    {/* The browser plays the frames; no CSS atlas, timer or render loop is involved. */}
    <picture className={styles.media}>
      <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
      <img ref={inspectImage} className={styles.image} src={animated} alt="" draggable={false}
        width={108} height={84} loading="eager" decoding="async" data-sprout-image=""
        onLoad={() => setReady(true)} onError={() => setReady(false)} />
    </picture>
  </span>;
}

/** Visual content for containers which already announce a status. */
export function KqLoadingContent({ children }: { children: ReactNode }) {
  return <span className={styles.statusLine} data-kq-loading-content="">
    <KqLoadingSprout compact /><span>{children}</span>
  </span>;
}

export function KqGameLoading({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className} role="status" data-kq-game-loading="">
    <KqLoadingContent>{children}</KqLoadingContent>
  </div>;
}
