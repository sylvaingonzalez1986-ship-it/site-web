export const KQ_MYCORRHIZA_REASONS = {
 ready: "Disponible dans cette culture.",
 "no-active-run": "Aucune culture active dans ce bac.",
 "run-unconfirmed": "La culture liée au bac n’a pas pu être confirmée.",
 "inactive-run": "Cette culture n’est plus active.",
 "culture-ended": "Cette culture est terminée.",
 campaign: "Cette action est réservée aux cultures individuelles par les règles du jeu.",
 "legacy-run": "Cette ancienne culture n’utilise pas la mécanique actuelle des mycorhizes.",
 "already-applied": "Une dose a déjà été utilisée pour cette culture.",
 "stage-unavailable": "L’étape actuelle n’autorise pas cette action. Dans le jeu, seules les étapes Croissance et Transition florale sont éligibles.",
 "habitat-unconfirmed": "Le relevé du bac n’a pas encore été confirmé.",
 "habitat-closed": "Le relevé de ce cycle est clôturé.",
 unconfirmed: "Conditions d’utilisation non confirmées. Actualise le relevé.",
} as const;
export type KqMycorrhizaReason = keyof typeof KQ_MYCORRHIZA_REASONS;
export function getKqMycorrhizaStatus(input: {
 eligible?: boolean; reason?: KqMycorrhizaReason; stock?: number; delivery?: string | null;
 busy?: boolean; blocked?: boolean; stockUnconfirmed?: boolean; applied?: boolean;
}) {
 if(input.eligible!==true || input.applied) {
  const reason=input.reason;
  const message=reason && reason!=="ready" && Object.hasOwn(KQ_MYCORRHIZA_REASONS,reason)
   ? KQ_MYCORRHIZA_REASONS[reason]
   : input.applied ? KQ_MYCORRHIZA_REASONS["already-applied"] : KQ_MYCORRHIZA_REASONS.unconfirmed;
  return {available:false,message};
 }
 if(input.blocked||input.busy) return {available:false,message:"Une action est en cours. Termine-la avant de continuer."};
 if(input.stockUnconfirmed||typeof input.stock!=="number"||!Number.isSafeInteger(input.stock)||input.stock<0)return {available:false,message:"La réserve doit être confirmée."};
 if(input.stock<=0)return {available:false,message:input.delivery?"La dose est encore en livraison.":"Aucune dose disponible en stock."};
 return {available:true,message:KQ_MYCORRHIZA_REASONS.ready};
}
