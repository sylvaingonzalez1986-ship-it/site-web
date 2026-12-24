import { KQ_NOTEBOOK_PRACTICE_PROOF, notebookPracticeProofKey } from "./kq-notebook-practice";

/** Fictional learning only. No account reward, inventory, posting or game writes. */
export const KQ_NOTEBOOK_LEARNING_ROUTE = "/arene/carnet/apprendre";
export const KQ_NOTEBOOK_LEARNING_PRACTICE_ROUTE = "/arene/carnet/regular?learn=notebook&retour=apprendre";
export const KQ_NOTEBOOK_LEARNING_CHANGED = "kq:loic:notebook-learning-changed";
export const notebookLearningKey = (owner: string) => `kq:loic:notebook-learning:v1:${encodeURIComponent(owner)}`;

export const LEARNING_FAMILIES = [
  { id: "citrus", label: "Agrumes", examples: "Citron, orange, pamplemousse", clue: "Le texte d’exemple évoque un zeste de citron." },
  { id: "floral", label: "Floral", examples: "Rose, violette, jasmin", clue: "Le texte d’exemple évoque des pétales de rose." },
  { id: "woody", label: "Boisé", examples: "Cèdre, écorce, bois sec", clue: "Le texte d’exemple évoque une planche de cèdre." },
  { id: "herbal", label: "Herbacé", examples: "Persil, herbe fraîche, thym", clue: "Le texte d’exemple évoque de l’herbe fraîche." },
  { id: "sweet_gourmand", label: "Sucré / gourmand", examples: "Vanille, caramel, miel", clue: "Le texte d’exemple évoque du caramel." },
] as const;
export type LearningFamily = typeof LEARNING_FAMILIES[number]["id"];

// Profiles describe written imaginary cards, not samples, products or test results.
export const LEARNING_PROFILES = [
  { id: "fiction-a", label: "Fiche A", description: "Le texte évoque surtout le zeste d’orange, puis une touche de rose. Intensité annoncée : marquée." },
  { id: "fiction-b", label: "Fiche B", description: "Le texte évoque surtout le cèdre, puis un peu d’herbe fraîche. Intensité annoncée : légère." },
  { id: "fiction-c", label: "Fiche C", description: "Le texte évoque le plus le caramel, puis le zeste de citron. Intensité annoncée : moyenne." },
] as const;
export type LearningProfileId = typeof LEARNING_PROFILES[number]["id"];
export const LEARNING_STRENGTHS = [
  { id: "light", label: "Légère" }, { id: "medium", label: "Moyenne" }, { id: "strong", label: "Marquée" },
] as const;
export type LearningStrength = typeof LEARNING_STRENGTHS[number]["id"];
export type LearningProfile = { dominant?: LearningFamily; secondary?: LearningFamily; strength?: LearningStrength };

