import { createElement, type AnchorHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeRewardsSection } from "./HomeRewardsSection";

vi.mock("@/components/navigation/NavigationLink", () => ({
  default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", props),
}));

vi.mock("@/context/CartContext", () => ({
  useCart: () => ({ isAuthenticated: false, authLoading: false }),
}));

describe("Home game entry", () => {
  it("offers the open game without advertising season prizes during public testing", () => {
    const html = renderToStaticMarkup(createElement(HomeRewardsSection, { gameOpen: true, seasonPrizesOpen: false }));
    expect(html).toContain('href="/arene/placard"');
    expect(html).not.toContain("Pot de la Canopée");
    expect(html).not.toContain("Comment sont attribués les lots");
    expect(html).toContain("Tirage mensuel des clients");
    expect(html).toContain("sans avis à déposer");
    expect(html).toContain('href="/reglement-jeu-promo#tirage-mensuel"');
    expect(html).toContain('href="/fidelite"');
    expect(html).toContain('href="/reglement-jeu-promo"');
    expect(html).toContain('href="/reglement-jeu-promo#cartes-a-collectionner"');
    expect(html).toContain('href="/profil/collection"');
    expect(html).toContain('href="/arene?vue=classement"');
    expect(html).not.toContain("#pot-de-la-canopee");
    expect(html).toContain("Page Légendaire complète");
    expect(html).toContain("hors frais de port");
  });

  it("links to the public introduction while the game is closed", () => {
    const html = renderToStaticMarkup(createElement(HomeRewardsSection, { gameOpen: false, seasonPrizesOpen: false }));
    expect(html).toContain('href="/arene"');
    expect(html).not.toContain('href="/arene/placard"');
  });

  it("displays the prize terms when the prize season opens", () => {
    const html = renderToStaticMarkup(createElement(HomeRewardsSection, { gameOpen: true, seasonPrizesOpen: true }));
    expect(html).toContain("Pot de la Canopée");
    expect(html).toContain("Comment sont attribués les lots");
    expect(html).toContain("100 g de base à partager");
    expect(html).toContain('href="/reglement-jeu-promo#pot-de-la-canopee"');
    expect(html).toContain("une fleur achetée avec un avis validé");
    expect(html).toContain("sans achat");
  });
});
