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
    for (const label of ["Classement sur 7 jours","#3 sur 8","350","Jouer la partie du jour","Classement","Mon jeu de duel","Jouer autrement","Duel à deux","Contre l’ordinateur","Apprendre avec Loïc","Défi solo"]) expect(html).toContain(label);
    expect(html).toContain('data-sylvain-target="arena-table"');
    expect(html).toContain('data-sylvain-target="arena-board"');
    expect(html).toContain('data-arena-training="true"');
    for (const art of ["daily", "duel", "training", "guide"]) expect(html).toContain(`/placard/ui/competition/menu-v1/${art}.webp`);
    expect(html).toMatch(/data-arena-station="competition-table"[^>]*>.*?data-kq-gesture="des"/);
    expect(html.indexOf('data-arena-station="competition-table"')).toBeLessThan(html.indexOf('data-arena-week'));
    expect(html).toMatch(/data-arena-station="competition-board"[^>]*data-arena-week[^>]*>.*?data-kq-gesture="trophee".*?350 \/ 500 pts/);
    expect(html).toContain("5 meilleurs scores retenus");
    expect(html).toContain("data-arena-buddy-collection");
    expect(html).toContain("data-arena-collection-missions");
    expect(html).not.toContain('role="meter"');
    expect(html).not.toContain('data-arena-hall');
    expect(html).not.toContain('<canvas');
  });
  it("offers a first deck and the guide without inventing progress", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, {daily:open,home:{...home,play:"new",weekly:{kind:"unranked",count:1}}}));
    expect(html).toMatch(/data-kq-gesture="des"[^>]*>Préparer ma partie/);
    expect(html).toMatch(/data-kq-gesture="cartes"[^>]*>Mon jeu de duel/);
    expect(html).not.toContain("tcg-card-back-sylvain-v2.webp");
    expect(html).toContain("1 joueur classé");
    expect(html).toContain("21 h (Paris)");
    expect(html.indexOf("Apprendre avec Loïc")).toBeLessThan(html.indexOf("<details"));
    expect(html).not.toContain('role="meter"');
  });
  it.each([0, 3, 5])("shows the recorded steps when resuming at %i", completedSteps => {
    const html = renderToStaticMarkup(createElement(KqCompetition, {daily:open,home:{...home,play:"resume",completedSteps}}));
    expect(html).toContain("Reprendre ma partie");
    expect(html).toContain('aria-describedby="kq-day-note"');
    expect(html).toContain("21 h (Paris)");
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-valuemax="6"');
    expect(html).toContain(`aria-valuenow="${completedSteps}"`);
    expect(html).toContain(`aria-valuetext="${completedSteps} / 6"`);
  });
  it("keeps the previous result accessible and masked when reserved", () => {
    const day="2026-12-25";
    const html = renderToStaticMarkup(createElement(KqCompetition, {daily:open,home:{
      ...home, weekly:{kind:"protected",days:[day]}, closed:{...home.closed,latestDay:{day,rank:null,points:null,protected:true}},
    }}));
    expect(html).toContain('aria-label="Résultat du 25 décembre · À découvrir"');
    expect(html).toContain("<span>Résultat du 25 déc.</span>");
    expect(html).toContain("Résultat masqué");
    expect(html).not.toContain("350 / 500 pts");
    expect(html).not.toContain("#3 sur 8");
  });
  it("does not imply a started or deployed match if the state is unavailable",()=>{
    const unavailable=renderToStaticMarkup(createElement(KqCompetition,{}));
    expect(unavailable).toContain("Vérifier ma partie");expect(unavailable).not.toContain("Partie enregistrée");expect(unavailable).not.toContain("Résultats disponibles");
    const deposit=renderToStaticMarkup(createElement(KqCompetition,{daily:{...open,kind:"deposited"},home:{...home,play:"deposited",today:{kind:"unranked",count:0}}}));expect(deposit).toContain("Partie enregistrée");expect(deposit).toContain("Voir mes duels");expect(deposit).toContain("En attente du premier adversaire");
  });
  it("gives a single recovery action when the match is unknown", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, { onRetryDaily: () => {} }));
    expect(html.match(/data-arena-daily-retry=/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*data-arena-daily-retry[^>]*>Vérifier ma partie/);
    expect(html).not.toContain("Réessayer");
    const ready = renderToStaticMarkup(createElement(KqCompetition, { daily: open, home }));
    expect(ready).not.toContain("data-arena-daily-retry");
  });
  it("preserves the direct standings shortcut", () => {
    const html = renderToStaticMarkup(createElement(KqCompetition, { initialTab: "duels" }));
    expect(html).toContain('data-loic-arena-board="true"');
    expect(html).toContain('/kanab-quest/arene-v9/index.html?vue=semaine');
    expect(html).not.toContain('data-loic-arena-modes');
  });
});
