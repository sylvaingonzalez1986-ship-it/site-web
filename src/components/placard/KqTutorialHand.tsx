"use client";

import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { COACH_HAND_SIZE, placeCoachHand } from "@/lib/kq-tutorial-coaching";
import styles from "./KqFarmGuide.module.css";

const popoverRoots = "dialog[open], [role=dialog][aria-modal=true]";
const occupied = '[data-warehouse-plan-payable-cents], [data-warehouse-plan-shortfall-cents], [data-culture-launch-scope], [data-sowing-budget], [role=alert], [data-sylvain-guide], header, h1, h2, h3, button, a[href], summary, input, select, textarea';

function hitIsTarget(node: HTMLElement, rect: DOMRect) {
  // A geometry is not enough: a scrollbar, fixed header or another modal can cover it.
  return [[.5, .5], [.2, .5], [.8, .5]].some(([x, y]) => {
    const hit = document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y);
    return hit !== null && (hit === node || node.contains(hit));
  });
}

export function KqTutorialHand({ target }: { target: HTMLElement }) {
  const hand = useRef<HTMLDivElement>(null);
  const host = target.closest<HTMLElement>(popoverRoots) ?? document.body;
  useLayoutEffect(() => {
    const pointer = hand.current;
    if (!pointer) return;
    let frame = 0;
    function move() {
      if (!pointer) return;
      const rect = target.getBoundingClientRect();
      const visual = window.visualViewport;
      const viewport = { left: (visual?.offsetLeft ?? 0) + 4, top: (visual?.offsetTop ?? 0) + 4,
        right: (visual?.offsetLeft ?? 0) + (visual?.width ?? window.innerWidth) - 4,
        bottom: (visual?.offsetTop ?? 0) + (visual?.height ?? window.innerHeight) - 4 };
      if (!target.isConnected || rect.width <= 0 || rect.height <= 0 || !hitIsTarget(target, rect)
        || target.matches(":disabled, [aria-disabled=true]") || target.closest("[hidden],[inert]")) {
        pointer.hidden = true;
        return;
      }
      const reserved = [...host.querySelectorAll<HTMLElement>(occupied)]
        .filter(node => node !== target && !node.contains(target) && !target.contains(node) && node.getClientRects().length > 0)
        .map(node => node.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0 && box.left < rect.right + 38 && box.right > rect.left - 38
          && box.top < rect.bottom + 38 && box.bottom > rect.top - 38);
      const point = placeCoachHand(rect, viewport, reserved);
      pointer.hidden = !point;
      if (point) {
        pointer.style.left = `${point.left}px`;
        pointer.style.top = `${point.top}px`;
        pointer.style.setProperty("--coach-turn", `${point.turn}deg`);
      }
    }
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; move(); });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    observer.observe(host);
    const geometryObserver = new MutationObserver(schedule);
    geometryObserver.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden","open","aria-hidden","disabled","aria-disabled"] });
    const scene = target.closest("[data-warehouse-map], [data-village-world]") || target === document.activeElement;
    // IntersectionObserver's initial delivery and subsequent changes catch scroll clipping.
    const intersection = new IntersectionObserver(schedule, { threshold: [0, .3, .7, 1] });
    intersection.observe(target);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    if (scene) window.addEventListener("pointermove", schedule, { passive: true });
    move();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometryObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      if (scene) window.removeEventListener("pointermove", schedule);
    };
  }, [target, host]);

  return createPortal(<div ref={hand} data-kq-tutorial-hand className={styles.coachHand} aria-hidden="true" hidden>
    <svg viewBox="0 0 32 32" width={COACH_HAND_SIZE} height={COACH_HAND_SIZE} fill="none">
      <path d="M12 27 7 19c-2-3 1-5 3-3l3 3V5c0-4 5-4 5 0v9c2-2 4-1 4 1 2-1 4 0 4 2 3-1 4 1 4 3l-2 7c-.5 2-2 3-4 3h-8c-2 0-3-1-4-3Z" fill="#fff1cd" stroke="#1b342c" strokeWidth="1.7" strokeLinejoin="round"/>
      <path d="M13 26h15M18 15v4m4-3v4m4-2v3" stroke="#956643" strokeWidth="1.1" strokeLinecap="round"/>
    </svg>
  </div>, host);
}
