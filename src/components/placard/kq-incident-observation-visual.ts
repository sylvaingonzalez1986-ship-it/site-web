// Match individual public sentences, never the order or combination of signs.
// The age of a leaf is not a location on the plant.
const signs = {
  "Certaines marques restent visibles même lorsque les feuilles retrouvent de la tenue.": ["Marques", "marks"],
  "Certaines pointes brunissent.": ["Pointes brunes", "tip"],
  "De fins fils se voient près des feuilles les plus touchées.": ["Fils fins", "web"],
  "De nouvelles plaques poudreuses s’étendent sur des feuilles voisines.": ["Extension", "dust"],
  "De petites marques apparaissent sur du feuillage ancien.": ["Marques", "marks"],
  "De petites parties des feuilles jeunes s’abîment.": ["Dégâts", "marks"],
  "De petites traces claires accrochent la lumière.": ["Traces claires", "streak"],
  "De petits moucherons sombres restent près du substrat.": ["Moucherons", "flies", "soil"],
  "De petits points se rassemblent sous certaines feuilles.": ["Points groupés", "dots"],
  "Des dépôts clairs apparaissent en surface et les pointes sèchent.": ["Dépôts", "deposit"],
  "Des feuilles s’affaissent alors que la motte est encore humide.": ["Affaissement", "droop"],
  "Des insectes minces et mobiles se cachent près des replis.": ["Insectes fins", "slender"],
  "Des plages claires se dessinent sur les feuilles du bas.": ["Plages claires", "patch", "lower"],
  "Des stries argentées sont ponctuées de petites taches sombres.": ["Stries", "stripes"],
  "La pousse devient irrégulière sur les extrémités, pas seulement sur les feuilles du bas.": ["Irrégularité", "bent"],
  "La pousse ralentit et la motte reste humide.": ["Motte humide", "wet", "soil"],
  "La pousse ralentit et les jeunes racines portent des traces de dégâts.": ["Racines", "roots", "soil"],
  "La pousse ralentit et les nouvelles feuilles restent plus vertes que celles du bas.": ["Pousse lente", "slow"],
  "Le feuillage qui vient de sortir se déforme.": ["Déformation", "bent"],
  "Le flétrissement persiste malgré un substrat encore humide.": ["Flétrissement", "droop"],
  "Le jaunissement accompagne un ralentissement net de la pousse.": ["Jaunissement", "yellow"],
  "Le jaunissement est assez uniforme sur les feuilles anciennes.": ["Jaune uni", "yellow"],
  "Le réseau de nervures contraste de plus en plus avec les zones claires.": ["Contraste", "contrast"],
  "Les bordures atteintes sèchent avant le milieu des feuilles.": ["Bords secs", "dry"],
  "Les dernières feuilles ouvertes éclaircissent.": ["Feuilles pâles", "pale"],
  "Les feuilles du bas pâlissent.": ["Bas pâle", "pale", "lower"],
  "Les feuilles perdent de leur tenue par moments.": ["Tenue faible", "droop"],
  "Les jeunes feuilles pâlissent nettement tandis que les feuilles du bas restent plus vertes.": ["Jeunes pâles", "pale"],
  "Les marques ont un aspect poudreux en surface.": ["Poudre", "powder"],
  "Les marques progressent depuis le bord vers l’intérieur des feuilles.": ["Vers le centre", "inward"],
  "Les marques s’étendent sur les feuilles âgées, sans traces de passage d’insectes.": ["Extension", "spread"],
  "Les nervures restent plus vertes sur le feuillage jeune.": ["Nervures vertes", "veins"],
  "Les nervures restent vertes sur le feuillage ancien.": ["Nervures vertes", "veins"],
  "Les nouvelles feuilles les plus touchées se recroquevillent.": ["Repli", "curl"],
  "Les nouvelles pousses avancent moins vite.": ["Pousse lente", "slow"],
  "Les parties les plus exposées s’affaissent d’abord.": ["Affaissement", "droop"],
  "Même après l’entretien, le motif irrégulier persiste sur les nouvelles feuilles.": ["Motif durable", "marks"],
  "Plusieurs feuilles récentes sont déformées et la pousse garde du retard.": ["Déformation", "bent"],
  "Quelques feuilles âgées se décolorent aux bords.": ["Bords pâles", "edge"],
  "Quelques marques claires apparaissent sur les feuilles.": ["Marques claires", "patch"],
  "Sous les feuilles marquées, des points minuscules se déplacent.": ["Points mobiles", "moving"],
  "Sous les feuilles, les insectes se tiennent en groupes avec des traces collantes.": ["Insectes", "group"],
  "Une feuille présente de très fines ponctuations claires.": ["Points clairs", "specks"],
  "Une pousse se développe de façon irrégulière.": ["Pousse inégale", "bent"],
  "À la surface du bac, de petites larves pâles à tête sombre sont visibles.": ["Larves", "larvae", "soil"],
} as const;

export type ClueDrawing = (typeof signs)[keyof typeof signs][1];

export function observationClue(sentence: string, index: number) {
  if (!Object.hasOwn(signs, sentence)) return { label: `Signe ${index + 1}`, drawing: null, zone: null };
  const [label, drawing, zone] = signs[sentence as keyof typeof signs];
  return { label, drawing, zone };
}
