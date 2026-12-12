"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getKqMissionRewardLabel, KQ_MISSION_COPY, KQ_MISSION_DEFINITIONS } from "@/lib/kanab-quest-missions";
import { readKqPinnedMissionProgress } from "@/lib/kanab-quest-pinned-mission";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { useKqTutorialApi } from "./KqTutorialApiContext";

export function KqEarnedMission({ harvest = false }: { harvest?: boolean }) {
  const api = useKqTutorialApi();
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (api.isTutorial) return;
    const controller = new AbortController();
    async function read() {
      const response = await api.request("/api/arena/placard/missions", {
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      if (!response.ok) return;
      const data: unknown = await response.json();
      for (const { code, track } of KQ_MISSION_DEFINITIONS) {
        if (harvest && track !== "culture") continue;
        const mission = readKqPinnedMissionProgress(data, code);
        if (harvest) {
          if (!mission || mission.claimed) continue;
          if (!mission.claimable || !mission.unlocked || !mission.rewardAvailable || mission.track !== track ||
            mission.progress < mission.target || !mission.reward || controller.signal.aborted) return;
          const reward = getKqMissionRewardLabel(mission.reward);
          const xp = Number.isSafeInteger(mission.xp) && (mission.xp ?? 0) > 0 ? ` + ${mission.xp} XP de mission` : "";
          setLabel(`Récupérer ${reward}${xp} · Culture`);
          return;
        }
        if (mission?.claimable && mission.unlocked && !mission.claimed && mission.rewardAvailable !== false &&
            mission.reward?.kind === "cash" && Number.isSafeInteger(mission.reward.amountCents) && mission.reward.amountCents > 0) {
          if (!controller.signal.aborted) setLabel(`${KQ_MISSION_COPY[code].title} · ${formatKqCash(mission.reward.amountCents)} à récupérer`);
          return;
        }
      }
    }
    void read().catch(() => {});
    return () => controller.abort();
  }, [api, harvest]);
  return label ? <p><Link prefetch={false} data-earned-harvest={harvest || undefined} href={harvest ? "/arene/placard?view=missions&missionTrack=culture" : "/arene/placard?view=missions"}>{label}</Link></p> : null;
}
