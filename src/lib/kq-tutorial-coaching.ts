/** Layout only: never drives a game action or validates progression. */
export type CoachRect = { left: number; top: number; right: number; bottom: number };
export const COACH_HAND_SIZE = 30;

export function coachIntersects(a: CoachRect, b: CoachRect) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function placeCoachHand(target: CoachRect, screen: CoachRect, reserved: readonly CoachRect[] = []) {
  const size = COACH_HAND_SIZE;
  const gap = 6;
  const x = (target.left + target.right - size) / 2;
  const y = (target.top + target.bottom - size) / 2;
  const choices = [
    { left: target.right + gap, top: y, turn: -90 },
    { left: target.left - size - gap, top: y, turn: 90 },
    { left: x, top: target.bottom + gap, turn: 0 },
    { left: x, top: target.top - size - gap, turn: 180 },
  ];
  return choices.find(p => {
    const rect = { ...p, right: p.left + size, bottom: p.top + size };
    return rect.left >= screen.left && rect.right <= screen.right && rect.top >= screen.top && rect.bottom <= screen.bottom
      && !coachIntersects(rect, target) && !reserved.some(r => coachIntersects(rect, r));
  }) ?? null;
}

const ACTIONS: Readonly<Record<string, string>> = {
  warehouse: "Ouvre l’Entrepôt.",
  "install-first": "Ouvre le devis de départ. Rien n’est payé à ce stade.",
  "install-plan": "Ouvre Aménager pour dessiner ta zone.",
  "install-material": "Ouvre Ajouter du matériel.",
  "install-shop": "Ouvre Aménager pour trouver le matériel de ta zone.",
  "install-support": "Choisis le bac à placer.",
  "install-placement": "Sélectionne une case libre sur le plan.",
  "install-lighting": "Choisis un éclairage pour ta zone.",
  "install-review": "Ouvre le devis avant d’enregistrer le plan.",
  "install-confirm": "Vérifie le montant du devis, puis confirme si le plan te convient.",
  "prepare-open": "Ouvre le bac ou la préparation indiquée.",
  "prepare-bed-options": "Ouvre la composition du bac. Le terreau seul reste possible.",
  "prepare-bed-quote": "Compare le mélange et son prix avant de remplir.",
  "prepare-bed-fill": "Vérifie les quantités et ouvre la confirmation de remplissage.",
  "prepare-bed-confirm": "Relis le volume et le prix, puis confirme si le mélange te convient.",
  "prepare-bed-sow": "Le bac est prêt. Ouvre Préparer le semis pour choisir une variété.",
  "prepare-semis": "Ouvre Semis pour choisir une variété.",
  "prepare-zone": "Ouvre le choix de variété pour ce bac.",
  "prepare-buddie": "Ouvre le choix du Buddie pour cette zone.",
  "prepare-choice": "Choisis une variété disponible pour ce bac.",
  "prepare-pack-open": "Ouvre ton pack, puis choisis Terminer pour retrouver tes Buddies.",
  "prepare-pack-welcome": "Récupère le pack de bienvenue offert.",
  "prepare-packs": "Ouvre les packs pour retrouver le pack de bienvenue.",
  "supplies-open": "Ouvre le devis du semis : tu verras le coût avant de décider.",
  supplies: "Ouvre Détails de préparation si tu veux vérifier les doses. C’est facultatif.",
  "launch-refresh": "Actualise le devis avant de confirmer à nouveau.",
  launch: "Vérifie la zone, la variété et le prix, puis confirme le semis.",
  "cutaway-care-menu": "Ouvre le cadran Nutrition pour retrouver les signes de cette culture.",
  "cutaway-examine": "Choisis Examiner la plante. Aucun soin n’est lancé.",
  "next-open": "Ouvre le suivi de ta culture pour retrouver sa prochaine échéance.",
  next: "Lis la prochaine échéance. Tu peux quitter et revenir sans arrêter le jeu.",
};

export function coachAction(targetNames: string | undefined, orderedTargets: readonly string[]) {
  const names = new Set(targetNames?.split(/\s+/));
  const tag = orderedTargets.find(name => names.has(name));
  return tag ? ACTIONS[tag] : undefined;
}
