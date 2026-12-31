import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KQ_MISSION_DEFINITIONS, KQ_MISSION_TRACKS } from "@/lib/kanab-quest-missions";
import { gestureSource } from "./KqGestureArt";
import { missionArt, missionCue } from "./kq-mission-cue";
import { dailyGesture, resumeGesture } from "./kq-next-gesture";

describe("Repères du Quartier", () => {
  it("donne à chaque famille une illustration distincte et disponible", () => {
    const pictures = KQ_MISSION_TRACKS.map(track => readFileSync(`public${gestureSource(missionArt[track])}`).toString("base64"));
    expect(new Set(pictures).size).toBe(KQ_MISSION_TRACKS.length);
  });
  it("garde les critères de réussite courts et la quantité du serveur", () => {
    for (const step of KQ_MISSION_DEFINITIONS) {
      const cue = missionCue(step);
      expect(cue).not.toMatch(/undefined|NaN/);
      expect(cue.length, step.code).toBeLessThan(step.description.length);
    }
    expect(missionCue({ code: "shop-quality-100", target: 135 })).toMatch(/135 g.*8\/10/);
    expect(missionCue({ code: "legendary-flower", target: 1 })).toMatch(/26.*4 étapes.*2 critiques/);
  });
  it("distingue le lancer du bilan à enregistrer, même sur une seule culture", () => {
    const crop = { runId: "zone", eventId: "event" };
    for (const kind of ["bilan", "enregistrer", "recolte"] as const) {
      const culture = { ...crop, kind };
      const art = dailyGesture({ kind: "culture", culture, key: "same", keys: [], cultures: [culture], count: 1 });
      expect(art).toBe(kind === "bilan" ? "des" : kind);
      expect(resumeGesture("culture", culture)).toBe(art);
      expect(resumeGesture("finance", culture)).toBe("finances");
    }
  });
  it("ne suggère pas une vente si le lot reste à protéger ou à vérifier", () => {
    const lot = { kind: "lot", key: "lot", count: 1, keys: [], exposed: false, matured: false } as const;
    expect(dailyGesture({ ...lot, keys: [] })).toBe("vendre");
    expect(dailyGesture({ ...lot, keys: [], exposed: true })).toBe("ranger");
    expect(dailyGesture({ ...lot, keys: [], matured: true })).toBe("affinage");
    expect(resumeGesture("unknown")).toBeUndefined();
  });
});
