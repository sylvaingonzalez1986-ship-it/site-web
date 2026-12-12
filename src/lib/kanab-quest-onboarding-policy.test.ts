import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const gameClient = readFileSync(
  join(process.cwd(), "src/components/placard/KanabQuestDicePrototype.tsx"),
  "utf8",
);

describe("Kanab Quest onboarding", () => {
  it("explains the complete culture and workshop economy instead of the legacy pack loop", () => {
    expect(gameClient).toContain("Cultive. Transforme. Réinvestis.");
    expect(gameClient).toContain("1. Prépare ton atelier");
    expect(gameClient).toContain("2. Passe les 6 étapes");
    expect(gameClient).toContain("3. Range et affine ta récolte");
    expect(gameClient).toContain("L’affinage commence à la récolte et avance hors connexion");
    expect(gameClient).toContain("4. Choisis ton verdict");
    expect(gameClient).toContain("le jury individuel note ton lot sans consommer ta Fleur d’Arène");
    expect(gameClient).toContain("En entraînement ou en classé, tu la dépenses pour un duel");
    expect(gameClient).toContain("Ton stock reste disponible");
    expect(gameClient).toContain("5. Choisis ton débouché");
    expect(gameClient).toContain("6. Réinvestis intelligemment");
    expect(gameClient).toContain("Après le verdict, vends le lot brut");
    expect(gameClient).toContain("en biomasse");
    expect(gameClient).toContain("ta réputation");
    expect(gameClient).not.toContain("1. Ouvre tes packs");
    expect(gameClient).not.toContain("2. Gagne des points");
  });
});
