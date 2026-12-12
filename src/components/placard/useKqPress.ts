"use client";
import { useEffect, type RefObject } from "react";

/** Feedback only; native click is still the unique action path. */
export function useKqPress(surface: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    let active: { button: HTMLElement; id: number; x: number; y: number } | undefined;
    function clear() {
      active?.button.removeAttribute("data-kq-press");
      active = undefined;
    }
    function release(event: PointerEvent) {
      if (event.pointerId === active?.id) clear();
    }
    function move(event: PointerEvent) {
      if (active && event.pointerId === active.id && Math.hypot(event.clientX - active.x, event.clientY - active.y) > 10) clear();
    }
    function down(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
      clear();
      const button = event.target.closest<HTMLElement>("button,summary,a[href]");
      if (!button || button.matches(":disabled,[aria-disabled=true]")) return;
      active = { button, id: event.pointerId, x: event.clientX, y: event.clientY };
      button.setAttribute("data-kq-press", "");
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, capture: true, passive: true };
    node.addEventListener("pointerdown", down, options);
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);
    window.addEventListener("blur", clear, options);
    window.addEventListener("scroll", clear, options);
    return () => { controller.abort(); clear(); };
  }, [surface]);
}
