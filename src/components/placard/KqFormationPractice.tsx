"use client";

import { useRef, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import { HEMP_QUIZ_LEVELS, HEMP_QUIZ_TOPICS } from '@/lib/kanab-quest-hemp-quiz-meta';
import type { FormationQuestion } from '@/lib/kanab-quest-formation-practice';
import type { HistorySource } from '@/lib/kanab-quest-school-history-types';
import { KqProgressMeter } from './KqVisuals';
import school from './KqSchool.module.css';
import styles from './KqFormationPractice.module.css';

export function KqFormationPractice({ id, questions, sources, sectionHref }: {
  id: string;
  questions: readonly FormationQuestion[];
  sources: readonly HistorySource[];
  sectionHref: (id: string) => string;
}) {
  const [index, setIndex] = useState(0);
  const [option, setOption] = useState<number>();
  const [verified, setVerified] = useState(false);
  const questionHeading = useRef<HTMLLegendElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const topic = HEMP_QUIZ_TOPICS.find(topic => topic.id === question?.topicId)?.title;
  const level = HEMP_QUIZ_LEVELS.find(level => level.id === question?.level)?.label;

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (option === undefined || verified) return;
    setVerified(true);
    requestAnimationFrame(() => result.current?.focus());
  }

  function openQuestion(next: number) {
    setIndex(next);
    setOption(undefined);
    setVerified(false);
    requestAnimationFrame(() => (next === questions.length ? result.current : questionHeading.current)?.focus());
  }

  return <section id={id} className={`${school.panel} ${styles.practice}`} aria-labelledby={`${id}-title`} data-formation-practice>
    <h3 id={`${id}-title`}>S’entraîner</h3>
    <KqProgressMeter label="Questions corrigées" value={index + Number(verified)} max={questions.length} valueLabel={`${index + Number(verified)} / ${questions.length}`} />
    {question ? <>
      <p className={school.meta}>Question {index + 1} sur {questions.length} · {topic} · {level}</p>
      <form className={styles.exercise} onSubmit={verify} data-formation-question={question.id}>
        <fieldset className={school.question} disabled={verified}>
          <legend ref={questionHeading} tabIndex={-1}>{question.prompt}</legend>
          <div className={school.options}>{question.options.map((text, choice) => <label key={text} className={school.option}>
            <input type="radio" name={`${id}-option`} value={choice} checked={option === choice} onChange={() => setOption(choice)} />
            <span>{text}</span>
          </label>)}</div>
        </fieldset>
        {verified ? <>
          <section className={styles.correction} data-formation-feedback={option === question.answer ? 'correct' : 'incorrect'} aria-labelledby={`${id}-feedback-title`}>
            <h4 ref={result} id={`${id}-feedback-title`} tabIndex={-1}>{option === question.answer
              ? <><Check size={19} aria-hidden="true" />Bonne réponse</>
              : <><X size={19} aria-hidden="true" />Voici la bonne réponse</>}</h4>
            <p><strong>{question.options[question.answer]}</strong></p>
            <p>{question.explanation}</p>
            <p><a href={sectionHref(question.sectionId)}>Relire le passage</a></p>
            {sources.filter(source => question.sourceIds.includes(source.id)).map(source => <p key={source.id} className={styles.source}>
              Source · <a href={source.url} target="_blank" rel="noreferrer">{source.author} · {source.organization}</a>
            </p>)}
          </section>
          <button type="button" className={school.primary} onClick={() => openQuestion(index + 1)} data-formation-next>{index + 1 === questions.length ? 'Terminer' : 'Question suivante'}</button>
        </> : <button type="submit" className={school.primary} disabled={option === undefined} data-formation-verify>Vérifier ma réponse</button>}
      </form>
    </> : <div className={styles.exercise}>
      <h4 ref={result} tabIndex={-1}>Tu as parcouru les {questions.length} corrections.</h4>
      <button className={school.primary} type="button" onClick={() => openQuestion(0)}>Recommencer</button>
    </div>}
  </section>;
}
