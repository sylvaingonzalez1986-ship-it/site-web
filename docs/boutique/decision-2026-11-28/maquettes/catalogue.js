"use strict";

const base = "https://www.leschanvriersbretons.com/boutique/fleurs-cbd/";
const storage = "https://eyowwwpdmfrulhkpvlnf.supabase.co/storage/v1/object/public/";
const catalogueRows = [
  {
    slug: "cake-brulee", id: "1784378769542", name: "Cake Brulée", producer: "Ty Kanna",
    scope: "neighbors", location: "Morbihan, Bretagne", region: "Bretagne", culture: "greenhouse",
    price: 400, available: true, aromas: ["Baies", "Crème"], flavours: ["fruity", "creamy"],
    description: "Des notes de baies et de crème. Une fleur dense aux nuances de vert et de violet, cultivée sous serre par Ty Kanna.",
    cultureNote: "Ty Kanna indique une culture sous serre sur sol vivant.",
    alt: "Photo de la fleur Cake Brulée",
    image: "48acf850-39b2-4c0d-a9da-abf50fde0a51.jpg", certificate: "eab400e8-a6c8-4947-9136-2682943bf065.pdf", reviewEmpty: true,
  },
  {
    slug: "pineapple-mimosa", id: "1795269223044", name: "Pineapple Mimosa", producer: "Canna BZH",
    scope: "neighbors", location: "Finistère, Bretagne", region: "Bretagne", culture: "greenhouse",
    price: 500, available: true, aromas: ["Ananas", "Citron confit"], flavours: ["fruity", "fresh", "floral", "creamy"],
    description: "L’ananas et le citron confit se mêlent à des notes de mimosa et de biscuit crémeux.",
    alt: "Photo de la fleur Pineapple Mimosa",
    image: "ef506e01-ce89-4212-817b-d0c604dcb274.webp", analysisAbsent: true,
  },
  {
    slug: "sour-space-candy", id: "1773870383362", name: "Sour Space Candy", producer: "Ty Kanna",
    scope: "neighbors", location: "Morbihan, Bretagne", region: "Bretagne", culture: "outdoor",
    price: 250, available: true, aromas: ["Citron vert", "Agrumes"], flavours: ["fresh"],
    description: "Des fleurs denses et résineuses au parfum de citron vert.",
    alt: "Photo de la fleur Sour Space Candy",
    image: "18b295be-66e2-43c9-a2c6-dc3593fca690.jpg", certificate: "f3fad60e-e74d-485c-9ee6-d823118d38e7.pdf", reviewCount: 1, reviewScore: 78.5,
  },
  {
    slug: "lemon-flambe", id: "1793171523177", name: "Lemon Flambé", producer: "Ty Kanna",
    scope: "neighbors", location: "Morbihan, Bretagne", region: "Bretagne", culture: "indoor",
    price: 600, available: true, aromas: ["Citron", "Biscuit"], flavours: ["fresh", "creamy", "fruity"],
    description: "Un citron vif et acidulé, adouci par des notes de biscuit et de fruit.",
    alt: "Photo de la fleur Lemon Flambé",
    image: "3c75e010-4d3b-4c6e-a8c8-b41280d8fb7a.jpg", certificate: "7681efb1-1aff-4057-a6da-58aeab8eac0d.pdf", reviewCount: 1, reviewScore: 84.7,
  },
  {
    slug: "small-bud-mix", id: "1775333841673", name: "Small Bud Mix", producer: "Les Chanvriers Bretons",
    scope: "house", location: "Ille-et-Vilaine, Bretagne", region: "Bretagne", culture: "outdoor",
    price: 100, available: true, aromas: [], flavours: [],
    alt: "Visuel de la référence Small Bud Mix",
    image: "93032e7b-ae04-4d4a-b850-6c3e7ea7c556.png", analysisAbsent: true,
  },
  {
    slug: "heaven", id: "1782391212934", name: "Heaven", producer: "Les Chanvriers Bretons",
    scope: "house", location: "Ille-et-Vilaine, Bretagne", region: "Bretagne", culture: "outdoor",
    price: 250, available: false, aromas: ["Floral", "Fruité"], flavours: ["floral", "fruity"],
    description: "Un profil floral et fruité, avec une légère touche sucrée.",
    alt: "Photo de la fleur Heaven",
    image: "cc07b549-4af8-4688-b53d-e5c4cc1d26c2.jpg", certificate: "be5cd5d3-a7b8-4764-8a83-0327c955a1b1.pdf", reviewCount: 1, reviewScore: 91,
  },
  {
    slug: "pink-pineapple", id: "1785787553459", name: "Pink Pineapple", producer: "La Ferme Chanvrière des Cévennes",
    scope: "friends", location: "Lozère, Occitanie", region: "Occitanie", culture: "outdoor",
    price: 250, available: true, aromas: ["Ananas mûr", "Fruits tropicaux"], flavours: ["fruity"],
    description: "Un profil aromatique dominé par l’ananas mûr et les fruits tropicaux.",
    alt: "Photo de la fleur Pink Pineapple",
    image: "ec59e2ac-dd34-458d-85dc-60f11db4e8a7.png", certificate: "87635571-762b-459d-a37c-bde41203cf7f.pdf", reviewCount: 1, reviewScore: 89.8,
  },
  {
    slug: "black-berserker", id: "1791486846758", name: "Black Berserker", producer: "Original Growing",
    scope: "neighbors", location: "Morbihan, Bretagne", region: "Bretagne", culture: "indoor",
    price: 700, available: true, aromas: ["Terreux", "Épicé"], flavours: [],
    description: "Un profil kush, terreux et épicé, avec des notes de gaz.",
    alt: "Photo de la fleur Black Berserker",
    image: "88ef5d50-c8d3-45ac-af9c-99e4bb0db4d7.jpg", analysisAbsent: true, reviewCount: 3, reviewScore: 91.77,
  },
];

window.marketProducts = catalogueRows.map(product => ({
  ...product,
  source: base + "product-" + product.id,
  photoSource: storage + "products/" + product.image,
  analysis: product.certificate ? storage + "product-analyses/" + product.certificate : undefined,
}));
