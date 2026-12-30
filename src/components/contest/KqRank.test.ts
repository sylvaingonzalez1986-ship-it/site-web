import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeRankFixture } from "@/lib/kq-rank-test-fixture";
import { rankDeadline, rankDelivery } from "@/lib/kq-rank";
import { ARENA_CUSTOMER_PRIZE_FORMULA, buildArenaCustomerRewardPreview } from "@/lib/arena-customer-rewards";
import { ARENA_FORMULA_VERSION } from "@/lib/arena-ranking";
import { KqRank } from "./KqRank";
const html = (snapshot: ReturnType<typeof makeRankFixture>) => renderToStaticMarkup(createElement(KqRank,{inline:true,snapshot}));
describe("Le Général, relevé privé",()=>{
  it.each([0,1,2,7,10,11,50])("distingue classement et projection, %i joueurs",(size)=>{
    const pool=makeRankFixture(size);
    expect(pool.summary?.totalPlayers).toBe(size);
    expect(pool.surpriseReward.eligiblePlayers).toBe(Math.max(0,size-10));
    expect(pool.topRewards.length).toBe(Math.min(10,size));
    const rendered=html(pool);
    expect(rendered).toContain("Date à annoncer");
    expect(rendered).toContain("Bon sur commande payante");
    expect(rendered).toContain(size === 0?"Non classé":"Part estimée");
    expect(rendered.includes("aucun candidat")).toBe(size<=10);
    expect(rendered).not.toContain("NaN");
  });
  it("sépare la surprise des places vacantes et réserve le minimum aux relevés confirmés",()=>{
    const pool=makeRankFixture(7);
    expect(html(pool)).not.toContain("minimum par saison");
    const rendered=html({...pool,poolGrams:100, funding:{base:100,carry:0,sales:6.1,adjustments:-10,supplement:3.9}});
    expect(rendered).toContain("100 g minimum par saison");
    expect(rendered).toContain("− 10 g d’ajustements");
    expect(rendered).toContain("+ 3,9 g pour maintenir le minimum");
    expect(rendered).toContain("aucun candidat, part vacante sans tirage");
    expect(rendered).toContain("720 dernières heures réelles");
    expect(rendered).not.toContain("Fleur Surprise incluse");
  });
  it("affiche les ex æquo du seuil sans les envoyer au tirage",()=>{
    const pool=makeRankFixture(11,"tie");
    expect(pool.surpriseReward.eligiblePlayers).toBe(0);
    expect(pool.topRewards.filter(r=>r.rewardRank===10).map(r=>r.estimatedGrams)).toEqual([2,2]);
    expect(html(pool)).toContain("2 ex æquo à ton rang");
  });
  it("rend le siège inéligible vacant même en tête",()=>{
    const pool=makeRankFixture(7,"ineligible");
    expect(pool.viewer?.estimatedGrams).toBeNull();
    expect(html(pool)).toContain("Encore 2 rencontres classées sans achat");
    expect(html(pool)).not.toContain("Aucun lot attribué. Estimation");
  });
  it("ne présente pas une projection comme une attribution",()=>{
    const pool=makeRankFixture(7,"settled");
    if (pool.viewer) pool.viewer.grant={kind:"ranking",grams:4};
    const rendered=html(pool);
    expect(rendered).toContain("4 g");
    expect(rendered).not.toContain("Part estimée");
    expect(rendered).not.toContain("Estimation");
    expect(html(makeRankFixture(11,"surprise"))).toContain("une chance sur 1");
  });
  it("traite les dates ambiguës, les changements d’heure et les versions inconnues",()=>{
    expect(rankDeadline("")).toBe("Date à annoncer");
    expect(rankDeadline("2027-01-01")).toBe("Date à annoncer");
    expect(rankDeadline("2026-07-14T19:00:00Z")).toContain("21:00");
    expect(rankDeadline("2026-01-14T19:00:00Z")).toContain("20:00");
    expect(rankDelivery(undefined)).toContain("confirmer");
    expect(rankDelivery(ARENA_CUSTOMER_PRIZE_FORMULA)).toContain("0 €");
    expect(html({...makeRankFixture(7),summary:null})).toContain("Classement indisponible");
  });
  it("rejoue les deux hypothèses historiques sans tirage ni attribution",()=>{
    const rows=[1,1,3,4,4,4,4].map((leaderboardRank,i)=>({leaderboardRank,playerId:"anon"+i,pseudo:"Test",rating:1000,score:[400,400,200,100,100,100,100][i],wins:0,losses:0,tastedFlowerCount:1,rankingFormulaVersion:ARENA_FORMULA_VERSION}));
    for (const pool of [92.6,192.6]){
      const projected=buildArenaCustomerRewardPreview(pool,rows);
      const amounts=projected.rankingWinners.map(w=>w.grams);
      expect(projected.surprisePoolGrams).toBe(pool === 92.6 ? 9 : 19);
      expect(projected.surpriseCandidates.length).toBe(0);
      expect(amounts).toEqual(pool === 92.6 ? [21,21,13,5,5,5,4] : [43,43,26,10,10,10,10]);
    }
  });
});

it("illustre les rendements décroissants de la seule formule de dégustation", () => {
  const fixture = makeRankFixture(7);
  const rendered = html(fixture);
  expect(rendered).toContain("50 pts de duels humains donnent 100 pts");
  expect(rendered).toContain("150 pts de duels humains donnent 200 pts");
  expect(rendered).toContain("350 pts de duels humains donnent 300 pts");
  expect(html({...fixture, rankingFormulaVersion: "ancienne"})).not.toContain("Exemples de conversion");
});

describe("Mobile rank, frozen semantics", () => {
  it("explains frozen standings without offering a duel or simulating a grant", () => {
    const pool=makeRankFixture(8);
    const rendered=renderToStaticMarkup(createElement(KqRank,{inline:true,snapshot:{...pool,status:"frozen",endsAt:"2026-12-22T20:00:00Z"},onDuel:()=>{},onCompetition:()=>{}}));
    expect(rendered).toContain("Figé");
    expect(rendered).toContain("Saison clôturée");
    expect(rendered).toContain("Part estimée");
    expect(rendered).toContain("Aucun lot attribué");
    expect(rendered).not.toContain("Préparer un duel humain");
    expect(rendered).not.toContain("<progress");
    expect(rendered).toContain("Classement distinct du Général");
  });
  it("uses only the actual next rank score as the progress target",()=>{
    const fixture=makeRankFixture(8);
    expect(html(fixture)).toContain("<progress");
    expect(html({...fixture,summary:fixture.summary && {...fixture.summary,nextRank:null}})).not.toContain("<progress");
    expect(html({...fixture,summary:fixture.summary && {...fixture.summary,nextRank:{rank:1,score:0}}})).not.toContain("<progress");
  });
  it("does not display a grant pending settlement",()=>{
    const fixture=makeRankFixture(8);
    const viewer=fixture.viewer && {...fixture.viewer,grant:{grams:9999,kind:"ranking"}};
    expect(html({...fixture,viewer})).not.toContain("9999");
    expect(html({...fixture,viewer,status:"settled"})).toContain("Attribution confirmée");
  });
});
