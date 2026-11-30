"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KQ_WAREHOUSE_CARE_ACCOUNT_HEADER, type KqWarehouseCareCommand, type KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import { useKqTutorialApi } from "./KqTutorialApiContext";

const endpoint = "/api/arena/placard/warehouse/care-orders";
export function useWarehouseCareOrders(scope: string) {
  const api = useKqTutorialApi();
  const [state, setState] = useState<KqWarehouseCareSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<KqWarehouseCareCommand | null>(null);
  const active = useRef(true);
  const sequence = useRef(0);
  const writing = useRef(false);
  const owner = useRef<string | null>(null);
  const request = useCallback(async (command?: KqWarehouseCareCommand) => {
    if (writing.current) return null;
    const seq = ++sequence.current;
    if (command) { writing.current = true; setBusy(true); }
    let uncertain = !!command && command.action !== "quote";
    try {
      const headers = new Headers();
      if (command) headers.set("Content-Type", "application/json");
      if (owner.current) headers.set(KQ_WAREHOUSE_CARE_ACCOUNT_HEADER, owner.current);
      const response = await api.request(endpoint, {method:command ? "POST" : "GET", cache:"no-store",
        headers, body:command ? JSON.stringify(command) : undefined, signal:AbortSignal.timeout(15000)});
      const body = await response.json();
      if (!active.current || seq !== sequence.current) return null;
      if (!response.ok) {
        if (response.status >= 400 && response.status < 500 && response.status !== 408) uncertain = false;
        throw new Error(body?.error || "Impossible de vérifier les soins.");
      }
      if (!Array.isArray(body?.needs) || !Array.isArray(body?.missions) || !Array.isArray(body?.programs)
        || !Number.isFinite(Date.parse(body.serverNow)) || command?.action === "quote" && !body.quote?.quoteKey)
        throw new Error("Réponse de soins incomplète. Vérifie la file.");
      owner.current = response.headers.get(KQ_WAREHOUSE_CARE_ACCOUNT_HEADER);
      const snapshot = body as KqWarehouseCareSnapshot;
      setState(snapshot); setError("");
      if (command) setRetry(null);
      return snapshot;
    } catch (cause) {
      if (seq === sequence.current && active.current) {
        setError(cause instanceof Error ? cause.message : "Les soins sont indisponibles.");
        if (command) setRetry(uncertain ? command : null);
      }
      return null;
    } finally {
      if (command && seq === sequence.current) { writing.current = false; if (active.current) setBusy(false); }
    }
  }, [api]);
  useEffect(() => {
    active.current = true; writing.current = false; owner.current = null;
    setRetry(null); setError(""); setBusy(false); setState(null);
    void request();
    return () => { active.current = false; };
  }, [request, scope]);
  useEffect(() => {
    if (!state || busy || retry) return;
    const now = Date.parse(state.serverNow);
    const times = state.missions.flatMap(m => [m.startsAt, m.worksAt, m.endsAt])
      .map(time => time ? Date.parse(time)-now : 0).filter(time => time > 0);
    const refresh = () => { if (document.visibilityState === "visible") void request(); };
    const timer = window.setInterval(refresh, Math.max(1000, Math.min(60000, ...times) + 100));
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [state, busy, retry, request]);
  return {state, busy, error, retry, request};
}
