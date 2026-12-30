import { KQ_WORKSHOP_TRIM_HREF } from "./kanab-quest-hub";

export type ArenaPlayerSummary = {
  activeRun: boolean;
  readyLotCount: number;
  availableFlowerCount: number;
  curingFlowerCount?: number;
  trimFlowerCount?: number;
  supportPackCount: number;
  buddiePackCount: number;
};

export type ArenaResumeAction = {
  id: "culture" | "market" | "trim" | "jury" | "storage" | "buddies" | "support";
  title: string;
  description: string;
  label: string;
  href: string;
};

export function parseArenaPlayerSummary(value: unknown): ArenaPlayerSummary | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (typeof row.activeRun !== "boolean") return null;
  for (const key of ["readyLotCount", "availableFlowerCount", "supportPackCount", "buddiePackCount"] as const) {
    if (typeof row[key] !== "number" || !Number.isSafeInteger(row[key]) || row[key] < 0) return null;
  }
  for (const key of ["curingFlowerCount", "trimFlowerCount"] as const) {
    if (row[key] !== undefined && (typeof row[key] !== "number" || !Number.isSafeInteger(row[key]) || row[key] < 0)) return null;
  }
  return row as ArenaPlayerSummary;
}

export function getArenaResumeActions(summary: ArenaPlayerSummary): ArenaResumeAction[] {
  const actions: ArenaResumeAction[] = [];
  if (summary.activeRun) actions.push({ id: "culture", title: "Ta culture t’attend", description: "Ta progression est sauvegardée. Reprends ta partie là où tu l’as laissée.", label: "Reprendre ma culture", href: "/arene/placard?view=game" });
  if (summary.readyLotCount > 0) actions.push({ id: "market", title: `${summary.readyLotCount} lot${summary.readyLotCount > 1 ? "s" : ""} à vendre`, description: "Le jury a rendu son verdict. Tu peux transformer ou vendre ta récolte.", label: "Retrouver ma récolte", href: "/arene/placard?view=market&section=sales" });
  if ((summary.trimFlowerCount ?? 0) > 0) actions.push({ id: "trim", title: `${summary.trimFlowerCount} lot${summary.trimFlowerCount! > 1 ? "s" : ""} à trimmer`, description: "Le trim est obligatoire avant le jury. Fais-le toi-même ou confie-le à un salarié.", label: "Faire le trim", href: KQ_WORKSHOP_TRIM_HREF });
  if (summary.availableFlowerCount > 0) actions.push({ id: "jury", title: `${summary.availableFlowerCount} lot${summary.availableFlowerCount > 1 ? "s" : ""} à évaluer`, description: "L’affinage et le trim sont terminés. Le jury individuel note ton lot sans duel.", label: "Présenter au jury", href: "/arene/placard?view=harvests&section=storage" });
  if (summary.curingFlowerCount !== undefined && summary.curingFlowerCount > 0) actions.push({ id: "storage", title: `${summary.curingFlowerCount} lot${summary.curingFlowerCount > 1 ? "s" : ""} en affinage`, description: "Range chaque variété dans ses contenants et suis le curing avant le jury.", label: "Ouvrir le stockage", href: "/arene/placard?view=workshop&section=storage" });
  if (summary.buddiePackCount > 0) actions.push({ id: "buddies", title: `${summary.buddiePackCount} pack${summary.buddiePackCount > 1 ? "s" : ""} Buddies à ouvrir`, description: "Tes packs t’attendent dans ta collection.", label: "Ouvrir mes packs Buddies", href: "/profil/collection" });
  if (summary.supportPackCount > 0) actions.push({ id: "support", title: `${summary.supportPackCount} pack${summary.supportPackCount > 1 ? "s" : ""} Botte du Chanvrier à ouvrir`, description: "Retrouve tes cartes de soutien à la Boutique de Kanab Quest.", label: "Ouvrir mes packs de soutien", href: "/arene/placard?view=shop" });
  if (!actions.length) actions.push({ id: "culture", title: "Ta prochaine récolte commence ici", description: "Rejoins Kanab Quest pour préparer une nouvelle culture.", label: "Préparer ma culture", href: "/arene/placard?view=game" });
  return actions;
}
