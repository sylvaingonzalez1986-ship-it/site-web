"use client";

import { useEffect, type RefObject } from "react";

/** Keep text entry in the part of the screen still visible above a touch keyboard. */
export function useKqSocialKeyboard(ref: RefObject<HTMLElement | null>, ready: boolean) {
  useEffect(() => {
    const root = ref.current;
    if (!ready || !root) return;
    const touch = window.matchMedia("(pointer: coarse)");
    const viewport = window.visualViewport;
    let field: HTMLTextAreaElement | null = null;
    let initialHeight = 0;
    let frame = 0;
    let fallback = 0;
    let settled = 0;
    let scrollingUntil = 0;
    let usedFallback = false;
    let sawKeyboard = false;
    let blurTimer = 0;

    function clear() {
      cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
      window.clearTimeout(settled);
      window.clearTimeout(blurTimer);
      root?.style.removeProperty("--kq-social-keyboard-space");
      root?.style.removeProperty("--kq-social-editor-height");
      field = null;
    }

    function reveal(allowFallback = false) {
      if (!field || document.activeElement !== field || (viewport?.scale ?? 1) > 1.05) return;
      const height = viewport?.height ?? window.innerHeight;
      const offset = viewport?.offsetTop ?? 0;
      const shrink = Math.max(0, initialHeight - height, window.innerHeight - (height + offset));
      if (shrink < 90 && sawKeyboard) {
        root?.style.removeProperty("--kq-social-keyboard-space");
        root?.style.removeProperty("--kq-social-editor-height");
        return;
      }
      if (shrink >= 90) sawKeyboard = true;
      if (shrink < 90 && !allowFallback) return;
      if (shrink < 90 && usedFallback) return;
      if (shrink < 90) usedFallback = true;
      // Some iPhone in-app browsers report the new visual height late. For that
      // interval put the field high enough to leave room for their input bar, too.
      const inset = shrink >= 90 ? Math.min(92, Math.max(50, height * .21)) : Math.round(height * .53);
      root?.style.setProperty("--kq-social-editor-height", `${Math.max(52, Math.min(136, height - inset - 32))}px`);
      const visibleBottom = Math.max(offset + field.offsetHeight + 12, offset + height - inset);
      root?.style.setProperty("--kq-social-keyboard-space", `${Math.ceil(Math.max(shrink, inset) + 32)}px`);
      const edges = field.getBoundingClientRect();
      let delta = edges.bottom - visibleBottom;
      if (edges.top < offset + 12 && delta < 0) delta = edges.top - (offset + 18);
      if (Math.abs(delta) < 3 || (delta < 0 && edges.top >= offset + 12)) return;
      // The game can sit inside the Quartier's own scrolling activity panel,
      // whereas the private test uses the document itself.
      for (let parent = field.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const { overflowY } = getComputedStyle(parent);
        if (!/^(auto|scroll|overlay)$/.test(overflowY) || parent.scrollHeight <= parent.clientHeight) continue;
        const bounds = parent.getBoundingClientRect();
        const bottom = Math.min(bounds.bottom - 12, visibleBottom);
        const top = Math.max(bounds.top + 12, offset + 12);
        const adjustment = edges.bottom > bottom ? edges.bottom - bottom : edges.top < top ? edges.top - top : 0;
        if (Math.abs(adjustment) >= 3) parent.scrollBy({ top: adjustment, behavior: "instant" });
        return;
      }
      window.scrollBy({ top: delta, behavior: "instant" });
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => reveal());
    }
    function onViewportScroll() {
      // Only correct the keyboard's initial pan; do not fight the player's swipes.
      if (field && performance.now() < scrollingUntil) schedule();
    }
    function onFocus(event: FocusEvent) {
      if (!(event.target instanceof HTMLTextAreaElement) || !touch.matches) return;
      clear();
      field = event.target;
      initialHeight = Math.max(viewport?.height ?? 0, window.innerHeight);
      usedFallback = false;
      sawKeyboard = false;
      scrollingUntil = performance.now() + 750;
      schedule();
      fallback = window.setTimeout(() => reveal(true), 260);
      settled = window.setTimeout(() => reveal(), 520);
    }
    function onBlur(event: FocusEvent) {
      // Tapping Send blurs the field before the click reaches the button.
      // Keep scroll room briefly so it cannot move out from under the finger.
      if (event.target === field) blurTimer = window.setTimeout(clear, 180);
    }

    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onBlur);
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", onViewportScroll);
    return () => {
      clear();
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", onViewportScroll);
    };
  }, [ref, ready]);
}
