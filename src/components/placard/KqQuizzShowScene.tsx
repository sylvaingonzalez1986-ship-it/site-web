"use client";

import { useEffect, useRef } from "react";
import type { KqTournamentPlayer } from "@/lib/kanab-quest-school-tournament";
import type { QuizzShowMode } from "./world/quizzshow-set";
import type { createQuizzShowRenderer, QuizzShowDestination } from "./world/quizzshow-renderer";
import { KqEstranStudio } from "./KqEstran";
import styles from "./KqQuizzShowScene.module.css";

const emptySeats: readonly (KqTournamentPlayer | null)[] = [];
const descriptions: Record<QuizzShowMode, string> = {
  hall: "La salle de QuizzShow en vue isométrique, avec quatre pupitres à buzzer, une grande bibliothèque et le tableau du classement.",
  tournament: "Le plateau du tournoi et ses quatre pupitres numérotés. Les participants sont indiqués dans la liste des places.",
  library: "La bibliothèque en vue isométrique, avec son globe et son livre de botanique ouvert.",
  ranking: "Le tableau du classement dans la salle de QuizzShow.",
};

type Props = {
  mode: QuizzShowMode;
  seats?: readonly (KqTournamentPlayer | null)[];
  motion?: boolean;
  featuredSeat?: number;
  focus?: QuizzShowDestination | null;
  onChoose?: (destination: QuizzShowDestination) => void;
};

export function KqQuizzShowScene({ mode, seats = emptySeats, motion = true, featuredSeat, focus = null, onChoose }: Props) {
  const interactiveLibrary = mode === "library" && Boolean(onChoose);
  const canvas = useRef<HTMLCanvasElement>(null);
  const runtime = useRef<ReturnType<typeof createQuizzShowRenderer> | null>(null);
  const latest = useRef({ seats, motion, onChoose, focus, featuredSeat });
  useEffect(() => {
    latest.current = { seats, motion, onChoose, focus, featuredSeat };
    runtime.current?.update(seats, motion, featuredSeat);
    runtime.current?.focus(focus);
  }, [seats, motion, onChoose, focus, featuredSeat]);

  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    let mounted = true;
    const unavailable = () => { node.dataset.live = "false"; };
    async function open(target: HTMLCanvasElement) {
      try {
        // Keep the poster and the HTML controls usable on devices without WebGL 2.
        if (!target.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" })) {
          unavailable();
          return;
        }
        const { createQuizzShowRenderer } = await import("./world/quizzshow-renderer");
        if (!mounted) return;
        runtime.current = createQuizzShowRenderer(target, mode, {
          choose: destination => latest.current.onChoose?.(destination),
          ready: () => { target.dataset.live = "true"; },
          unavailable,
          interactiveLibrary,
        });
        runtime.current.update(latest.current.seats, latest.current.motion, latest.current.featuredSeat);
        runtime.current.focus(latest.current.focus);
      } catch {
        unavailable();
      }
    }
    const visibility = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      visibility.disconnect();
      if (mounted) void open(node);
    });
    visibility.observe(node);
    return () => {
      mounted = false;
      visibility.disconnect();
      runtime.current?.dispose();
      runtime.current = null;
      unavailable();
    };
  }, [mode, interactiveLibrary]);

  return <div className={styles.frame} data-quizzshow-scene={mode} data-featured-seat={featuredSeat} role="img" aria-label={interactiveLibrary ? "La bibliothèque historique en vue isométrique, avec son globe et son livre ouvert." : descriptions[mode]}>
    <div className={styles.poster}>
      <KqEstranStudio mode={mode} occupied={mode === "tournament" ? seats.map(Boolean) : []} />
    </div>
    <canvas ref={canvas} aria-hidden="true" />
  </div>;
}
