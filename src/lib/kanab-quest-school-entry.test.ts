import { describe, expect, it } from "vitest";
import { getKqTournamentEntryState, formatKqTournamentOpening } from "./kanab-quest-school-entry";
import type { KqTournamentEvent } from "./kanab-quest-school-tournament";

const opensAt = "2026-12-07T08:00:00Z";
const closesAt = "2026-12-07T09:00:00Z";
const nextOpensAt = "2026-12-07T10:00:00Z";
const event: KqTournamentEvent = { timeZone: "Europe/Paris", isOpen: true, editionDate: opensAt, opensAt, closesAt,
  nextOpensAt, awardAt: closesAt, participated: false, completed: false };

describe("entrée dans le tournoi", () => {
  it("affiche l’accès seulement tant que l’ouverture est confirmée", () => {
    expect(getKqTournamentEntryState(event, Date.parse(opensAt))).toEqual({kind: "open"});
    expect(getKqTournamentEntryState(event, Date.parse(closesAt))).toEqual({kind: "checking"});
    expect(getKqTournamentEntryState(undefined, Date.parse(opensAt))).toEqual({kind: "checking"});
  });
  it("annonce la prochaine ouverture sans ouvrir sur la seule horloge", () => {
    const closed = { ...event, isOpen: false };
    expect(getKqTournamentEntryState(closed, Date.parse(closesAt))).toEqual({kind: "closed", opensAt: nextOpensAt});
    expect(getKqTournamentEntryState(closed, Date.parse(nextOpensAt))).toEqual({kind: "checking"});
    expect(formatKqTournamentOpening(nextOpensAt)).toMatch(/lundi 7 décembre.*11:00/);
  });
  it("n’invente pas d’heure sans date exploitable", () => {
    expect(getKqTournamentEntryState({ ...event, isOpen: false, nextOpensAt: "" }, Date.parse(closesAt))).toEqual({kind: "closed", opensAt: null});
  });
});
