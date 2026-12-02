import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getKqBuddieCultivationProfile } from "@/lib/kanab-quest-buddie-cultivation";
import { createKqCultureCycle } from "@/lib/kanab-quest-culture-cycle";
import { startKqGame } from "@/lib/kanab-quest-game";
import { KqCultureOverview } from "./KqCultureOverview";

const readCare = vi.hoisted(() => vi.fn());
vi.mock("./useWarehouseCareOrders", () => ({ useWarehouseCareOrders: readCare }));

const runId = "lot-1";
const zoneId = "zone-1";
const buddieCode = "HH2026-005";
const startedAt = "2026-03-01T10:00:00Z";
function renderOverview() {
  const state = startKqGame(1, { varietyCode: buddieCode });
  state.cultureCycle = createKqCultureCycle({
    profile: getKqBuddieCultivationProfile(buddieCode, 2),
    businessStartedAt: startedAt, plantedAt: Date.parse(startedAt),
  });
  return renderToStaticMarkup(createElement(KqCultureOverview, {
    artwork: {}, onOpen: vi.fn(), onOpenPilotage: vi.fn(),
    runs: [{ runId, zoneId, buddieCode, startedAt, updatedAt: startedAt, burnReceipts: [], state }],
  }));
}

describe("aperçu d’un lot", () => {
  it("distingue l’arrosage pris en charge du besoin nutritif encore à traiter", () => {
    readCare.mockReturnValue({ state: {
      needs: [{ zoneId, runId, status: "care", nutritionStatus: "due", pending: "working" }],
      missions: [{ id: "arrosage", zoneId, runId, kind: "water", status: "working", endsAt: null }],
      programs: [], serverNow: startedAt,
    } });
    const html = renderOverview();
    expect(html).toContain("Arrosage en cours");
    expect(html).toContain("Apport nutritif à prévoir");
    expect(html).not.toContain("Arrosage conseillé");
    expect(html).toContain("Piloter les soins");
  });

  it("garde le lot consultable si le suivi des soins et l’heure serveur sont indisponibles", () => {
    readCare.mockReturnValue({ state: null, error: "Suivi des soins indisponible." });
    const html = renderOverview();
    expect(html).toContain("Actualiser le suivi");
    expect(html).toContain("Ouvrir la culture de ACDC");
    expect(html).toContain("Prochain dé");
    expect(html).not.toContain("(temps réel)");
  });
});