type QuizQuestion = { id: string; prompt: string; options: readonly [string,string,string]; correct: 0|1|2; explanation: string };
// Pedagogical questions reference the fictional examples/labels above and the
// existing formation practice "Lire une odeur". These are not product analyses.
export const LEARNING_QUIZ: readonly QuizQuestion[] = [
  { id:"q-zest", prompt:"À quelle famille appartient notre exemple « zeste » ?", options:["Floral","Agrumes","Boisé"], correct:1, explanation:"Le zeste d’orange ou de citron figure dans la fiche Agrumes." },
  { id:"q-cedar", prompt:"Le texte cite le cèdre. Quel mot le résume ?", options:["Boisé","Herbacé","Gourmand"], correct:0, explanation:"Le cèdre est l’exemple de la famille Boisé." },
  { id:"q-rose", prompt:"Une fiche parle de pétales de rose. Quelle famille ?", options:["Agrumes","Boisé","Floral"], correct:2, explanation:"La rose figure dans la fiche Floral." },
  { id:"q-grass", prompt:"« Herbe fraîche » correspond à quelle fiche ?", options:["Sucré / gourmand","Herbacé","Floral"], correct:1, explanation:"L’herbe fraîche figure dans la fiche Herbacé." },
  { id:"q-caramel", prompt:"Notre exemple « caramel » se range où ?", options:["Sucré / gourmand","Agrumes","Boisé"], correct:0, explanation:"Le caramel figure dans la fiche Sucré / gourmand." },
  { id:"q-both", prompt:"Une note cite orange et rose. Comment la décrire ?", options:["Avec l’intensité seule","En supprimant la seconde note","Agrumes et floral"], correct:2, explanation:"Les deux familles décrites peuvent être notées séparément." },
  { id:"q-strength", prompt:"Deux fiches notent Agrumes. L’une indique « légère », l’autre « marquée ». Qu’est-ce qui diffère explicitement ?", options:["La famille aromatique","L’intensité annoncée","La qualité chimique"], correct:1, explanation:"Les deux fiches donnent la même famille. Seul le degré d’intensité indiqué change." },
  { id:"q-unknown", prompt:"Un mot ne te rappelle aucune famille. Que faire ?", options:["Noter l’incertitude","Inventer une famille","Prétendre reconnaître un produit réel"], correct:0, explanation:"Une description peut rester incertaine ; le Carnet n’exige pas d’inventer." },
  { id:"q-fiction", prompt:"Que représentent les fiches A, B et C ici ?", options:["Des analyses de laboratoire","De vraies notes de clients","Des descriptions fictives"], correct:2, explanation:"Les trois fiches sont écrites pour apprendre, sans échantillon ni avis réel." },
  { id:"q-measure", prompt:"Une odeur écrite suffit-elle pour déduire une teneur mesurée ?", options:["Oui si le mot est précis","Non : il faut une mesure distincte","Oui si deux familles sont citées"], correct:1, explanation:"Le Carnet décrit une perception. Une mesure analytique répond à une autre question." },
  { id:"q-compare", prompt:"Pour comparer A et B, quelles informations utiliser dans cet exercice ?", options:["Les familles et intensités écrites","Le nom supposé d’une variété","Un achat"], correct:0, explanation:"Les cartes fictives fournissent des critères explicites, sans autre information." },
  { id:"q-intensity", prompt:"La fiche A dit « marquée ». Que permet d’affirmer ce mot ici ?", options:["Que le produit est meilleur","Que la note est un dosage","Que l’intensité annoncée est marquée"], correct:2, explanation:"Un degré d’intensité décrit l’intensité, pas une qualité ou une composition." },
  { id:"q-primary", prompt:"La fiche B évoque surtout le cèdre, puis l’herbe fraîche. Quelle est la dominante du texte ?", options:["Herbacée","Boisée","Sucrée"], correct:1, explanation:"« Surtout le cèdre » indique la dominante du texte de la fiche B." },
  { id:"q-secondary", prompt:"La fiche C mentionne surtout le caramel puis le citron. Quelle note est secondaire ?", options:["Agrumes","Gourmande","Florale"], correct:0, explanation:"Le citron est mentionné après la note dominante : c’est la note secondaire ici." },
];

type Answers = Record<string, number>;
type QuizReceipt = { attempt: number; answers: Answers };
type LearningState = {
  version: 1;
  ownerId: string;
  read: LearningFamily[];
  recognized: Partial<Record<LearningFamily, LearningFamily>>;
  profiles: Partial<Record<LearningProfileId, LearningProfile>>;
  compared: boolean;
  quiz: QuizReceipt & { submitted: boolean };
  bestQuiz: QuizReceipt | null;
};

export type NotebookLearningStage = { id: string; title: string; done: boolean; current: number; target: number };
export type NotebookLearningProgress = { available: boolean; stages: NotebookLearningStage[]; count: number; total: 6 };
type NotebookLearningStorage = Pick<Storage, "getItem" | "setItem">;
export type NotebookLearningReading = {
  state: LearningState;
  progress: NotebookLearningProgress;
  available: boolean;
  practiceDone: boolean;
};

const stageDefinitions = [
  {id:"families",title:"Les familles",target:3},
  {id:"practice",title:"Mon premier carnet",target:1},
  {id:"recognition",title:"La mémoire des arômes",target:5},
  {id:"comparison",title:"Le comparateur",target:4},
  {id:"quiz",title:"Le quiz",target:8},
  {id:"complete",title:"Parcours accompli",target:5},
] as const;

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isFamily = (value: unknown): value is LearningFamily => LEARNING_FAMILIES.some(f => f.id === value);
const isProfileId = (value: unknown): value is LearningProfileId => LEARNING_PROFILES.some(p => p.id === value);
const isStrength = (value: unknown): value is LearningStrength => LEARNING_STRENGTHS.some(s => s.id === value);
const isAttempt = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000;
const empty = (ownerId: string): LearningState => ({version:1,ownerId,read:[],recognized:{},profiles:{},compared:false,quiz:{attempt:0,answers:{},submitted:false},bestQuiz:null});

export function learningQuizQuestions(attempt: number) {
  const offset = (attempt * 3) % LEARNING_QUIZ.length;
  return Array.from({length:10},(_,i)=>LEARNING_QUIZ[(offset+i)%LEARNING_QUIZ.length]);
}

