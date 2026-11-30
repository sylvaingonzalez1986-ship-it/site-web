import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { createKqSchoolQuestionPlan, type KqSchoolChallengePlan } from './kanab-quest-school-challenge-server';
import { KQ_TOURNAMENT_QUALIFICATION_FORMATS, KQ_TOURNAMENT_QUALIFICATION_VERSION, KQ_TOURNAMENT_VERSION } from './kanab-quest-school-tournament';
import { HEMP_QUIZ_BANK_REVISION } from './kanab-quest-hemp-quiz-meta';
import { KQ_SCHOOL_QUALIFICATION_QUESTIONS, KQ_SCHOOL_QUALIFICATION_VERSION, normalizeKqSchoolQualificationAnswer } from './kanab-quest-school-qualification-bank';

export type KqSchoolTournamentPlan = KqSchoolChallengePlan;

/** Shared questions within a tournament; a fresh private draw for each tournament. */
export function createKqSchoolTournamentPlan(seed: string = randomUUID()): KqSchoolTournamentPlan {
  const plan = createKqSchoolQuestionPlan(seed, 3);
  return {
    contentVersion: KQ_TOURNAMENT_VERSION,
    questions: plan.questions.map(({question, answer}) => ({
      question: { ...question, bankRevision: HEMP_QUIZ_BANK_REVISION }, answer,
    })),
  };
}

/** Four independent seat draws. Options and accepted solutions stay in the private room plan. */
export function createKqSchoolQuizShowPlan(seed: string = randomUUID()) {
  const rank = (key: string) => createHash('sha256').update(`${seed}\n${key}`).digest('hex');
  const byTheme = new Map<string, (typeof KQ_SCHOOL_QUALIFICATION_QUESTIONS)[number][]>();
  for (const entry of [...KQ_SCHOOL_QUALIFICATION_QUESTIONS].sort((a, b) => rank(a.id).localeCompare(rank(b.id)))) {
    const items = byTheme.get(entry.theme) ?? [];
    items.push(entry);
    byTheme.set(entry.theme, items);
  }
  const qualification = Array.from({ length: 4 }, () => {
    const pair = [...byTheme.values()].filter(items => items.length).sort((a, b) => b.length - a.length).slice(0, 2);
    if (pair.length !== 2) throw new Error('[tournament] incomplete qualification bank');
    return pair.map(items => {
      const item = items.shift()!;
      const choices = [item.answer, ...item.distractors].map((choice, index) => ({ choice, index }));
      const options = choices.sort((a, b) => rank(`${item.id}:${a.index}`).localeCompare(rank(`${item.id}:${b.index}`)))
        .map(({ choice, index }, position) => ({ id: String.fromCharCode(97 + position), text: choice, index }));
      return {
        question: { id: item.id, prompt: item.prompt, theme: item.topic, bankRevision: KQ_SCHOOL_QUALIFICATION_VERSION },
        options: options.map(({ id, text }) => ({ id, text })),
        duoIds: options.filter(option => option.index < 2).map(option => option.id),
        answer: {
          correctOptionId: options.find(option => option.index === 0)!.id, answer: item.answer,
          acceptedAnswers: [...new Set([item.answer, ...item.acceptedAnswers].map(normalizeKqSchoolQualificationAnswer))],
          explanation: item.explanation, sourceUrl: item.sourceUrl,
        },
      };
    }).sort((a, b) => rank(`order:${a.question.id}`).localeCompare(rank(`order:${b.question.id}`)));
  }).sort((a, b) => rank(`seat:${a.map(item => item.question.id).join(':')}`)
    .localeCompare(rank(`seat:${b.map(item => item.question.id).join(':')}`)));
  return { ...createKqSchoolTournamentPlan(seed), contentVersion: KQ_TOURNAMENT_QUALIFICATION_VERSION,
    qualification, qualificationFormats: KQ_TOURNAMENT_QUALIFICATION_FORMATS };
}
