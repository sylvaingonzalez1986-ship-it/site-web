"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCookieConsent } from "@/components/cookies/CookieConsentProvider";
import { useCart } from "@/context/CartContext";
import type { MonthlyDrawOutcome } from "@/lib/monthly-review-draw";
import { readPendingVivaPayment } from "@/lib/pending-viva-payment";
import { fetchMonthlyDraw, MONTHLY_DRAW_CHANGED, MONTHLY_DRAW_OPEN, MonthlyDrawRequestError, updateMonthlyDraw } from "./monthly-draw-client";
import type { RevealPhase } from "./MonthlyDrawReveal";

const MonthlyDrawReveal = dynamic(() => import("./MonthlyDrawReveal"), { ssr: false });
const quietRoutes = /^\/(?:admin|age-gate|compte|panier|paiement|payment|checkout|success|failure|dev)(?:\/|$)/;
const retryInterval = 60_000;
const rolloverInterval = 5 * retryInterval;
const parisMonth = new Intl.DateTimeFormat("fr-FR", { year: "numeric", month: "numeric", timeZone: "Europe/Paris" });

type Attempt = { drawDate: string; attemptId: string };
type Dialog = Attempt & { phase: RevealPhase; outcome: MonthlyDrawOutcome | null; reservationExpiresAt: string | null };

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
  if (!user || sessionLoading) return null;
  return <MonthlyDrawVisitController key={user.id} pathname={pathname} />;
}

function MonthlyDrawVisitController({ pathname }: { pathname: string }) {
  const { showBanner } = useCookieConsent();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const attemptRef = useRef<Attempt | null>(null);
  const ignoredDate = useRef<string | null>(null);
  const settledMonth = useRef<string | null>(null);
  const visibleResult = useRef<string | null>(null);
  const scanInFlight = useRef(false);
  const launchRequest = useRef<AbortController | null>(null);
  const blocked = showBanner || quietRoutes.test(pathname);

  useEffect(() => {
    if (blocked || dialog) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;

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
        const { current } = await fetchMonthlyDraw(signal);
        if (signal.aborted) return;
        if (!current || ignoredDate.current === current.drawDate) {
          settledMonth.current = month;
          schedule(rolloverInterval);
          return;
        }
        if (current.state === "reserved" && attemptRef.current?.drawDate !== current.drawDate) {
          schedule(Math.max(1000, Date.parse(current.reservationExpiresAt ?? "") - Date.now() + 600 || retryInterval));
          return;
        }
        if (current.state !== "unrevealed" && current.state !== "reserved") {
          if (current.state !== "pending") settledMonth.current = month;
          schedule(current.state === "pending" ? retryInterval : rolloverInterval);
          return;
        }
        if (!safeToOpen()) { schedule(1500); return; }
        const attempt = attemptRef.current?.drawDate === current.drawDate
          ? attemptRef.current
          : { drawDate: current.drawDate, attemptId: crypto.randomUUID() };
        attemptRef.current = attempt;
        const reserved = await updateMonthlyDraw({ ...attempt, action: "reserve" }, signal);
        if (signal.aborted) return;
        if (reserved.state === "reserved" && safeToOpen()) {
          setDialog({ ...attempt, phase: "ready", outcome: null, reservationExpiresAt: reserved.reservationExpiresAt });
        } else {
          schedule(reserved.state === "reserved" ? 1500 : rolloverInterval);
        }
      } catch (error) {
        if (error instanceof MonthlyDrawRequestError && error.status === 409) attemptRef.current = null;
        schedule(error instanceof MonthlyDrawRequestError && error.status === 409 ? 1500 : retryInterval);
      } finally {
        scanInFlight.current = false;
      }
    };

    const refresh = () => schedule(800);
    const openFromAccount = () => { ignoredDate.current = null; settledMonth.current = null; schedule(100); };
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
  }, [blocked, dialog, pathname]);

  const launch = useCallback(async (dialog: Dialog) => {
    if (launchRequest.current) return;
    const { drawDate, attemptId } = dialog;
    const attempt = { drawDate, attemptId };
    const controller = new AbortController();
    const { signal } = controller;
    launchRequest.current = controller;
    try {
      if (dialog.phase === "error" || Date.parse(dialog.reservationExpiresAt ?? "") <= Date.now() + 500) {
        await updateMonthlyDraw({ ...attempt, action: "reserve" }, signal);
      }
      const { outcome, firstLaunch } = await updateMonthlyDraw({ ...attempt, action: "launch" }, signal);
      if (!outcome) throw new Error("Résultat indisponible");
      if (!signal.aborted) {
        setDialog(current => current?.attemptId === attempt.attemptId
          ? { ...current, phase: firstLaunch ? "spinning" : "result", outcome } : current);
        notifyDrawChanged();
      }
    } catch (error) {
      if (!signal.aborted && error instanceof MonthlyDrawRequestError && [401, 404, 409].includes(error.status)) {
        attemptRef.current = null;
        setDialog(null);
        notifyDrawChanged();
      } else if (!signal.aborted) {
        setDialog(current => current?.attemptId === attempt.attemptId ? { ...current, phase: "error" } : current);
      }
    } finally {
      if (launchRequest.current === controller) launchRequest.current = null;
    }
  }, []);

  const begin = useCallback(() => { if (dialog) void launch(dialog); }, [dialog, launch]);

  const dismiss = useCallback((consult: boolean) => {
    if (!dialog) return;
    ignoredDate.current = dialog.drawDate;
    settledMonth.current = parisMonth.format(new Date(`${dialog.drawDate}T12:00:00Z`));
    launchRequest.current?.abort();
    launchRequest.current = null;
    setDialog(null);
    if (consult && dialog.phase === "result") {
      void updateMonthlyDraw({ drawDate: dialog.drawDate, action: "consult" }).then(notifyDrawChanged, notifyDrawChanged);
    } else {
      notifyDrawChanged();
    }
  }, [dialog]);

  const close = useCallback(() => dismiss(true), [dismiss]);

  useEffect(() => {
    if (blocked && dialog) dismiss(false);
  }, [blocked, dismiss, dialog]);

  useEffect(() => () => launchRequest.current?.abort(), []);

  const onRest = useCallback(() => {
    setDialog(current => current?.phase === "spinning" ? { ...current, phase: "result" } : current);
  }, []);

  const drawDate = dialog?.drawDate;
  const onVisibleResult = useCallback(() => {
    if (!drawDate || visibleResult.current === drawDate) return;
    visibleResult.current = drawDate;
    void updateMonthlyDraw({ drawDate, action: "present" }).then(notifyDrawChanged, () => { visibleResult.current = null; });
  }, [drawDate]);

  if (!dialog || blocked) return null;
  return <MonthlyDrawReveal
    drawDate={dialog.drawDate} phase={dialog.phase} outcome={dialog.outcome} onClose={close} onRest={onRest}
    onReady={begin} onRetry={begin} onVisibleResult={onVisibleResult} />;
}
