import { KQ_STAGES } from "@/lib/kanab-quest-game";
import type { CompetitionAttempt, CompetitionMode } from "@/lib/kq-competition-contract";

export type LoicDiceControl = "table" | "practice" | "buddie" | "example" | "start" | "check" | "roll" | "resolve" | "next" | "ranking";
export type LoicDiceStep = { title: string; instruction: string; target?: LoicDiceControl; detail?: string };
type Situation = {
  tab: "hall" | "modes" | "play" | "duels";
  mode: CompetitionMode;
  attempt: CompetitionAttempt | null | undefined;
  choosing: boolean;
  canChooseBuddie: boolean;
  visibleBuddyAvailable: boolean;
  hasBuddie: boolean;
  busy: boolean;
  unknown: boolean;
  practiceContext: boolean;
  canStartExample?: boolean;
  isExample?: boolean;
};

export function getLoicDiceProof(attempt: CompetitionAttempt | null | undefined) {
  const resolvedStages = new Set(attempt?.history.filter(entry => KQ_STAGES.includes(entry.stage)).map(entry => entry.stage));
  // Opening the Table or choosing a mode is never a completed exercise. An old
  // result is evidence only for the corresponding attempt, not its inscription.
  const tried = attempt?.mode === "practice" && attempt.phase === "complete" && !!attempt.result
    && resolvedStages.size === KQ_STAGES.length;
  return { resolved: resolvedStages.size, practiceAttemptId: tried ? attempt.id : undefined };
}

export function getLoicDiceStep(s: Situation): LoicDiceStep {
  if (s.unknown) return { title:"Vérifier l’action", instruction:"La réponse manque. Utilise Vérifier cette action, sans refaire le geste.", target:s.busy ? undefined : "check" };
  if (s.busy) return { title:"En attente", instruction:"Attends que la Table confirme ton action." };
  if (s.tab === "hall") return { title:"Trouver la Table", instruction:"Ouvre la Table de dés dans l’Arène.", target:"table" };
  if (s.tab === "modes") return {
    title:"Choisir l’entraînement", instruction:"Ouvre Entraînement pour jouer six étapes hors classement.", target:"practice",
    detail:"La Table ne crée pas de récolte. Le classement de la Table est distinct des duels humains de Fleurs et du Général.",
  };
  if (s.tab === "duels") return {
    title:"Lire le classement de la Table",
    instruction:s.practiceContext ? "La partie d’entraînement n’est pas inscrite ici." : "Lis les victoires et les duels des cycles clos.",
    detail:"Le classement de la Table ne donne pas de points au Général. Un score classé non inscrit ne lance pas de duel.",
  };
  if (s.choosing) {
    if (!s.canChooseBuddie) return s.canStartExample
      ? {title:"Essayer sans Buddie", instruction:"Tu n’as pas de Buddie. Essaie les six étapes avec celui prêté par Loïc.",target:"example"}
      : {title:"Buddie indisponible", instruction:"Aucun Buddie utilisable ici. Tu peux reprendre les autres parcours sans achat."};
    if (!s.hasBuddie) return {title:"Sélectionner un Buddie",
      instruction:s.visibleBuddyAvailable ? "Compare son bonus, puis appuie sur Choisir ce Buddie." : "Celui-ci est indisponible. Passe au suivant pour trouver un Buddie utilisable.",
      target:"buddie",
    };
    return s.mode === "ranked"
      ? {title:"Préparer la main", instruction:"Les cartes sont facultatives. Pour apprendre sans inscription, reprends Entraînement dans Changer de mode."}
      : {title:"Préparer la main", instruction:"Ajoute les cartes qui t’intéressent, ou commence l’entraînement sans carte.", target:"start",
        detail:"Le jeu indique la limite de la main. Les cartes restent dans ta collection après la partie."};
  }
  const attempt = s.attempt;
  if (!attempt) return {title:"Partie indisponible",instruction:"Actualise la Table pour retrouver ta tentative."};
  if (attempt.expired && attempt.phase !== "complete") return {title:"Cycle clos", instruction:"Cette tentative ne peut plus avancer. Tu peux encore apprendre en Entraînement."};
  if (attempt.phase === "prepare") return {
    title:"Lire et lancer", instruction:"Lis les réussites requises, puis appuie sur Lancer les dés.", target:"roll",
    detail:"La Table indique les cartes jouables, les coûts et les prérequis. Une carte ou une stabilisation est facultative.",
  };
  if (attempt.phase === "rolled") return {
    title:"Lire le lancer", instruction:"Compare les dés à l’objectif. Joue une carte si tu veux, puis valide les dés.", target:"resolve",
    detail:"Un 1 est un danger, 2 et 3 sont neutres, 4 à 6 sont des réussites. Même si tu atteins la cible, un danger actif rend le résultat fragile.",
  };
  if (attempt.phase === "resolved") return {
    title:"Lire le verdict", instruction:attempt.stageIndex === 5 ? "Lis ce qui a changé, puis ouvre ton score." : "Regarde ce qui a changé, puis passe à l’étape suivante.",
    target:"next",
  };
  if (attempt.phase === "complete") {
    if (!attempt.result) return {title:"Bilan", instruction:"Cette tentative ne contient pas de score admissible."};
    if (attempt.mode === "practice") return {title:"Bilan de l’essai", instruction:s.isExample ? "Compare les résultats des étapes. Cet exemple ne modifie ni ta partie ni ton classement." : "Compare les résultats des étapes. Ton entraînement n’est inscrit à aucun classement.", target:"ranking"};
    if (attempt.submitted) return {title:"Inscription confirmée", instruction:"Ton score est inscrit. Consulte tes duels après la clôture du cycle.", target:"ranking"};
    return {title:"Score calculé", instruction:attempt.expired ? "Le cycle est clos. Ce score ne sera pas inscrit." : "Ce score n’est pas inscrit. La participation au duel reste ton choix."};
  }
  return {title:"Partie en cours",instruction:"Lis l’état de ta tentative avant de poursuivre."};
}
