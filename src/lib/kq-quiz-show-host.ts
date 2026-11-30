import { DEFAULT_CHANVRIER_APPEARANCE, type ChanvrierAvatarProfile } from './arena-chanvrier';

export const KQ_QUIZ_SHOW_HOST = {
  displayName: 'Noé',
  portrait: '/contest/avatars/sylvain-v4/head-quiff.webp',
  avatar: {
    gender: 'male', skin: 'honey', clothing: 'teal',
    appearance: { ...DEFAULT_CHANVRIER_APPEARANCE, hair: 'quiff' },
  } satisfies ChanvrierAvatarProfile,
};

type Formula = 'duo' | 'carre' | 'free';

export type KqQuizShowHostCue =
  | { kind: 'welcome' | 'resume' | 'pending' | 'qualified' | 'eliminated' | 'final' | 'closing' }
  | { kind: 'question'; number: 1 | 2; topic: string; previousCorrect?: boolean }
  | { kind: 'formula'; formula: Formula }
  | { kind: 'verdict'; outcome: 'correct' | 'incorrect' | 'skipped'; number: 1 | 2; points: number; previousPoints?: number }
  | { kind: 'round'; number: 2 | 3 };

const beats = {
  welcome: [
    'Bienvenue ! J’ai repeint ton pupitre pour ce soir.',
    'Les pupitres sont prêts. Installe-toi, on est à l’antenne !',
  ],
  resume: [
    'Ton pupitre t’attendait. On reprend là où tu en étais.',
    'J’ai gardé ta place. Le tableau a gardé tes points.',
  ],
  pending: [
    'Tes deux réponses sont au tableau. Il manque encore des résultats pour annoncer les places.',
    'Ton total est affiché. On garde le panneau des qualifiés retourné le temps de recevoir les autres résultats.',
  ],
  qualified: [
    'Je retourne le panneau. Ton pupitre reste allumé pour la suite.',
    'Ça y est, tu passes. Je déplace ton nom sur le tableau de la manche suivante.',
  ],
  eliminated: [
    'Ta partie s’arrête ici. Les deux corrections restent au pupitre si tu veux les revoir.',
    'Merci d’avoir joué. Le tableau est arrêté. Tu peux garder les corrections sous les yeux avant de sortir.',
  ],
  final: [
    'Un pupitre face au fauteuil. Le score à battre est inscrit au tableau.',
    'Te voilà au dernier pupitre. Voici le score que le fauteuil a laissé à battre.',
  ],
  closing: [
    'On ferme le plateau. Si tu reprends l’allée, l’Arène est juste à côté.',
    'Je range les ardoises. Tu retrouves l’Arène en sortant du plateau.',
  ],
} as const;

const formulas = {
  duo: ['Duo. Deux étiquettes sur ton pupitre, un point en jeu.', 'Duo, c’est entendu. Je pose les deux fiches.'],
  carre: ['Carré. Quatre étiquettes et deux points à prendre.', 'On sort les quatre fiches. À toi de faire le tri.'],
  free: ['Réponse libre. Je laisse l’ardoise vide, à toi de la remplir.', 'Cinq points en jeu. Je te passe la craie.'],
} as const;

function pick(lines: readonly string[], seed: string) {
  let index = 0;
  for (const character of seed) index = (Math.imul(31, index) + character.charCodeAt(0)) >>> 0;
  return lines[index % lines.length];
}

export function getKqQuizShowHostLine(cue: KqQuizShowHostCue, seed = ''): string {
  const key = `${seed}.${cue.kind}`;
  switch (cue.kind) {
    case 'question':
      if (cue.number === 1) return pick([
        `Première question. On ouvre le panneau « ${cue.topic} ».`,
        `On commence avec « ${cue.topic} ». Lis la question, puis choisis ta formule.`,
      ], key);
      if (cue.previousCorrect === false) return `Il reste de la place au tableau. Dernière question, thème « ${cue.topic} ».`;
      return pick([
        `Voici ta deuxième question. On passe à « ${cue.topic} ».`,
        `On tourne la fiche. Deuxième question, thème « ${cue.topic} ».`,
      ], key);
    case 'formula':
      return pick(formulas[cue.formula], key);
    case 'verdict':
      if (cue.outcome === 'skipped') return pick([
        'On passe. Je laisse la correction sur l’ardoise.',
        'Question passée. Regarde la réponse avant de tourner la fiche, si tu veux.',
      ], `${key}.${cue.number}`);
      if (cue.outcome === 'incorrect') return pick([
        'Ton total reste en place. Voici le détail qui faisait la différence.',
        'Le tableau ne bouge pas. Je te laisse la correction sous les yeux.',
      ], `${key}.${cue.number}`);
      if (cue.number === 2 && cue.previousPoints === 0) return 'Tu ouvres ton compteur sur la dernière question. Voilà de quoi faire bouger le tableau.';
      const points = cue.points === 1 ? 'Un point' : `${cue.points} points`;
      return pick([`C’est juste. ${points} de plus au tableau.`, `Bien joué. ${points} au compteur.`], `${key}.${cue.number}`);
    case 'round':
      return cue.number === 2
        ? 'La qualification est au tableau. Pour la suite, chaque bonne réponse compte et la rapidité donne un bonus.'
        : 'Deux pupitres encore allumés. Cette manche décide qui ira au fauteuil.';
    default:
      return pick(beats[cue.kind], key);
  }
}
