"use client";

import { ArrowRight, Check, CircleHelp, DoorOpen, Grid2X2, PencilLine, SquareSplitHorizontal, Trophy } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { KQ_TOURNAMENT_QUALIFICATION_FORMATS, type KqTournamentCommand, type KqTournamentQualification } from '@/lib/kanab-quest-school-tournament';
import { getKqQuizShowHostLine, type KqQuizShowHostCue } from '@/lib/kq-quiz-show-host';
import { BUSINESS_IDENTITY } from '@/lib/business-identity';
import { KqProgressMeter } from './KqVisuals';
import { KqQuizShowPresenter } from './KqQuizShowPresenter';
import styles from './KqSchoolQualification.module.css';
import tournamentStyles from './KqSchoolTournament.module.css';

type Qualification = KqTournamentQualification;
type Format = NonNullable<Qualification['format']>;
type Result = Qualification['results'][number];
type QualificationAction = Extract<KqTournamentCommand, { action: `qualification_${string}` }>;
type WithoutRequest<T> = T extends QualificationAction ? Omit<T, 'roomId' | 'requestKey'> : never;
type Command = WithoutRequest<QualificationAction>;

const formats = {
  duo: { name: 'Duo', detail: '2 choix', icon: SquareSplitHorizontal },
  carre: { name: 'Carré', detail: '4 choix', icon: Grid2X2 },
  free: { name: 'Réponse libre', detail: 'Sans proposition', icon: PencilLine },
} satisfies Record<Format, { name: string; detail: string; icon: typeof PencilLine }>;

function points(value: number) {
  return `${value} point${value > 1 ? 's' : ''}`;
}

export function QualificationRule({ seats = 3 }: { seats?: number }) {
  return <p className={styles.rule}>Les {seats} meilleurs scores sur 10 passent. À égalité, on compare les bonnes réponses, puis on tire au sort. Aucun chrono.</p>;
}

function resultTitle(result: Result) {
  return result.skipped ? 'Question passée' : result.correct ? 'Bonne réponse !' : 'Réponse incorrecte';
}

function CorrectionLinks({ result }: { result: Result }) {
  const subject = encodeURIComponent(`QuizzShow · ${result.questionId} · ${result.bankRevision}`);
  return <div className={styles.correctionLinks}>
    <a href={result.sourceUrl} target="_blank" rel="noreferrer">Consulter la source</a>
    <a href={`mailto:${BUSINESS_IDENTITY.email}?subject=${subject}`}>Signaler cette question</a>
  </div>;
}

function FormatPicker({ disabled, onLock }: { disabled: boolean; onLock: (format: Format) => void }) {
  const id = useId();
  const [selected, setSelected] = useState<Format>();
  return <div className={styles.form}>
    <fieldset disabled={disabled} className={styles.fieldset}>
      <legend>Choisis ta formule</legend>
      <div className={styles.formats}>{(Object.keys(formats) as Format[]).map(format => {
        const { name, detail, icon: Icon } = formats[format];
        return <label key={format} className={styles.format} data-selected={selected === format}>
          <input type="radio" name={id} value={format} data-qualification-format={format} checked={selected === format} onChange={() => setSelected(format)} />
          <Icon size={22} aria-hidden />
          <span><strong>{name}</strong><small>{detail} · {points(KQ_TOURNAMENT_QUALIFICATION_FORMATS[format])}</small></span>
          {selected === format ? <Check size={19} aria-hidden /> : null}
        </label>;
      })}</div>
    </fieldset>
    <button type="button" className={tournamentStyles.primary} data-qualification-confirm disabled={!selected || disabled} onClick={() => selected && onLock(selected)}>
      Confirmer ma formule <ArrowRight size={18} aria-hidden />
    </button>
  </div>;
}

