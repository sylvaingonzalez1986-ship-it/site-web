import type { Study } from "@/components/placard/kq-four-study";
import type { KqLeafPattern } from "@/lib/kq-bed-leaf-pattern";

export type ClubCulture = {
  runId: string; zoneId: string | null; label: string; variety: string;
  stage: string; updatedAt: string;
  drawing: { study: Study; pattern: KqLeafPattern } | null;
};
import type { ChanvrierProfile } from "@/lib/arena-chanvrier";

export type ClubGameSnapshot = {
  profile?: ChanvrierProfile;
  pinned?: string[];
  player: boolean;
  culture: ClubCulture | null;
  album: { count: number; cards: { name: string; imageUrl: string }[] } | null;
  title: string | null;
  badges: { id: string; label: string; awardedAt: string | null }[];
  notes: number | null;
};

export function clubCultureHref(culture: Pick<ClubCulture, "runId" | "zoneId">) {
  const params = new URLSearchParams({ view: "game", run: culture.runId });
  if (culture.zoneId) params.set("zone", culture.zoneId);
  return "/arene/placard?" + params.toString();
}
export const clubTab = (value: string | null) => {
  if (value === "club") return "fidelite" as const;
  if (value === "compte") return "infos" as const;
  if (value === "accueil" || value === "fidelite" || value === "missions" || value === "commandes" || value === "infos" || value === "promos" || value === "jeu") return value;
  return null;
};
export function clubLoginReturn(search: string, hash: string) {
  const tab = clubTab(new URLSearchParams(search).get("tab"));
  return "/profil" + (tab ? "?tab=" + tab : "") + (hash === "#tirage-mensuel" ? hash : "");
}