export function learningQuizScore(receipt: QuizReceipt): number | null {
  if (!isAttempt(receipt.attempt)) return null;
  const questions = learningQuizQuestions(receipt.attempt);
  if (Object.keys(receipt.answers).length !== questions.length ||
    questions.some(q => !Number.isInteger(receipt.answers[q.id]) || receipt.answers[q.id] < 0 || receipt.answers[q.id] >= q.options.length)) return null;
  return questions.filter(q => receipt.answers[q.id] === q.correct).length;
}

export function isProfileComplete(profile?: LearningProfile): boolean {
  return !!profile && isFamily(profile.dominant) && isFamily(profile.secondary) &&
    profile.dominant !== profile.secondary && isStrength(profile.strength);
}

function parseAnswers(value: unknown, attempt: number): Answers | null {
  if (!isObject(value)) return null;
  const expected = new Set(learningQuizQuestions(attempt).map(q=>q.id));
  const result: Answers = {};
  for (const [id,answer] of Object.entries(value)) {
    if (!expected.has(id) || typeof answer !== "number" || !Number.isInteger(answer) || answer < 0 || answer > 2) return null;
    result[id] = answer;
  }
  return result;
}

function parseState(raw: string | null, ownerId: string): LearningState | null {
  if (raw === null) return empty(ownerId);
  if (raw.length > 16_384) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!isObject(value) || value.version !== 1 || value.ownerId !== ownerId || !Array.isArray(value.read) ||
    !value.read.every(isFamily) || !isObject(value.recognized) || !isObject(value.profiles) ||
    typeof value.compared !== "boolean" || !isObject(value.quiz) ||
    !isAttempt(value.quiz.attempt) || typeof value.quiz.submitted !== "boolean") return null;
  const recognized: LearningState["recognized"] = {};
  for (const [id,answer] of Object.entries(value.recognized)) {
    if (!isFamily(id) || !isFamily(answer)) return null;
    recognized[id] = answer;
  }
  const profiles: LearningState["profiles"] = {};
  for (const [id,profile] of Object.entries(value.profiles)) {
    if (!isProfileId(id) || !isObject(profile)) return null;
    const {dominant, secondary, strength} = profile;
    if ((dominant !== undefined && !isFamily(dominant)) || (secondary !== undefined && !isFamily(secondary)) ||
      (strength !== undefined && !isStrength(strength))) return null;
    profiles[id] = {dominant,secondary,strength};
  }
  const answers = parseAnswers(value.quiz.answers,value.quiz.attempt);
  if (!answers) return null;
  const quiz = {attempt:value.quiz.attempt, answers, submitted:value.quiz.submitted};
  if (quiz.submitted && learningQuizScore(quiz) === null) return null;
  let bestQuiz: QuizReceipt | null = null;
  if (value.bestQuiz !== null) {
    if (!isObject(value.bestQuiz) || !isAttempt(value.bestQuiz.attempt) || value.bestQuiz.attempt > quiz.attempt) return null;
    const bestAnswers = parseAnswers(value.bestQuiz.answers,value.bestQuiz.attempt);
    if (!bestAnswers) return null;
    bestQuiz = {attempt:value.bestQuiz.attempt, answers:bestAnswers};
    if (learningQuizScore(bestQuiz) === null) return null;
  }
  // Submitted receipts must agree with the recorded best result. Never treat a
  // boolean or stale count as proof of the quiz threshold.
  if (quiz.submitted && (!bestQuiz || learningQuizScore(bestQuiz)! < learningQuizScore(quiz)!)) return null;
  const compared = value.compared && LEARNING_PROFILES.every(p=>isProfileComplete(profiles[p.id]));
  return {version:1,ownerId,read:[...new Set(value.read)],recognized,profiles,compared,quiz,bestQuiz};
}

function deriveProgress(state: LearningState, practiceDone: boolean, available: boolean): NotebookLearningProgress {
  const profilesDone = LEARNING_PROFILES.filter(p=>isProfileComplete(state.profiles[p.id])).length;
  const allCompared = profilesDone === LEARNING_PROFILES.length && state.compared;
  const correctRecognition = LEARNING_FAMILIES.filter(f=>state.recognized[f.id] === f.id).length;
  const best = state.bestQuiz ? learningQuizScore(state.bestQuiz) ?? 0 : 0;
  const amounts = [Math.min(state.read.length,3),Number(practiceDone),correctRecognition,profilesDone+Number(allCompared),Math.min(8,best)];
  amounts.push(amounts.filter((count,i)=>count>=stageDefinitions[i].target).length);
  const stages = stageDefinitions.map((definition,i)=>({...definition,current:amounts[i],done:amounts[i]>=definition.target}));
  return {available,stages,count:stages.filter(s=>s.done).length,total:6};
}

