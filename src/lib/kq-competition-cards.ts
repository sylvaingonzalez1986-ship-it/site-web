import {
  canPlayKqCard, doesKqCardMatchSituation, getKqCardTradeoff, KQ_CARDS,
  KQ_RETIRED_CARDS, KQ_SITUATIONS, KQ_STAGES, playKqCard,
  type KqGameState, type KqSupportCard,
} from "./kanab-quest-game";

export const KQ_COMPETITION_DECK_LIMIT = 6;
const CARD_FAMILIES = {
  substrate: { family: "Substrat", mark: "Sol" },
  pbi: { family: "Auxiliaire", mark: "Cible" },
  equipment: { family: "Matériel", mark: "Outil" },
  "know-how": { family: "Savoir-faire", mark: "Geste" },
  luck: { family: "Prise de risque", mark: "Dé" },
} as const;
const RARITY_LABELS = { common: "Commune", uncommon: "Peu commune", rare: "Rare", epic: "Épique" } as const;

export const KQ_COMPETITION_CARDS = KQ_CARDS;
export const KQ_COMPETITION_CARD_CATALOG = [...KQ_CARDS, ...KQ_RETIRED_CARDS]
  .sort((a, b) => a.code.localeCompare(b.code))
  .map(card => {
    const archived = card.category === "substrate";
    const tradeoff = getKqCardTradeoff(card);
    const situations = archived ? [] : KQ_SITUATIONS.filter(situation =>
      doesKqCardMatchSituation(card, situation) &&
      (card.effect !== "shade-screen" || situation.code !== "SIT-039") &&
      (!["neutral-to-success", "leaf-thinning"].includes(card.effect) || situation.code !== "SIT-046") &&
      (card.effect !== "compliance-clearance" || situation.incident === "ddtm-inspection") &&
      (card.effect !== "illegal-power" || situation.incident === "electricity-bill") &&
      (card.category !== "pbi" || Boolean(situation.pest && card.targets?.includes(situation.pest))),
    );
    return {
      id: card.code, code: card.code, name: card.name, rarity: card.rarity, rarityLabel: RARITY_LABELS[card.rarity],
      ...CARD_FAMILIES[card.category], category: card.category, timing: card.timing, xpCost: card.xpCost,
      window: archived ? "Au carnet" : card.timing === "before-roll" ? "Avant les dés" : "Après les dés",
      description: archived ? "Ancien substrat conservé dans la collection. Pas de bonus passif permanent en arène." : card.description,
      tradeoff: archived ? null : { ...tradeoff, risk: tradeoff.risk === "La copie est définitivement brûlée après utilisation." ? "Une utilisation par tentative. La carte reste dans le carnet." : tradeoff.risk },
      stages: KQ_STAGES.filter(stage => situations.some(situation => situation.stage === stage)),
      situationCodes: situations.map(situation => situation.code),
      status: archived ? "archive" as const : card.category === "pbi" ? "reserve" as const : "deck" as const,
    };
  });

export function validateKqCompetitionDeck(codes: readonly string[], owned: Readonly<Record<string, number>>) {
  if (codes.length > KQ_COMPETITION_DECK_LIMIT) throw new Error("Choisis jusqu’à six cartes.");
  const seen = new Set<string>();
  for (const code of codes) {
    if (KQ_COMPETITION_CARD_CATALOG.find(card => card.id === code)?.status !== "deck") {
      throw new Error("Cette carte n’entre pas dans la main de départ.");
    }
    if (!Object.hasOwn(owned, code) || !Number.isSafeInteger(owned[code]) || owned[code] < 1) {
      throw new Error("Cette carte n’est pas dans ta collection.");
    }
    if (seen.has(code)) throw new Error("Choisis une seule copie par carte.");
    seen.add(code);
  }
  return [...codes];
}

export function getKqCompetitionCardAction(state: KqGameState, cardCode: string) {
  const card: KqSupportCard | undefined = KQ_COMPETITION_CARDS.find(item => item.code === cardCode);
  if (!card || state.rulesVersion !== 2 || state.cultureCycle || state.warehouse || state.campaign) {
    return { allowed: false, reason: "Carte ou tentative d’arène indisponible." };
  }
  if (!state.collectionCodes.includes(cardCode)) return { allowed: false, reason: "Carte absente de la collection." };
  if (state.usedCards.includes(cardCode)) return { allowed: false, reason: "Carte déjà jouée dans cette partie." };
  return canPlayKqCard(state, card);
}

/** Pure transition. Caller owns authentication, inventory snapshot and durable command receipt. */
export function playKqCompetitionCard(state: KqGameState, cardCode: string): KqGameState {
  const permission = getKqCompetitionCardAction(state, cardCode);
  if (!permission.allowed) throw new Error(permission.reason);
  return playKqCard(state, cardCode);
}
