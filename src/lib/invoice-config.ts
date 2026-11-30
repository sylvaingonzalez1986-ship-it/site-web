export const INVOICE_COMPANY = {
  legalName: "LES CHAMPS BRETONS",
  legalForm: "SASU",
  siren: "942 368 994",
  siret: "942 368 994 00011",
  vatNumber: "FR90942368994",
  rcs: "942 368 994 R.C.S. Paris",
  shareCapital: "20,00 EUR",
  addressLine: "60 rue Francois Ier, 75008 Paris",
  president: "Sylvain Gonzalez",
  nafCode: "47.91A",
} as const;

export type InvoiceVatMode = "exempt" | "taxable";

export const INVOICE_SETTINGS = {
  vatMode: (process.env.INVOICE_VAT_MODE === "taxable" ? "taxable" : "exempt") as InvoiceVatMode,
  defaultCurrency: "EUR",
} as const;

export const INVOICE_CUSTOMER_THANK_YOU = {
  title: "MERCI DE SOUTENIR NOS PRODUCTEURS",
  body: "En commandant chez Les Chanvriers Bretons, vous faites vivre de petits producteurs passionnés qui cultivent cette magnifique plante avec patience, savoir-faire et beaucoup d'amour. Merci de faire partie de cette belle aventure humaine.",
} as const;

export const INVOICE_REVIEW_DRAW = {
  title: "Tirage mensuel des clients · 10 g de fleurs CBD à gagner",
  body: "Dès le 1er janvier 2027, vous participez automatiquement si une commande liée à votre compte a été payée dans les six mois calendaires précédant le tirage. Les commandes annulées ou intégralement remboursées sont exclues.",
  frequency: "Une participation par client, même avec plusieurs commandes. Aucun avis requis. Clôture le 1er du mois à 0 h, heure de Paris.",
  prize: "Consultez le résultat dans votre compte. Si vous gagnez, sélectionnez votre bon dans « Bon / cadeau » au panier, puis « Utiliser » avec une commande payée. Règlement sur leschanvriersbretons.com/reglement-jeu-promo.",
} as const;

export function getInvoiceLegalFooter(): string {
  if (INVOICE_SETTINGS.vatMode === "exempt") {
    return "TVA non applicable, art. 293 B du CGI";
  }

  return "TVA applicable.";
}
