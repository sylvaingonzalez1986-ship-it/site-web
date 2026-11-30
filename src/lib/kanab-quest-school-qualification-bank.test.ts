import { describe, expect, it } from 'vitest';
import {
  isKqSchoolQualificationAnswerCorrect,
  KQ_SCHOOL_QUALIFICATION_QUESTIONS,
  normalizeKqSchoolQualificationAnswer,
} from './kanab-quest-school-qualification-bank';

const cases = {
  'qs-01': { accept: '  UN COURANT D’AIR ! ', reject: ['la pression de l’air', 'le vent et la pluie', 'pas le vent'] },
  'qs-02': { accept: 'La graine germe.', reject: ['germe', 'la germination ou la levée', 'la levée'] },
  'qs-03': { accept: 'Une plante à cycle annuel', reject: ['pas annuelle', 'biannuelle', 'une plante vivace'] },
  'qs-04': { accept: '  L’ECORCE\u202f DE LA TIGE  ', reject: ['le bois du centre', 'la tige ou la feuille', 'la tigelle'] },
  'qs-05': { accept: 'La filature', reject: ['le tissage', 'le fil', 'le défilage'] },
  'qs-06': { accept: 'Le tissage de la toile', reject: ['le tissu', 'le tressage', 'tissage ou couture'] },
  'qs-07': { accept: "DE L'HUILE DE CHENEVIS.", reject: ['huile de lin', 'huile ou sirop', 'huile essentielle de chanvre'] },
  'qs-08': { accept: 'Le PERICARPE', reject: ['l’amande', 'la coque et l’amande', 'le cotylédon'] },
};

describe('banque de qualification du Quiz Show', () => {
  it('maintient trois thèmes et des identifiants privés stables et uniques', () => {
    expect(new Set(KQ_SCHOOL_QUALIFICATION_QUESTIONS.map(question => question.theme)).size).toBe(3);
    expect(KQ_SCHOOL_QUALIFICATION_QUESTIONS.map(question => question.id).sort()).toEqual(Object.keys(cases).sort());
  });

  it.each(KQ_SCHOOL_QUALIFICATION_QUESTIONS)('corrige exactement une des quatre propositions et les variantes pour $id', question => {
    expect(question.distractors).toHaveLength(3);
    const choices = [question.answer, ...question.distractors];
    expect(new Set(choices.map(normalizeKqSchoolQualificationAnswer)).size).toBe(4);
    expect(choices.filter(choice => isKqSchoolQualificationAnswerCorrect(question, choice))).toEqual([question.answer]);
    const { accept, reject } = cases[question.id as keyof typeof cases];
    for (const value of [accept, ...question.acceptedAnswers]) {
      expect(isKqSchoolQualificationAnswerCorrect(question, value), value).toBe(true);
    }
    for (const value of [...reject, '', ' ! ']) {
      expect(isKqSchoolQualificationAnswerCorrect(question, value), value).toBe(false);
    }
    expect(new URL(question.sourceUrl).protocol).toBe('https:');
  });

  it('normalise la forme en préservant les signes qui changent le sens', () => {
    expect(normalizeKqSchoolQualificationAnswer('  À   L’ENCRE !  ')).toBe("a l'encre");
    expect(normalizeKqSchoolQualificationAnswer(' -2,5\u00a0mg. ')).toBe('-2,5 mg');
    expect(normalizeKqSchoolQualificationAnswer('CBD/THC')).toBe('cbd/thc');
    expect(normalizeKqSchoolQualificationAnswer('Vent, pluie')).toBe('vent, pluie');
    expect(normalizeKqSchoolQualificationAnswer('pas le vent')).toBe('pas le vent');
  });
});
