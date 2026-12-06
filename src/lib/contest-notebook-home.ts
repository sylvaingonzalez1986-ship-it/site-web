import type { ContestReviewEligibilityReason, ContestReviewStatus } from "@/types/contest";

export const NOTEBOOK_PERSONAL_LABELS = {
  draft: "Brouillon sur cet appareil",
  "to-review": "À noter",
  pending: "En vérification",
  rejected: "À corriger",
  approved: "Validé",
} as const;

export type NotebookPersonalStatus = keyof typeof NOTEBOOK_PERSONAL_LABELS;

export function getNotebookPersonalStatus(unlocked: boolean, reviewStatus?: ContestReviewStatus, hasDraft = false): NotebookPersonalStatus | null {
  if (reviewStatus === "approved") return "approved";
  if (hasDraft && (unlocked || reviewStatus)) return "draft";
  return reviewStatus ?? (unlocked ? "to-review" : null);
}

export function getNotebookFlowerAction(reason: ContestReviewEligibilityReason, status: NotebookPersonalStatus | null, hasProductLink: boolean, soldOut = false) {
  switch (status) {
    case "draft": return { kind: "notes", label: "Reprendre mes notes" } as const;
    case "pending": return { kind: "notes", label: "Voir mon avis" } as const;
    case "rejected": return { kind: "notes", label: "Voir ce qui est à corriger" } as const;
    case "approved": return { kind: "notes", label: "Lire mon avis" } as const;
  }
  switch (reason) {
    case "ok": return { kind: "notes", label: "Déguster cette fleur" } as const;
    case "not_authenticated": return { kind: "login", label: "Me connecter pour noter" } as const;
    case "missing_profile": return { kind: "notes", label: "Choisir mon pseudo" } as const;
    case "not_purchased": return soldOut
      ? { kind: "unavailable", hint: "Ce lot est épuisé. Son carnet et les avis déjà publiés restent consultables." } as const
      : hasProductLink
      ? { kind: "product", label: "Voir le lot en boutique", hint: "Pour noter cette fleur, il faut avoir acheté ce lot." } as const
      : { kind: "unavailable", hint: "Il faut avoir acheté ce lot pour le noter. Aucun lien boutique n’est disponible pour ce lot." } as const;
    default: return { kind: "unavailable", hint: "Cette fleur n’est pas disponible à la notation." } as const;
  }
}

export function normalizeNotebookSearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr").trim();
}
