import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import catalogue from "./kq-social-beta/catalogue.json";
import { resolveKqFilPostArtwork, getKqFilTopicArtwork } from "./kq-social-post-art";
describe("illustrations du fil", () => {
  it.each(catalogue)("illustre les deux brouillons de $id", scene => {
    const artwork = getKqFilTopicArtwork(scene.id);
    expect(artwork?.alt).toBeTruthy();
    expect(existsSync(`public${artwork?.src}`)).toBe(true);
    for (const option of scene.options) {
      const selected = resolveKqFilPostArtwork(scene.id, option);
      expect(selected?.alt).toBeTruthy();
      expect(existsSync(`public${selected?.src}`)).toBe(true);
    }
  });
  it("illustre le texte réellement écrit, même après un changement de sujet", () => {
    expect(resolveKqFilPostArtwork("terrain-1", "Cette sécheresse va donner un coup aux rendements. Plus concentrés en terps c’est un point positif!")?.src).toContain("dry-field");
    expect(resolveKqFilPostArtwork("terrain-0", "La pluie revient vendredi. Je rentre ce qui est prêt jeudi.")?.src).toContain("rain-harvest");
    expect(resolveKqFilPostArtwork("terrain-0", "Les prix justes toute l’année.")?.src).toContain("fair-price");
    expect(resolveKqFilPostArtwork("terrain-0", "Bonjour à tout le monde !")).toBeUndefined();
    const [summer, harvest] = catalogue.find(scene => scene.id === "terrain-0")!.options;
    expect(resolveKqFilPostArtwork("terrain-0", summer)?.src).toContain("dry-field");
    expect(resolveKqFilPostArtwork("terrain-0", harvest)?.src).toContain("ig-identity");
  });
});
