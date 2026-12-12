import { KqEstranSeal } from "./KqEstran";
import Image from "next/image";
import { Sparkles } from "lucide-react";
import { getKqCardArtwork } from "@/lib/kanab-quest-artwork";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import type { KqMissionReward } from "@/lib/kanab-quest-missions";
import { KqPrintedArt } from "./KqPrintedArt";
import styles from "./KqMissionCenter.module.css";

export function KqMissionRewardArtwork({ reward, large = false }: { reward: KqMissionReward; large?: boolean }) {
  if (reward.kind === "cash") return <span className={styles.rewardIcon}><KqEstranSeal mark="cash" size={large ? 50 : 36} /></span>;
  if (reward.kind === "buddie") {
    const artwork = reward.code ? getBuddieArtwork(reward.code) : "";
    return artwork ? <Image src={artwork} alt="" width={large ? 92 : 64} height={large ? 92 : 64} />
      : <KqPrintedArt kind="collection" />;
  }
  if (reward.kind === "pack") return <span className={styles.rewardIcon}><KqEstranSeal mark="pack" size={large ? 50 : 36} /></span>;
  const artwork = getKqCardArtwork(reward.code);
  return artwork ? <Image src={artwork} alt="" width={large ? 64 : 52} height={large ? 96 : 78} />
    : <span className={styles.rewardIcon}><Sparkles size={28} aria-hidden="true" /></span>;
}
