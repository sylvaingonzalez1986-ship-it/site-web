"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCookieConsent } from "@/components/cookies/CookieConsentProvider";
import { useCart } from "@/context/CartContext";
import type { MonthlyDrawOutcome, MonthlyReviewDraw } from "@/lib/monthly-review-draw";
import { readPendingVivaPayment } from "@/lib/pending-viva-payment";
import { fetchMonthlyDraw, MONTHLY_DRAW_CHANGED, MONTHLY_DRAW_OPEN, MonthlyDrawRequestError, updateMonthlyDraw } from "./monthly-draw-client";
import type { RevealPhase } from "./MonthlyDrawReveal";

const MonthlyDrawReveal = dynamic(() => import("./MonthlyDrawReveal"), { ssr: false });
const quietRoutes = /^\/(?:admin|age-gate|compte|panier|paiement|payment|checkout|success|failure|dev)(?:\/|$)/;
const retryInterval = 60_000;
const rolloverInterval = 5 * retryInterval;
const parisMonth = new Intl.DateTimeFormat("fr-FR", { year: "numeric", month: "numeric", timeZone: "Europe/Paris" });

type Attempt = { drawDate: string; attemptId: string };
type Dialog = Pick<MonthlyReviewDraw, "nextDrawDate" | "eligible"> & {
  drawDate: string;
  phase: RevealPhase;
  outcome: MonthlyDrawOutcome;
};

function safeToOpen() {
  if (document.visibilityState !== "visible" || /(?:^|#)checkout(?:$|[?&])/i.test(window.location.hash)) return false;
  if (document.activeElement?.closest("form, input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']")) return false;
  try { if (readPendingVivaPayment(window.sessionStorage)) return false; } catch { /* Storage is optional. */ }
  return !Array.from(document.querySelectorAll("dialog[open], [role='dialog'], [role='alertdialog']"))
    .some(element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden");
}

function notifyDrawChanged() {
  window.dispatchEvent(new Event(MONTHLY_DRAW_CHANGED));
}

export function MonthlyDrawVisit() {
  const { user, sessionLoading } = useCart();
  const pathname = usePathname();
  const { showBanner } = useCookieConsent();
  if (!user || sessionLoading || showBanner || quietRoutes.test(pathname)) return null;
  return <MonthlyDrawVisitController key={user.id} pathname={pathname} accountId={user.id} firstName={user.firstName} />;
}

function MonthlyDrawVisitController({ pathname, accountId, firstName }: { pathname: string; accountId: string; firstName: string }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const attemptRef = useRef<Attempt | null>(null);
  const settledMonth = useRef<string | null>(null);
  const visibleResult = useRef<string | null>(null);
  const scanInFlight = useRef(false);

  useEffect(() => {
    if (dialog) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    let requestedDate: string | null = null;

    const schedule = (delay: number) => {
      if (signal.aborted) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void scan(), delay);
    };

    const scan = async () => {
      if (signal.aborted || document.visibilityState !== "visible") return;
      const month = parisMonth.format(new Date());
      if (settledMonth.current === month) { schedule(rolloverInterval); return; }
      if (scanInFlight.current || !safeToOpen()) {
        schedule(1500);
        return;
      }
      scanInFlight.current = true;
      try {
        const { current, nextDrawDate, eligible } = await fetchMonthlyDraw(signal, accountId);
        if (signal.aborted) return;
        const manual = requestedDate !== null && requestedDate === current?.drawDate;
        const finish = () => {
          settledMonth.current = month;
          requestedDate = null;
          schedule(rolloverInterval);
        };
        // "eligible" describes the NEXT draw. Only the closed month's receipt grants access.
        if (!current || current.state === "not-participant" || current.state === "revealed" || current.state === "presented") {
          if (manual) notifyDrawChanged();
          finish();
          return;
        }
        if (current.state === "pending") { schedule(retryInterval); return; }
        const { drawDate } = current;
        if (current.state === "launched") {
          // A deferred or interrupted reveal can only be opened deliberately in the account.
          if (manual && current.outcome && safeToOpen()) {
            setDialog({ drawDate, nextDrawDate, eligible, phase: "ready", outcome: current.outcome });
          }
          notifyDrawChanged();
          finish();
          return;
        }
        if (current.state === "reserved" && attemptRef.current?.drawDate !== drawDate) {
          schedule(Math.min(31000, Math.max(1000, Date.parse(current.reservationExpiresAt ?? "") - Date.now() + 600)));
          return;
        }
        if (current.state !== "unrevealed" && current.state !== "reserved") { finish(); return; }
        if (!safeToOpen()) { schedule(1500); return; }
        const attempt = attemptRef.current?.drawDate === drawDate
          ? attemptRef.current
          : { drawDate, attemptId: crypto.randomUUID() };
        attemptRef.current = attempt;
        const reserved = await updateMonthlyDraw({ ...attempt, action: "reserve" }, signal, accountId);
        if (signal.aborted) return;
        if (reserved.state !== "reserved") { notifyDrawChanged(); finish(); return; }
        if (!safeToOpen()) { schedule(1500); return; }

        // Consume the server's one-time launch before mounting, never after the tap.
        // Another device, a refresh or an early dismissal cannot replay the invitation.
        const receipt = await updateMonthlyDraw({ ...attempt, action: "launch" }, signal, accountId);
        if (signal.aborted) return;
        if (receipt.firstLaunch === true && receipt.state === "launched" && receipt.drawDate === drawDate
          && receipt.outcome && safeToOpen()) {
          setDialog({ drawDate, nextDrawDate, eligible, phase: "ready", outcome: receipt.outcome });
        }
        notifyDrawChanged();
        finish();
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof MonthlyDrawRequestError && error.status === 409) attemptRef.current = null;
        // A lost response may have consumed the launch. Always re-read the receipt first.
        if (attemptRef.current || requestedDate) notifyDrawChanged();
        requestedDate = null;
        schedule(error instanceof MonthlyDrawRequestError && error.status === 409 ? 1500 : retryInterval);
      } finally {
        scanInFlight.current = false;
      }
    };

    const refresh = () => schedule(800);
    const openFromAccount = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string") return;
      requestedDate = event.detail;
      settledMonth.current = null;
      schedule(100);
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener(MONTHLY_DRAW_OPEN, openFromAccount);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener(MONTHLY_DRAW_OPEN, openFromAccount);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [dialog, pathname, accountId]);

  const dismiss = useCallback(() => {
    if (!dialog) return;
    setDialog(null);
    if (dialog.phase === "result") {
      void updateMonthlyDraw({ drawDate: dialog.drawDate, action: "consult" }, undefined, accountId)
        .then(notifyDrawChanged, notifyDrawChanged);
    } else {
      notifyDrawChanged();
    }
  }, [dialog, accountId]);

  const onRest = useCallback(() => {
    setDialog(current => current ? { ...current, phase: "result" } : current);
  }, []);
  const drawDate = dialog?.drawDate;
  const onVisibleResult = useCallback(() => {
    if (!drawDate || visibleResult.current === drawDate) return;
    visibleResult.current = drawDate;
    void updateMonthlyDraw({ drawDate, action: "present" }, undefined, accountId)
      .then(notifyDrawChanged, () => { visibleResult.current = null; });
  }, [drawDate, accountId]);

  if (!dialog) return null;
  return <MonthlyDrawReveal
    {...dialog} firstName={firstName} onClose={dismiss} onRest={onRest}
    onReady={() => setDialog(current => current?.phase === "ready" ? { ...current, phase: "spinning" } : current)}
    onVisibleResult={onVisibleResult} />;
}