function AnswerForm({ format, question, disabled, onCommand }: {
  format: Format;
  question: NonNullable<Qualification['question']>;
  disabled: boolean;
  onCommand: (command: Command) => void;
}) {
  const id = useId();
  const [selected, setSelected] = useState<string>();
  const [text, setText] = useState('');
  const [validation, setValidation] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const validationButton = useRef<HTMLButtonElement>(null);
  const isFree = format === 'free';

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isFree || !viewport) return;
    const keepAnswerVisible = () => {
      const field = input.current;
      const button = validationButton.current;
      if (!field || !button || document.activeElement !== field) return;
      const scroller = field.closest<HTMLElement>('[data-village-activity-panel]');
      const stickyBottom = scroller?.querySelector('header')?.getBoundingClientRect().bottom ?? viewport.offsetTop;
      const top = Math.max(stickyBottom, viewport.offsetTop) + 8;
      const bottom = viewport.offsetTop + viewport.height - 8;
      const overlap = button.getBoundingClientRect().bottom - bottom;
      const available = field.getBoundingClientRect().top - top;
      if (overlap > 0 && available > 0) (scroller ?? window).scrollBy({ top: Math.min(overlap, available), behavior: 'instant' });
    };
    viewport.addEventListener('resize', keepAnswerVisible);
    return () => viewport.removeEventListener('resize', keepAnswerVisible);
  }, [isFree]);

  const clearValidation = () => setValidation('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    if (isFree && text.trim()) onCommand({ action: 'qualification_answer', questionId: question.id, text: text.trim() });
    else if (!isFree && selected) onCommand({ action: 'qualification_answer', questionId: question.id, optionId: selected });
    else {
      setValidation(isFree ? 'Écris ta réponse ou choisis « Je ne sais pas ».' : 'Choisis une proposition ou utilise « Je ne sais pas ».');
      input.current?.focus();
    }
  };
  return <form className={styles.form} onSubmit={submit}>
    {isFree ? <div className={styles.writtenAnswer}>
      <label htmlFor={id}>Ta réponse</label>
      <input ref={input} type="text" id={id} value={text} onChange={event => { setText(event.currentTarget.value); clearValidation(); }}
        onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}
        minLength={1} maxLength={160} autoComplete="off" autoCapitalize="sentences" spellCheck={false} enterKeyHint="go" disabled={disabled}
        aria-invalid={Boolean(validation)} aria-describedby={validation ? `${id}-error` : undefined} />
    </div> : <fieldset className={styles.fieldset} disabled={disabled} aria-describedby={validation ? `${id}-error` : undefined}>
      <legend>Choisis une réponse</legend>
      <div className={styles.choices}>
        {question.options.map((option, index) => <label className={styles.choice} data-selected={selected === option.id} key={option.id}>
          <input ref={index === 0 ? input : undefined} type="radio" name={id} checked={selected === option.id} value={option.id}
            data-qualification-answer={option.id} onChange={() => { setSelected(option.id); clearValidation(); }} />
          <span className={styles.letter} aria-hidden>{String.fromCharCode(65 + index)}</span><span>{option.text}</span>
          {selected === option.id ? <Check size={18} aria-hidden /> : null}
        </label>)}
      </div>
    </fieldset>}
    {validation ? <p className={styles.validation} role="alert" id={`${id}-error`}>{validation}</p> : null}
    <div className={styles.actions}>
      <button ref={validationButton} type="submit" className={tournamentStyles.primary} data-qualification-submit disabled={disabled}>Valider ma réponse <Check size={18} aria-hidden /></button>
      <button type="button" data-qualification-skip disabled={disabled} onClick={() => onCommand({ action: 'qualification_skip', questionId: question.id })}>Je ne sais pas <CircleHelp size={17} aria-hidden /></button>
    </div>
  </form>;
}

export function QualificationRecap({ results }: { results: Qualification['results'] }) {
  return <ol className={styles.recap}>
    {results.map((result, index) => <li key={result.questionId}>
      <div><strong>Question {index + 1} · {formats[result.format].name}</strong><span>{resultTitle(result)}</span></div>
      <strong>{points(result.points)}</strong>
      <details><summary>Revoir la correction</summary><p><strong>{result.answer}</strong></p><p>{result.explanation}</p>
        <CorrectionLinks result={result} />
      </details>
    </li>)}
  </ol>;
}

