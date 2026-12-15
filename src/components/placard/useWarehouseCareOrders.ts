"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KQ_WAREHOUSE_CARE_ACCOUNT_HEADER, type KqWarehouseCareCommand, type KqWarehouseCareSnapshot } from "@/lib/kanab-quest-warehouse-care";
import { getKqCareRefreshInterval } from "@/lib/kq-warehouse-care-refresh";
import { useKqTutorialApi } from "./KqTutorialApiContext";

const endpoint = "/api/arena/placard/warehouse/care-orders";
const retryKey = (account: string) => `kq:warehouse-care:pending:${account}`;
function getPending(account: string | null): KqWarehouseCareCommand | null {
  if (!account) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(retryKey(account)) ?? "null");
    return typeof saved?.requestKey === "string" && typeof saved.action === "string" ? saved : null;
  } catch { return null; }
}

function storePending(account: string | null, command: KqWarehouseCareCommand | null) {
  if (!account) return;
  try {
    if (command) sessionStorage.setItem(retryKey(account), JSON.stringify(command));
    else sessionStorage.removeItem(retryKey(account));
  } catch { /* Retry remains available while the screen is mounted. */ }
}

export function useWarehouseCareOrders(scope: string, enabled: boolean, onPaid: (cashCents: number) => void) {
  const api = useKqTutorialApi();
  const [state, setState] = useState<KqWarehouseCareSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<KqWarehouseCareCommand | null>(null);
  const active = useRef(true);
  const sequence = useRef(0);
  const writing = useRef(false);
  const owner = useRef<string | null>(null);
  const automaticRead = useRef(false);
  const observedWork = useRef<{ account: string | null; ids: Set<string> }>({ account: null, ids: new Set() });
  const request = useCallback(async (command?: KqWarehouseCareCommand) => {
    if (!enabled || writing.current) return null;
    const seq = ++sequence.current;
    if (command) { writing.current = true; setBusy(true); }
    let uncertain = !!command && command.action !== "quote";
    const account = owner.current;
    if (uncertain && command) storePending(account, command);
    try {
      const headers = new Headers();
      if (command) headers.set("Content-Type", "application/json");
      if (owner.current) headers.set(KQ_WAREHOUSE_CARE_ACCOUNT_HEADER, owner.current);
      const response = await api.request(endpoint, {method:command ? "POST" : "GET", cache:"no-store",
        headers, body:command ? JSON.stringify(command) : undefined, signal:AbortSignal.timeout(15000)});
      const body = await response.json();
      if (!active.current || seq !== sequence.current) return null;
      if (!response.ok) {
        if ([400, 401, 403, 404, 409, 413, 422].includes(response.status)) uncertain = false;
        throw new Error(body?.error || "Impossible de vérifier les soins.");
      }
      if (!Array.isArray(body?.needs) || !Array.isArray(body?.missions) || !Array.isArray(body?.programs)
        || !Array.isArray(body?.network?.stations) || !Array.isArray(body?.network?.zones)
        || !Array.isArray(body?.network?.cycles) || !Array.isArray(body?.network?.history)
        || !Number.isFinite(Date.parse(body.serverNow)) || command?.action === "quote" && !body.quote?.quoteKey)
        throw new Error("Réponse de soins incomplète. Vérifie la file.");
      owner.current = response.headers.get(KQ_WAREHOUSE_CARE_ACCOUNT_HEADER);
      const snapshot = body as KqWarehouseCareSnapshot;
      setState(snapshot); setError("");
      // startsAt only exists once the authoritative work debit succeeded.
      const started = snapshot.missions.filter(mission => mission.plannedAt && mission.startsAt);
      const known = observedWork.current;
      const newWork = started.filter(mission => known.account !== owner.current || !known.ids.has(mission.id));
      observedWork.current = { account: owner.current, ids: new Set(started.map(mission => mission.id)) };
      if (newWork.some(mission => (mission.actorId ?? "player") === "player")) api.notify("kq:player-work-updated");
      if (newWork.some(mission => mission.actorId?.startsWith("employee:"))) api.notify("kq:staff-updated");
      if (command) {
        if (command.action !== "quote") storePending(account, null);
        setRetry(null);
      } else {
        const pending = getPending(owner.current);
        if (pending) {
          setRetry(pending);
          setError("Une intervention reste à vérifier.");
        }
      }
      if (command?.action === "buy-lines" && Number.isSafeInteger(body.network.cashCents)) {
        onPaid(body.network.cashCents);
        api.notify("kq:treasury-updated", { cashCents: body.network.cashCents });
      }
      return snapshot;
    } catch (cause) {
      if (seq === sequence.current && active.current) {
        setError(cause instanceof Error ? cause.message : "Les soins sont indisponibles.");
        if (command) {
          if (!uncertain && command.action !== "quote") storePending(account, null);
          setRetry(uncertain ? command : null);
        }
      }
      return null;
    } finally {
      if (command && seq === sequence.current) { writing.current = false; if (active.current) setBusy(false); }
    }
  }, [api, enabled, onPaid]);
  useEffect(() => {
    active.current = true; writing.current = false; owner.current = null; sequence.current++;
    setRetry(null); setError(""); setBusy(false); setState(null);
    void request();
    return () => { active.current = false; };
  }, [request, scope]);
  useEffect(() => {
    if (!enabled || retry) return;
    return api.subscribe(["kq:preparations-updated", "kq:equipment-updated", "arena:progress-updated"], () => void request());
  }, [api, enabled, request, retry]);
  useEffect(() => {
    if (!state || busy || retry) return;
    const refresh = async () => {
      if (document.visibilityState !== "visible" || automaticRead.current) return;
      automaticRead.current = true;
      try { await request(); }
      finally { automaticRead.current = false; }
    };
    const timer = window.setInterval(refresh, getKqCareRefreshInterval(state));
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [state, busy, retry, request]);
  return {state, busy, error, retry, request};
}
