"use client";
import { useEffect, useRef, useState } from "react";
import { Gift } from "lucide-react";
import { getKqMissionRewardLabel, type KqMission } from "@/lib/kanab-quest-missions";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import styles from "./KqFirstDecision.module.css";

const endpoint = "/api/arena/placard/missions";
export function KqHarvestReward() {
  const api = useKqTutorialApi();
  const [mission, setMission] = useState<KqMission>();
  const [receipt, setReceipt] = useState<{label: string; xp: number; replayed: boolean}>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (api.isTutorial) return;
    const controller = new AbortController();
    async function read() {
      try {
        const response = await api.request(endpoint, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (controller.signal.aborted || !Array.isArray(data?.missions)) return;
        const entry = data.missions.find((row: KqMission | null) => row?.code === "first-harvest");
        setMission(entry?.reward?.kind === "cash" && Number.isSafeInteger(entry.reward.amountCents) && entry.reward.amountCents > 0 ? entry : undefined);
      } catch { /* The mission center remains available while this local read fails. */ }
    }
    void read();
    const unsubscribe = api.subscribe(["kq:missions-updated"], () => void read());
    return () => { controller.abort(); unsubscribe(); };
  }, [api]);
  async function claim() {
    if (lock.current || !mission?.claimable || mission.claimed || !mission.rewardAvailable || mission.reward.kind !== "cash") return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await api.request(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10_000), body: JSON.stringify({ code: mission.code }) });
      const data = await result.json();
      if (!result.ok || data?.reward?.kind !== "cash" || data.reward.amountCents !== mission.reward.amountCents ||
        !Number.isSafeInteger(data.cashAfterCents) || typeof data.replayed !== "boolean") {
        throw new Error("Récompense non confirmée. Tu peux vérifier le même reçu sans la réclamer deux fois.");
      }
      setReceipt({ label: getKqMissionRewardLabel(data.reward), xp: Number.isSafeInteger(data.xpAwarded) ? Math.max(0,data.xpAwarded) : 0, replayed: data.replayed });
      for (const event of ["kq:missions-updated", "kq:equipment-updated", "kq:treasury-updated", "arena:progress-updated"]) api.notify(event);
    } catch { setError("Récompense non confirmée. Réessaie pour vérifier le même reçu."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (api.isTutorial || (!receipt && !(mission?.claimable && mission.unlocked && !mission.claimed && mission.rewardAvailable))) return null;
  return <section className={styles.entry} data-kq-harvest-reward aria-label="Récompense de première récolte">
    {receipt ? <p role="status"><strong>{receipt.replayed ? "Déjà reçus : " : "Récompense reçue : "}{receipt.label}</strong>{receipt.xp > 0 ? ` · +${receipt.xp} XP de mission` : ""}</p> :
      <button type="button" disabled={busy} onClick={() => void claim()}><Gift size={18} aria-hidden="true" />{busy ? "Vérification…" : error ? "Vérifier la récompense" : `Récupérer ${getKqMissionRewardLabel(mission!.reward)}${mission!.xp ? ` et ${mission!.xp} XP de mission` : ""}`}</button>}
    {error ? <p role="alert">{error}</p> : null}
  </section>;
}
