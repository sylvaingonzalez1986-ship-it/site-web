import { describe, expect, it } from "vitest";
import {clubCultureHref,clubLoginReturn,clubTab} from "./account-club";
import {getTrackingUrl} from "./order-tracking";
describe("Mon Club",()=>{
 it.each([["fidelite","fidelite"],["club","fidelite"],["missions","missions"],["promos","promos"],["commandes","commandes"],["infos","infos"],["compte","infos"],["jeu","jeu"],["accueil","accueil"]])("preserves %s", (source,target)=>expect(clubTab(source)).toBe(target));
 it("keeps the order and draw deep links; rejects external redirects",()=>{
  expect(clubLoginReturn("?tab=commandes","")).toBe("/profil?tab=commandes");
  expect(clubLoginReturn("","#tirage-mensuel")).toBe("/profil#tirage-mensuel");
  expect(clubLoginReturn("?tab=https://attacker.example","//attacker.example")).toBe("/profil");
 });
 it("resumes the selected run and zone",()=>expect(clubCultureHref({runId:"abc",zoneId:"zone 1"})).toBe("/arene/placard?view=game&run=abc&zone=zone+1"));
 it("only generates a confirmed carrier URL for relay",()=>{
  expect(getTrackingUrl({deliveryMethod:"relay",trackingNumber:" 12&34 "})).toBe("https://www.mondialrelay.fr/suivi-de-colis?numColis=12%2634");
  expect(getTrackingUrl({deliveryMethod:"home",trackingNumber:"123"})).toBeNull();
  expect(getTrackingUrl({deliveryMethod:"relay",trackingNumber:" "})).toBeNull();
 });
});