export function KqSchoolQualification({ qualification, roomId, disabled, startsIn, onCommand, onExit, onReplay }: {
  qualification: Qualification;
  roomId: string;
  disabled: boolean;
  startsIn: number;
  onCommand: (command: Command) => void;
  onExit: () => void;
  onReplay?: () => void;
}) {
  const { phase, question, format, results, position, score, maxScore, seats, qualified, readyForNextRound } = qualification;
  const title = useRef<HTMLHeadingElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const questionMetaId = useId();
  const result = results[position - 1];
  const previous = results[position - 2];
  const questionId = question?.id;
  const stage = phase === 'format' || phase === 'answer';

  useEffect(() => {
    const heading = title.current;
    if (!heading || document.hidden) return;
    heading.focus({ preventScroll: true });
    sheet.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [roomId, phase, position]);

  let cue: KqQuizShowHostCue = { kind: 'welcome' };
  if (phase === 'format' && question) cue = { kind: 'question', number: position, topic: question.theme, previousCorrect: previous?.correct };
  if (phase === 'answer' && format) cue = { kind: 'formula', formula: format };
  if (phase === 'reveal' && result) cue = { kind: 'verdict', number: position, outcome: result.skipped ? 'skipped' : result.correct ? 'correct' : 'incorrect', points: result.points, previousPoints: previous?.points };
  if (phase === 'waiting') cue = { kind: 'pending' };
  if (phase === 'summary') cue = { kind: qualified ? 'qualified' : 'eliminated' };

  const heading = phase === 'intro' ? 'Les qualifications'
    : phase === 'summary' ? qualified ? 'Tu es qualifié !' : 'Ton parcours s’arrête ici'
      : phase === 'waiting' ? 'Les autres candidats jouent encore'
        : phase === 'reveal' && result ? resultTitle(result) : question?.prompt ?? 'La question arrive';

  const questionPhase = stage || phase === 'reveal';
  const scoreLabel = `${score} / ${maxScore} points`;

  return <section className={styles.qualification} data-qualification-phase={phase} aria-labelledby={titleId}>
    <div ref={sheet} className={styles.sheet}>
      {questionPhase ? <div id={questionMetaId} className={styles.meta}>
        <strong>Question {position}/2</strong><strong className={styles.inlineScore} aria-label={`Ton score, ${scoreLabel}`}>{scoreLabel}</strong>
        {stage && question ? <span>{question.theme}</span> : null}
        {format ? <span className={styles.fixedFormat}>{formats[format].name} · {points(KQ_TOURNAMENT_QUALIFICATION_FORMATS[format])}</span> : null}
      </div> : null}
      <KqQuizShowPresenter line={getKqQuizShowHostLine(cue, roomId)} />
      <h2 ref={title} tabIndex={-1} id={titleId} aria-describedby={questionPhase ? questionMetaId : undefined}>{heading}</h2>
      {phase === 'waiting' || phase === 'summary' ? <div className={styles.score}><KqProgressMeter label="Ton score" value={score} max={maxScore} valueLabel={scoreLabel} /></div> : null}
      {phase === 'intro' ? <>
        <p>Deux questions individuelles. Pour chacune, choisis une formule après avoir lu l’énoncé.</p>
        <QualificationRule seats={seats} />
        <button type="button" className={tournamentStyles.primary} data-qualification-start disabled={disabled || startsIn > 0} onClick={() => onCommand({ action: 'qualification_start' })}>
          {startsIn > 0 ? 'Le plateau se prépare…' : 'Jouer la première question'} <ArrowRight size={18} aria-hidden />
        </button>
      </> : null}
      {phase === 'format' && questionId ? <FormatPicker key={questionId} disabled={disabled}
        onLock={format => onCommand({ action: 'qualification_lock', questionId, format })} /> : null}
      {phase === 'answer' && question && format ? <AnswerForm key={question.id} question={question} format={format} disabled={disabled} onCommand={onCommand} /> : null}
      {phase === 'reveal' && result ? <div data-tournament-reveal>
        <p className={styles.award} data-correct={result.correct}>+{points(result.points)}</p>
        {!result.correct && result.submitted ? <p>Ta réponse <strong>{result.submitted}</strong></p> : null}
        <p>Réponse attendue <strong>{result.answer}</strong></p>
        <details className={styles.correction} open><summary>Pourquoi ?</summary><p>{result.explanation}</p>
          <CorrectionLinks result={result} />
        </details>
        <button type="button" className={tournamentStyles.primary} data-qualification-next disabled={disabled}
          onClick={() => onCommand({ action: 'qualification_next', questionId: result.questionId })}>
          {position === 1 ? 'Question suivante' : 'Voir mon bilan'} <ArrowRight size={18} aria-hidden />
        </button>
      </div> : null}
      {phase === 'waiting' || phase === 'summary' ? <div data-qualification-summary>
        <QualificationRecap results={results} />
        <QualificationRule seats={seats} />
        {phase === 'waiting' ? <p role="status">Tes deux réponses sont enregistrées. Le classement sera affiché quand la salve sera terminée.</p> : null}
        {phase === 'summary' && (qualified
          ? readyForNextRound
            ? <p role="status">Ton pupitre est prêt. La demi-finale commence dès que les autres candidats qualifiés sont prêts.</p>
            : <button type="button" className={tournamentStyles.primary} data-qualification-continue disabled={disabled} onClick={() => onCommand({ action: 'qualification_continue' })}>
              Rejoindre la demi-finale <Trophy size={18} aria-hidden />
            </button>
          : <div className={styles.actions}>
            <button type="button" data-quiz-show-exit onClick={onExit}>Retour à l’Arène <DoorOpen size={18} aria-hidden /></button>
            {onReplay && <button type="button" data-tournament-join disabled={disabled} onClick={onReplay}>Rejouer <ArrowRight size={18} aria-hidden /></button>}
          </div>)}
      </div> : null}
    </div>
  </section>;
}
