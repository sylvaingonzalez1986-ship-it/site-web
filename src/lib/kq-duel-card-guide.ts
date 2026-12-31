// Display copy for the shared cards. Never use this table to resolve a turn
// or to infer ownership. The duel album and village inventory are independent.
const turns = [
  ["Germination", {
    5: "Un dé en Visuel et un en Rendement donnent +2 en visuel et +5 g.",
    17: "La case sans dé gagne deux crans.",
    24: "Place ton plus petit dé en Rendement pour gagner 15 g.",
    13: "Laisse le Rendement vide pour gagner 6 en visuel.",
  }],
  ["Enracinement", {
    30: "Ton plus grand dé en Rendement donne +0,2 point de terpènes et +5 g.",
    37: "Ton plus petit dé sur une qualité lui donne trois crans. À égalité, la première qualité gagne.",
    39: "Ton plus grand dé en Visuel donne +2 en visuel et +10 g.",
    20: "Laisse le Rendement vide pour gagner 0,1 point de terpènes, 0,2 point de cannabinoïdes et 2 en visuel.",
  }],
  ["Croissance", {
    3: "Un dé en Terpènes et un en Visuel donnent +0,1 point de terpènes et +2 en visuel.",
    15: "Place ton plus grand dé en Visuel pour gagner 15 g.",
    38: "Place ton plus petit dé en Terpènes pour gagner 0,3 point de terpènes.",
    19: "Un dé en Cannabinoïdes ajoute 0,4 point de cannabinoïdes.",
  }],
  ["Floraison", {
    29: "Avec un dé en Rendement, tu gagnes 6 en visuel et tu perds 5 g.",
    26: "Un dé en Terpènes ajoute 0,2 point de terpènes.",
    18: "Ton plus grand dé en Terpènes donne +0,1 point de terpènes et +0,4 point de cannabinoïdes.",
    35: "Laisse les Cannabinoïdes vides pour gagner 0,2 point de terpènes et 2 en visuel.",
  }],
  ["Récolte", {
    34: "Protège ta récolte contre le vol de 25 g.",
    32: "Ton plus petit dé en Cannabinoïdes ajoute 0,6 point.",
    36: "Un dé en Visuel ajoute 4 en visuel.",
    41: "Ton plus grand dé en Rendement donne +2 en visuel et +10 g.",
  }],
  ["Séchage", {
    16: "Avec un dé en Rendement, tu gagnes 0,3 point de terpènes et tu perds 5 g.",
    14: "Ton plus grand dé en Terpènes donne +0,1 point de terpènes et +4 en visuel.",
    42: "Un dé en Terpènes et un en Cannabinoïdes donnent +0,1 point de terpènes et +0,2 point de cannabinoïdes.",
    40: "Place ton plus grand dé en Rendement. La qualité sans dé gagne trois crans.",
  }],
] as const;

export const duelCardGuide: ReadonlyMap<string, { stage: string; effect: string }> = new Map(turns.flatMap(([stage, cards]) =>
  Object.entries(cards).map(([id, effect]) => [`BOTTE-${id.padStart(3, "0")}`, { stage, effect }] as const)
));
