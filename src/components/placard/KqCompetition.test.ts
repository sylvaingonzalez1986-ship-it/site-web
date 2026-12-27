import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqCompetition } from "./KqCompetition";
const open={kind:"open" as const,day:"2026-12-26",now:Date.parse("2026-12-26T14:00:00Z"),endsAt:Date.parse("2026-12-26T20:00:00Z")};
const home={closed:{liveDay:open.day,days:1,latest:null,latestDay:null},weekly:{kind:"ranked" as const,rank:3,points:350,count:8},today:{kind:"unavailable" as const},play:"ready" as const};
describe("Direct arena rendezvous", () => {
  it("keeps the modes, rankings, and cards available without a second game", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, {daily:open,home}));
    expect(html).toContain('data-loic-arena-modes="true"');
    for (const label of ["Classement sur 7 jours","#3 sur 8","350","Jouer la partie du jour","Classement","Mes cartes","Jouer autrement","Duel à deux","Contre l’ordinateur","Apprendre avec Loïc","Défi solo"]) expect(html).toContain(label);
    expect(html).toContain('data-sylvain-target="arena-table"');
    expect(html).toContain('data-sylvain-target="arena-board"');
    expect(html).toContain('data-arena-training="true"');
    for (const art of ["daily", "ranking", "duel", "training", "guide"]) expect(html).toContain(`/placard/ui/competition/menu-v1/${art}.webp`);
    expect(html).not.toContain('data-arena-hall');
    expect(html).not.toContain('<canvas');
  });
  it("does not imply a started or deployed match if the state is unavailable",()=>{
    const unavailable=renderToStaticMarkup(createElement(KqCompetition,{}));
    expect(unavailable).toContain("Vérifier ma partie");expect(unavailable).not.toContain("Partie enregistrée");expect(unavailable).not.toContain("Résultats disponibles");
    const deposit=renderToStaticMarkup(createElement(KqCompetition,{daily:{...open,kind:"deposited"},home:{...home,play:"deposited",today:{kind:"unranked",count:0}}}));expect(deposit).toContain("Partie enregistrée");expect(deposit).toContain("Voir mes duels");expect(deposit).toContain("En attente du premier adversaire");
  });
  it("preserves the direct standings shortcut", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, { initialTab: "duels" }));
    expect(html).toContain('data-loic-arena-board="true"');
    expect(html).toContain('/kanab-quest/arene-v9/index.html?vue=semaine');
    expect(html).not.toContain('data-loic-arena-modes');
  });
});
