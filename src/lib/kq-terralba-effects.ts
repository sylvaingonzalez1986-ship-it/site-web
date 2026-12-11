/** Game-only coefficients. Physical packaging and price are documented separately. */
export const KQ_TERRALBA_EFFECTS = {
  "CARE-TERRALBA-FRASS-N": {
    entryId: "3", variantId: "1587", target: "NITROGEN", name: "Déjections de vers de farine Terralba",
    description: "Amendement solide. Dans le jeu, il corrige seulement le manque d’azote : un jaunissement assez uniforme des feuilles anciennes est un indice. Pas de gain si l’azote n’est pas le problème. Évite les apports sur un secteur déjà en stress salin.",
    hint: "Manque d’azote", method: "Incorporation au substrat", delay: 1, strength: 52, saltedPenalty: 8, chargeGrams: 10,
  },
  "CARE-TERRALBA-EPSOM": {
    entryId: "17", variantId: "1618", target: "MAGNESIUM", name: "Sel d’Epsom Terralba",
    description: "Corrige un manque de magnésium. Cherche un jaunissement entre les nervures des feuilles anciennes ; un manque de fer touche plutôt les jeunes. Sans manque de magnésium, pas de gain. Peut aggraver un stress salin déjà présent.",
    hint: "Manque de magnésium", method: "Apport racinaire manuel", delay: 1, strength: 51, saltedPenalty: 14, chargeGrams: 10,
  },
  "CARE-TERRALBA-K51": {
    entryId: "67", variantId: "3520", target: "POTASSIUM", name: "Sulfate de potassium K51",
    description: "Corrige un manque de potassium. Cherche des bordures abîmées sur les feuilles anciennes. Une pointe brûlée n’est pas à elle seule une carence. Sur une zone déjà salée, cet apport peut aggraver le stress.",
    hint: "Manque de potassium", method: "Apport racinaire manuel", delay: 1, strength: 50, saltedPenalty: 17, chargeGrams: 10,
  },
  "CARE-TERRALBA-GUANO-P": {
    entryId: "6", variantId: "33", target: "PHOSPHORUS", name: "Guano phosphoré Terralba",
    description: "Amendement phosphoré solide. À réserver à un manque de phosphore : la pousse ralentit et des marques apparaissent sur le feuillage ancien. Plus lent que les correcteurs solubles ; ne relance pas une zone saine et ne remplace pas un diagnostic.",
    hint: "Manque de phosphore", method: "Incorporation au substrat", delay: 2, strength: 54, saltedPenalty: 0, chargeGrams: 100,
  },
} as const;
export type KqTerralbaEffectCode = keyof typeof KQ_TERRALBA_EFFECTS;
export function getKqTerralbaEffect(code: string) {
  return Object.hasOwn(KQ_TERRALBA_EFFECTS, code) ? KQ_TERRALBA_EFFECTS[code as KqTerralbaEffectCode] : undefined;
}
