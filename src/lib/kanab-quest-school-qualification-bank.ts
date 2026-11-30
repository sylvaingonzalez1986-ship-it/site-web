import 'server-only';

export const KQ_SCHOOL_QUALIFICATION_VERSION = '2026-11-27.qualification.1';

export type KqSchoolQualificationQuestion = Readonly<{
  id: string;
  prompt: string;
  topic: string;
  theme: 'plant' | 'materials' | 'food';
  difficulty: 'accessible';
  answer: string;
  acceptedAnswers: readonly string[];
  /** Duo uses the first distractor. Carré uses all three. */
  distractors: readonly [string, string, string];
  explanation: string;
  sourceUrl: string;
  articleId: string;
}>;

const hempBiology = 'https://inspection.canada.ca/en/plant-varieties/plants-novel-traits/applicants/directive-94-08/biology-documents/cannabis-sativa';
const hempProducts = 'https://www.ers.usda.gov/media/11743/harvesting-retting-and-fiber-separation.pdf?v=16785';

export const KQ_SCHOOL_QUALIFICATION_QUESTIONS: readonly KqSchoolQualificationQuestion[] = [
  {
    id: 'qs-01',
    prompt: 'Qu’est-ce qui transporte le plus souvent le pollen du chanvre d’une fleur à l’autre en plein air ?',
    topic: 'La plante', theme: 'plant', difficulty: 'accessible',
    answer: 'Le vent',
    acceptedAnswers: ['vent', 'du vent', 'air', 'l’air', 'par l’air', 'le courant d’air', 'un courant d’air', 'les courants d’air', 'courants d’air', 'l’air en mouvement', 'air en mouvement', 'le souffle du vent', 'par le vent', 'c’est le vent', 'pollinisation par le vent', 'la pollinisation par le vent'],
    distractors: ['Les abeilles', 'La pluie', 'Les oiseaux'],
    explanation: 'Le pollen du chanvre est surtout transporté par le vent. Des grains emportés par l’air peuvent ainsi atteindre d’autres fleurs.',
    sourceUrl: hempBiology, articleId: 'ref-diversite-chanvre',
  },
  {
    id: 'qs-02',
    prompt: 'Une première racine sort de la graine. Quel nom donne-t-on à cette étape du développement ?',
    topic: 'La plante', theme: 'plant', difficulty: 'accessible',
    answer: 'La germination',
    acceptedAnswers: ['germination', 'germination de la graine', 'la germination de la graine', 'la graine germe', 'elle germe', 'germer', 'le début de la germination'],
    distractors: ['La levée', 'La maturation', 'La floraison'],
    explanation: 'La sortie de la première racine est un signe visible de germination. On parle de levée quand la jeune pousse apparaît au-dessus du sol.',
    sourceUrl: 'https://www.dictionnaire-academie.fr/article/A9G0643', articleId: 'ref-diversite-chanvre',
  },
  {
    id: 'qs-03',
    prompt: 'Le chanvre accomplit tout son cycle, de la graine aux nouvelles graines, sur une seule saison de croissance. Comment appelle-t-on ce type de plante ?',
    topic: 'La plante', theme: 'plant', difficulty: 'accessible',
    answer: 'Une plante annuelle',
    acceptedAnswers: ['annuelle', 'une annuelle', 'plante annuelle', 'annuel', 'plante à cycle annuel', 'une plante à cycle annuel', 'elle est annuelle', 'c’est une plante annuelle'],
    distractors: ['Une plante bisannuelle', 'Une plante vivace', 'Une plante persistante'],
    explanation: 'Une annuelle complète son cycle en une saison. Une bisannuelle en a généralement besoin de deux et une vivace vit plusieurs années.',
    sourceUrl: hempBiology, articleId: 'ref-diversite-chanvre',
  },
  {
    id: 'qs-04',
    prompt: 'Quelle partie du chanvre fournit les fibres longues que l’on peut filer pour fabriquer du tissu ?',
    topic: 'Fibres et textiles', theme: 'materials', difficulty: 'accessible',
    answer: 'La tige',
    acceptedAnswers: ['tige', 'les tiges', 'tiges', 'la tige du chanvre', 'les tiges du chanvre', 'l’écorce de la tige', 'écorce de la tige', 'la partie externe de la tige', 'la périphérie de la tige', 'autour de la tige', 'l’écorce', 'écorce', 'le liber', 'liber'],
    distractors: ['Les feuilles', 'Les racines', 'Les graines'],
    explanation: 'Les longues fibres textiles se trouvent vers l’extérieur de la tige. Le centre est plus ligneux, c’est-à-dire qu’il ressemble davantage à du bois.',
    sourceUrl: `${hempProducts}#page=2`, articleId: 'ref-fibres-chanvre',
  },
  {
    id: 'qs-05',
    prompt: 'À l’atelier, on transforme des fibres de chanvre en un fil continu. Comment s’appelle cette opération textile ?',
    topic: 'Fibres et textiles', theme: 'materials', difficulty: 'accessible',
    answer: 'Le filage',
    acceptedAnswers: ['filage', 'filage du chanvre', 'le filage du chanvre', 'filer', 'filer le chanvre', 'la filature', 'filature', 'filature du chanvre', 'la filature du chanvre'],
    distractors: ['Le tissage', 'Le cardage', 'Le tricotage'],
    explanation: 'Le filage réunit les fibres pour former du fil. Le tissage vient plus tard et entrecroise des fils pour obtenir un tissu.',
    sourceUrl: 'https://www.dictionnaire-academie.fr/article/A9F0741', articleId: 'formation-fibres-cordage',
  },
  {
    id: 'qs-06',
    prompt: 'Dans un sac en toile de chanvre, des fils en travers passent dessus puis dessous les fils tendus dans la longueur. Comment s’appelle ce procédé de fabrication ?',
    topic: 'Fibres et textiles', theme: 'materials', difficulty: 'accessible',
    answer: 'Le tissage',
    acceptedAnswers: ['tissage', 'tisser', 'le tissage des fils', 'le tissage de la toile', 'tissage du chanvre', 'le tissage du chanvre', 'entrecroisement des fils', 'l’entrecroisement des fils', 'tissage en armure toile', 'le tissage en armure toile'],
    distractors: ['Le tricotage', 'Le feutrage', 'La couture'],
    explanation: 'Le tissage croise des fils dans deux directions pour former la toile. Au tricot, les fils forment des boucles liées entre elles.',
    sourceUrl: 'https://www.dictionnaire-academie.fr/article/A9T1287', articleId: 'ref-fibres-chanvre',
  },
  {
    id: 'qs-07',
    prompt: 'Quel produit liquide et gras obtient-on en pressant des graines de chanvre ?',
    topic: 'Graines et cuisine', theme: 'food', difficulty: 'accessible',
    answer: 'De l’huile de chanvre',
    acceptedAnswers: ['huile', 'l’huile', 'de l’huile', 'une huile', 'huile de chanvre', 'l’huile de chanvre', 'huile végétale', 'de l’huile végétale', 'huile de graines de chanvre', 'l’huile de graines de chanvre', 'de l’huile de graines de chanvre', 'huile de chènevis', 'l’huile de chènevis', 'de l’huile de chènevis'],
    distractors: ['Une boisson au chanvre', 'Un sirop', 'Un vinaigre'],
    explanation: 'La pression libère l’huile contenue dans les graines. Elle laisse aussi un résidu solide appelé tourteau.',
    sourceUrl: `${hempProducts}#page=3`, articleId: 'ref-graines-chanvre',
  },
  {
    id: 'qs-08',
    prompt: 'Quand un sachet indique « graines de chanvre décortiquées », quelle partie a été retirée ?',
    topic: 'Graines et cuisine', theme: 'food', difficulty: 'accessible',
    answer: 'La coque',
    acceptedAnswers: ['coque', 'les coques', 'coques', 'la coque de la graine', 'l’enveloppe', 'enveloppe', 'l’enveloppe dure', 'l’enveloppe extérieure', 'enveloppe extérieure', 'l’enveloppe de la graine', 'la peau', 'la peau extérieure', 'la peau de la graine', 'l’écale', 'écale', 'la coquille', 'coquille', 'le péricarpe', 'péricarpe'],
    distractors: ['L’amande', 'L’huile', 'L’embryon'],
    explanation: 'Le décorticage retire l’enveloppe externe et laisse l’amande. Le pressage est une autre opération, qui extrait de l’huile.',
    sourceUrl: `${hempProducts}#page=3`, articleId: 'ref-graines-chanvre',
  },
];

const frenchAccents = 'àâäçéèêëîïôöùûüÿ’';
const plainFrench = "aaaceeeeiioouuuy'";

export function normalizeKqSchoolQualificationAnswer(value: string): string {
  return value.normalize('NFC').toLowerCase()
    .replace(/[àâäçéèêëîïôöùûüÿ’]/g, (character) => plainFrench[frenchAccents.indexOf(character)])
    .replace(/[\t\n\v\f\r \u00A0\u202F]+/g, ' ')
    .replace(/^ +| +$/g, '')
    .replace(/[.!?]+$/, '')
    .replace(/ +$/, '');
}

export function isKqSchoolQualificationAnswerCorrect(question: KqSchoolQualificationQuestion, value: string): boolean {
  const normalized = normalizeKqSchoolQualificationAnswer(value);
  return normalized !== '' && [question.answer, ...question.acceptedAnswers].some(
    candidate => normalizeKqSchoolQualificationAnswer(candidate) === normalized,
  );
}
