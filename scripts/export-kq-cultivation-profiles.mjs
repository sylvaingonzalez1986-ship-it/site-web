import assert from "node:assert/strict";
import { stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const vite = await createServer({
  root,
  configFile: false,
  envDir: false,
  resolve: { alias: { "@": resolve(root, "src") } },
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, watch: null },
});

const context = { mode: "indoor", plantedOn: "2024-01-01", controlledLighting: true };
const language = new Intl.NumberFormat("fr-FR", { useGrouping: false, maximumFractionDigits: 1 });
const cell = value => '"' + String(value).replaceAll('"', '""') + '"';

try {
  const [{ KQ_BUDDIES, KQ_COLLECTIONS }, cultivation, { getBuddieArtwork }, { KQ_GAME_DAY_MS }] = await Promise.all([
    vite.ssrLoadModule("/src/lib/kanab-quest-game.ts"),
    vite.ssrLoadModule("/src/lib/kanab-quest-buddie-cultivation.ts"),
    vite.ssrLoadModule("/src/lib/buddie-artwork.ts"),
    vite.ssrLoadModule("/src/lib/kanab-quest-business.ts"),
  ]);
  const expectedCodes = Array.from({ length: KQ_COLLECTIONS.buddies.totalCards },
    (_, index) => `HH2026-${String(index + 1).padStart(3, "0")}`);
  assert.deepEqual(KQ_BUDDIES.map(buddie => buddie.code), expectedCodes);
  const hoursPerDay = KQ_GAME_DAY_MS / 3_600_000;
  const { KQ_CULTIVATION_EVENTS, getKqBuddieCultivationProfile, getKqCultivationSchedule, getKqCultivationSelection } = cultivation;
  const header = ["Code", "Nom", "Portrait", "Rareté", "Développement",
    ...KQ_CULTIVATION_EVENTS.map(event => event.label),
    "Jours simulés avant récolte", "Heures réelles avant récolte", "Potentiel (g secs/m²)",
    "Exigence", "Atout", "Sensibilité", "Déficit au bilan (≤ %)", "Excès au bilan (≥ %)"];
  const rows = await Promise.all(KQ_BUDDIES.map(async buddie => {
    const portrait = getBuddieArtwork(buddie.code);
    assert.ok(portrait.startsWith("/app/kanab-quest/buddies/"), `Portrait absent pour ${buddie.code}`);
    assert.ok((await stat(resolve(root, "public", portrait.slice(1)))).isFile(), `Portrait invalide pour ${buddie.code}`);
    const profile = getKqBuddieCultivationProfile(buddie.code, 2);
    assert.equal(profile.rarity, buddie.rarity);
    const windows = getKqCultivationSchedule(profile, context);
    const selection = getKqCultivationSelection(profile, context);
    return [buddie.code, buddie.name, portrait, buddie.rarity,
      profile.development.flowering === "age" ? "Selon l’âge (autofloraison)" : "Photopériodique",
      ...windows.map(window => `J+${window.opensDay} à J+${window.closesDay} (${(window.closesDay - window.opensDay) * hoursPerDay} h)`),
      selection.durationDays, selection.realHours, language.format(selection.referenceDryGramsPerM2),
      selection.demand, selection.strength, selection.sensitivity, selection.deficitAtPercent, selection.excessAtPercent];
  }));
  const csv = [header, ...rows].map(row => row.map(cell).join(";")).join("\r\n");
  await writeFile(resolve(root, "specs/calendrier-culture/profils-buddies.csv"), "\uFEFF" + csv + "\r\n");
  console.log(`${rows.length} identités et portraits vérifiés. Export écrit dans specs/calendrier-culture/profils-buddies.csv.`);
} finally {
  await vite.close();
}
