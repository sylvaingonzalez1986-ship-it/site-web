import { describe, expect, it } from "vitest";
import { compareKqOffers, groupBuyerOffers, offerHighlight, type NamedOffer } from "./kq-offer-comparison";

const make = (name: string, units: number, unitCents: number, payoutCents: number): NamedOffer =>
  ({ name, offer: { units, maxUnits: units, unitCents, payoutCents, reason: null } });
const shop = make("Port", 600, 300, 18000);
const shop2 = make("Vitré", 250, 300, 7500);
const bulk = make("Grossiste", 1200, 210, 25200);
const grossOnly = () => undefined;

describe("Comparer les acheteurs du lot", () => {
  it("sépare les prix au gramme ex æquo du total de la vente", () => {
    const result = compareKqOffers([shop, shop2, bulk], undefined, grossOnly);
    expect(result).toMatchObject({ rate:300, amount:25200, netKnown:false });
    expect(result?.priceLeaders.map(row=>row.name)).toEqual(["Port", "Vitré"]);
    expect(result?.totalLeaders.map(row=>row.name)).toEqual(["Grossiste"]);
  });

  it("rattache le repère à la bonne offre, même si les noms se ressemblent", () => {
    const lower = make("Port", 600, 210, 12600);
    const comparison = compareKqOffers([shop, lower, bulk], undefined, grossOnly);
    expect(offerHighlight(comparison, shop.offer)).toBe("Meilleur prix au gramme");
    expect(offerHighlight(comparison, lower.offer)).toBeNull();
    expect(offerHighlight(comparison, bulk.offer)).toBe("Meilleur total");
  });
  it("ne donne pas d’avantage visuel pour un critère identique partout", () => {
    const comparison = compareKqOffers([shop, shop2], undefined, grossOnly);
    expect(offerHighlight(comparison, shop.offer)).toBe("Meilleur total");
    expect(offerHighlight(comparison, shop2.offer)).toBeNull();
    expect(offerHighlight(null, shop.offer)).toBeNull();
  });

  it("respecte la prime déjà incluse, l’arrondi du prix et les retenues, même à zéro net", () => {
    const bonus = make("Rennes", 500, 300.45, 15023);
    const result = compareKqOffers([shop, bonus, bulk], undefined, cents => Math.max(0, cents - 30000));
    expect(result).toMatchObject({ netKnown:true, amount:0, rate:300 });
    expect(result?.priceLeaders).toHaveLength(2);
    expect(result?.totalLeaders).toHaveLength(3);
  });

  it("compare les totaux TTC si une estimation nette manque", () => {
    const result = compareKqOffers([shop, bulk], undefined, cents=>cents === 25200 ? 21000 : undefined);
    expect(result).toMatchObject({ netKnown:false, amount:25200 });
  });

  it("écarte les commandes refusées, épuisées ou réduites sans accord", () => {
    const empty = make("Épuisée", 0, 399, 0);
    const refused = make("Déjà livrée", 600, 500, 30000);
    refused.offer.reason = "Déjà livrée";
    expect(compareKqOffers([shop, shop2, empty, refused], 600, grossOnly)).toBeNull();
    expect(compareKqOffers([empty, refused], undefined, grossOnly)).toBeNull();
  });

  it("n’ajoute aucun résumé quand les offres sont identiques", () => {
    expect(compareKqOffers([shop, make("Réseau", 600, 300, 18000)], undefined, grossOnly)).toBeNull();
  });
});

describe("Offres directement accessibles", () => {
  const local = { ...shop, id: "port" };
  const small = { ...shop2, id: "vitre" };
  const other = { ...shop2, id: "rennes" };
  const network = { ...shop, id: "" };

  it("montre un seul contact quand plusieurs acheteurs proposent le même tarif", () => {
    const rows = [local, small, other, network];
    const { primary, others } = groupBuyerOffers(rows, "", grossOnly);
    expect(primary).toEqual([local]);
    expect(others).toEqual([small, other, network]);
    expect(rows).toEqual([local, small, other, network]);
  });
  it("conserve le contact demandé en plus du meilleur versement", () => {
    const result = groupBuyerOffers([small, local, other, network], "vitre", grossOnly);
    expect(result.primary).toEqual([small, local]);
    expect(result.others).toEqual([other, network]);
  });
  it("présente aussi bien le meilleur prix que le total le plus élevé", () => {
    const higherPrice = { ...make("Fougères", 250, 380, 9500), id: "fougeres" };
    const result = groupBuyerOffers([higherPrice, small, other, network], undefined, grossOnly);
    expect(result.primary).toEqual([higherPrice, network]);
    expect(result.others).toEqual([small, other]);
  });
  it("laisse une boutique visible si le réseau est plus intéressant sur tous les critères", () => {
    const best = { ...make("Réseau", 600, 390, 23400), id: "" };
    expect(groupBuyerOffers([small, local, other, best], "", grossOnly).primary).toEqual([local, best]);
  });
  it("évite une commande supplémentaire pour une seule alternative", () => {
    expect(groupBuyerOffers([local, small], undefined, grossOnly)).toEqual({ primary: [local, small], others: [] });
  });
});