function browserStorage(): NotebookLearningStorage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; }
  catch { return null; }
}

export function readNotebookLearning(ownerId: string, storage: NotebookLearningStorage | null = browserStorage()): NotebookLearningReading {
  const fallback = empty(ownerId);
  if (ownerId.length > 200 || !ownerId || !storage) return {state:fallback,practiceDone:false,progress:deriveProgress(fallback,false,false),available:false};
  try {
    const practiceDone = storage.getItem(notebookPracticeProofKey(ownerId)) === KQ_NOTEBOOK_PRACTICE_PROOF;
    const state = parseState(storage.getItem(notebookLearningKey(ownerId)),ownerId);
    if (!state) return {state:fallback,practiceDone,progress:deriveProgress(fallback,practiceDone,false),available:false};
    return {state,practiceDone,progress:deriveProgress(state,practiceDone,true),available:true};
  } catch {
    return {state:fallback,practiceDone:false,progress:deriveProgress(fallback,false,false),available:false};
  }
}

export function readNotebookLearningProgress(ownerId: string, storage?: NotebookLearningStorage | null): NotebookLearningProgress {
  return readNotebookLearning(ownerId,storage).progress;
}

export type NotebookLearningAction =
  | {type:"read"; family:LearningFamily}
  | {type:"recognize"; family:LearningFamily; answer:LearningFamily}
  | {type:"profile"; id:LearningProfileId; field:"dominant"|"secondary"|"strength"; value:string}
  | {type:"compare"}
  | {type:"quiz-answer"; id:string; answer:number}
  | {type:"quiz-submit"}
  | {type:"quiz-restart"};

function reduce(state: LearningState, action: NotebookLearningAction): LearningState {
  switch (action.type) {
  case "read":
    return isFamily(action.family) && !state.read.includes(action.family) ? {...state,read:[...state.read,action.family]} : state;
  case "recognize":
    return isFamily(action.family) && isFamily(action.answer) &&
      state.recognized[action.family] !== action.family ?
      {...state,recognized:{...state.recognized,[action.family]:action.answer}} : state;
  case "profile": {
    if (!isProfileId(action.id)) return state;
    const old = state.profiles[action.id] ?? {};
    const value = action.value === "" ? undefined : action.value;
    if ((action.field === "strength" && value !== undefined && !isStrength(value)) ||
      ((action.field === "dominant" || action.field === "secondary") && value !== undefined && !isFamily(value)) ||
      !["dominant","secondary","strength"].includes(action.field) || old[action.field] === value) return state;
    return {...state,profiles:{...state.profiles,[action.id]:{...old,[action.field]:value}},compared:false};
  }
  case "compare":
    return LEARNING_PROFILES.every(p=>isProfileComplete(state.profiles[p.id])) && !state.compared ? {...state,compared:true} : state;
  case "quiz-answer": {
    const q = learningQuizQuestions(state.quiz.attempt).find(question=>question.id===action.id);
    if (!q || state.quiz.submitted || !Number.isInteger(action.answer) || action.answer < 0 || action.answer >= q.options.length) return state;
    return {...state,quiz:{...state.quiz,answers:{...state.quiz.answers,[action.id]:action.answer}}};
  }
  case "quiz-submit": {
    if (state.quiz.submitted) return state;
    const {attempt,answers} = state.quiz;
    const score = learningQuizScore({attempt,answers});
    if (score === null) return state;
    const best = state.bestQuiz ? learningQuizScore(state.bestQuiz) ?? -1 : -1;
    return {...state,quiz:{attempt,answers,submitted:true},bestQuiz:score>=best?{attempt,answers}:state.bestQuiz};
  }
  case "quiz-restart":
    return state.quiz.submitted && state.quiz.attempt<1_000_000 ?
      {...state,quiz:{attempt:state.quiz.attempt+1,answers:{},submitted:false}} : state;
  default:
    return state;
  }
}

/** Re-read the scoped state on every action to keep another tab's evidence. */
export function applyNotebookLearningAction(ownerId: string, action: NotebookLearningAction, storage: NotebookLearningStorage | null = browserStorage()): NotebookLearningReading {
  const reading = readNotebookLearning(ownerId,storage);
  if (!reading.available || !storage) return reading;
  const state = reduce(reading.state,action);
  if (state === reading.state) return reading;
  try { storage.setItem(notebookLearningKey(ownerId),JSON.stringify(state)); }
  catch { return {...reading,available:false,progress:{...reading.progress,available:false}}; }
  return readNotebookLearning(ownerId,storage);
}
