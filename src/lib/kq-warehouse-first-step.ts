// These are UI labels, not saved objectives. The guide and the building help read
// the same observable state. Only the server receipt/soil reading can advance it.
export const WAREHOUSE_FIRST_STEPS = {
  install: {
    coach: "Ouvre le devis sans payer.",
    label: "Installer mon premier bac",
    tip: "Consulte le devis de départ ou choisis « Aménager moi-même ». Rien n’est payé avant confirmation.",
    target: "[data-warehouse-first-plan]",
  },
  manual: {
    coach: "Ouvre « Aménager ».",
    label: "Installer mon premier bac",
    tip: "Ouvre « Aménager », puis ajoute un bac de culture. Vérifie le devis avant de payer.",
    target: '[data-sylvain-target~="install-plan"], [data-sylvain-target~="install-shop"]',
  },
  fill: {
    coach: "Choisis ton mélange.",
    label: "Remplir mon bac",
    tip: "Le matériel est installé. Choisis ton mélange et vérifie son prix avant de remplir le bac.",
    target: "[data-warehouse-first-installation] [data-warehouse-campaign-action]",
  },
  check: {
    coach: "Vérifie le sol du bac.",
    label: "Vérifier mon bac",
    tip: "Ouvre le bac pour vérifier son sol avant de préparer le semis.",
    target: "[data-warehouse-first-installation] [data-warehouse-campaign-action]",
  },
  ready: {
    coach: "Choisis ta variété.",
    label: "Préparer le semis",
    tip: "Le sol est prêt. Ouvre le bac, puis « Préparer le semis » pour choisir la variété.",
    target: "[data-warehouse-first-installation] [data-warehouse-campaign-action]",
  },
} as const;
export type WarehouseFirstStep = keyof typeof WAREHOUSE_FIRST_STEPS;

export function warehouseFirstStep(value?: string | null) {
  return value && Object.hasOwn(WAREHOUSE_FIRST_STEPS, value)
    ? WAREHOUSE_FIRST_STEPS[value as WarehouseFirstStep] : null;
}
