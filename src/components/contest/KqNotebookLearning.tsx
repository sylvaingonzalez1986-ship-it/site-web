"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight } from "lucide-react";
import {
  applyNotebookLearningAction, isProfileComplete, KQ_NOTEBOOK_LEARNING_CHANGED, KQ_NOTEBOOK_LEARNING_PRACTICE_ROUTE,
  LEARNING_FAMILIES, LEARNING_PROFILES, LEARNING_STRENGTHS, learningQuizQuestions,
  learningQuizScore, notebookLearningKey, readNotebookLearning,
  type LearningFamily, type NotebookLearningAction, type NotebookLearningReading,
} from "@/lib/kq-notebook-learning";
import { KQ_NOTEBOOK_PRACTICED, notebookPracticeProofKey } from "@/lib/kq-notebook-practice";
import { KqChapterHeading } from "@/components/placard/KqChapterHeading";
import { KqProgressMeter } from "@/components/placard/KqVisuals";
import { ContestNotebookIllustration } from "./ContestNotebookIllustration";
import "@/components/placard/kq-estran.css";
import "@/components/placard/kq-typography.css";
import styles from "./KqNotebookLearning.module.css";

const compactLabels = ["Fiches","Essai","Reconnaître","Comparer","Quiz","Bilan"];
const familyLabel = (id?: string) => LEARNING_FAMILIES.find(f=>f.id===id)?.label ?? "Non renseignée";

export function KqNotebookLearning({ownerId, practiceAvailable=true}: {ownerId:string;practiceAvailable?:boolean}) {
  const [reading,setReading] = useState<NotebookLearningReading|null>(null);
  const [chosen,setChosen] = useState<number|null>(null);
  const [openFamily,setOpenFamily] = useState<LearningFamily|null>(null);
  const [quizIndex,setQuizIndex] = useState<number|null>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const refresh = () => setReading(readNotebookLearning(ownerId));
    refresh();
    const storage = (event:StorageEvent) => {
      if(event.key===null || event.key===notebookLearningKey(ownerId) || event.key===notebookPracticeProofKey(ownerId)) refresh();
    };
    window.addEventListener("storage",storage);
    for(const event of ["focus","pageshow",KQ_NOTEBOOK_PRACTICED,KQ_NOTEBOOK_LEARNING_CHANGED]) window.addEventListener(event,refresh);
    return ()=>{
      window.removeEventListener("storage",storage);
      for(const event of ["focus","pageshow",KQ_NOTEBOOK_PRACTICED,KQ_NOTEBOOK_LEARNING_CHANGED]) window.removeEventListener(event,refresh);
    };
  },[ownerId]);

  const currentReading = reading?.state.ownerId === ownerId ? reading : null;
  const progress = currentReading?.progress;
  const firstIncomplete = progress?.stages.findIndex(stage=>!stage.done) ?? 0;
  const stageIndex = chosen ?? (firstIncomplete === -1 ? 5 : firstIncomplete);
  const stage = progress?.stages[stageIndex];
  const state = currentReading?.state;
  const enabled = currentReading?.available === true;
  const goTo = (index:number) => {
    setChosen(index);
    // Focus the section itself after navigation, never an arbitrary answer.
    requestAnimationFrame(()=>{
      titleRef.current?.focus({preventScroll:true});
      titleRef.current?.scrollIntoView({block:"start"});
    });
  };
  const perform = (action:NotebookLearningAction) => {
    setChosen(stageIndex);
    const next = applyNotebookLearningAction(ownerId,action);
    setReading(next);
    if(next.available) window.dispatchEvent(new CustomEvent(KQ_NOTEBOOK_LEARNING_CHANGED,{detail:{owner:ownerId}}));
  };

  const quiz = state?.quiz;
  const questions = quiz ? learningQuizQuestions(quiz.attempt) : [];
  const firstUnanswered = questions.findIndex(q=>quiz?.answers[q.id]===undefined);
  const questionIndex = quizIndex ?? (firstUnanswered===-1 ? 9 : Math.max(0,firstUnanswered));
  const question = questions[questionIndex];
  const answered = quiz ? Object.keys(quiz.answers).length : 0;
  const correct = quiz?.submitted ? learningQuizScore(quiz) : null;
  const best = state?.bestQuiz ? learningQuizScore(state.bestQuiz) : null;
  const completeProfiles = LEARNING_PROFILES.every(p=>isProfileComplete(state?.profiles[p.id]));

  return <div className={styles.desk} data-kq-skin="estran" data-kq-signage="current" data-notebook-learning>
    <div className={styles.inner}>
      <nav className={styles.returnBar} aria-label="Retour">
        <Link prefetch={false} className={styles.sign} href="/arene/placard"><ArrowLeft size={17} aria-hidden="true"/> Retour au Quartier</Link>
        <Link prefetch={false} className={styles.sign} href="/arene/carnet/regular"><BookOpen size={17} aria-hidden="true"/> Carnet</Link>
      </nav>
      <header className={styles.header}>
        <ContestNotebookIllustration decorative className={styles.art} sizes="76px"/>
        <div><h1>Apprendre avec le Carnet</h1><p>Six étapes sur des descriptions fictives.</p><small>Sans achat, avis public ni récompense.</small></div>
      </header>
      {!currentReading || !progress ? <p role="status">Lecture de ta progression sur cet appareil…</p> : <>
        {enabled ? <KqProgressMeter label="Étapes de découverte" value={progress.count} max={progress.total} valueLabel={`${progress.count} / ${progress.total}`} tone="teal"/> :
          <p role="alert" className={styles.notice}>Le stockage local est indisponible. Tu peux lire les fiches ; la progression ne peut pas être enregistrée.</p>}
        <nav className={styles.stageNav} data-kq-palette="choices" aria-label="Étapes du Carnet">
          {progress.stages.map((s,i)=><button type="button" className={styles.sign} key={s.id}
            aria-label={`Étape ${i+1} : ${s.title}${enabled&&s.done?", terminée":""}`}
            aria-current={i===stageIndex?"step":undefined} onClick={()=>goTo(i)} data-learning-stage={s.id}>
            <span className={styles.stepNumber}>{enabled&&s.done?<Check size={18} aria-hidden="true"/>:i+1}</span><span>{compactLabels[i]}</span>
          </button>)}
        </nav>

        {stage && state ? <section className={styles.sheet} aria-labelledby="learningStepTitle" data-active-stage={stage.id}>
          <div ref={titleRef} tabIndex={-1} className={styles.stepHeading}>
            <KqChapterHeading title={stage.title} titleId="learningStepTitle" compact>
              Étape {stageIndex+1} sur 6{enabled&&stage.done?" · Terminée":""}
            </KqChapterHeading>
          </div>
          {stageIndex===0 && <>
            <p>Ouvre trois fiches différentes. Elles donnent des mots à des descriptions écrites.</p>
            <div className={styles.families} data-kq-palette="families">
              {LEARNING_FAMILIES.map(f=><div key={f.id}>
                <button type="button" className={styles.sign} aria-expanded={openFamily===f.id}
                  data-learning-family={f.id} onClick={()=>{
                    setOpenFamily(openFamily===f.id?null:f.id);
                    if (enabled&&openFamily!==f.id) perform({type:"read",family:f.id});
                  }}>
                  <span>{f.label}</span>{enabled&&state.read.includes(f.id)?<Check size={18} aria-label="Lue"/>:<ChevronRight size={18} aria-hidden="true"/>}
                </button>
                {openFamily===f.id&&<p className={styles.familyInfo}><strong>Exemples :</strong> {f.examples}.</p>}
              </div>)}
            </div>
            {enabled&&<KqProgressMeter label="Fiches distinctes ouvertes" value={stage.current} max={stage.target}/>}
          </>}
          {stageIndex===1 && <>
            <div className={styles.demo}>
              <ContestNotebookIllustration decorative className={styles.demoArt} sizes="96px"/>
              <div><strong>Un essai avec Loïc</strong><p>Utilise la fiche imaginaire du Carnet. La réussite est enregistrée par l’exercice existant, sur ce navigateur.</p></div>
            </div>
            <p role="status">{currentReading.practiceDone?"Exercice terminé sur cet appareil.":practiceAvailable?"Exercice à terminer.":"Exercice momentanément indisponible."}</p>
            {practiceAvailable&&<Link prefetch={false} className={`${styles.sign} ${styles.primary}`} href={KQ_NOTEBOOK_LEARNING_PRACTICE_ROUTE} data-learning-practice>{currentReading.practiceDone?"Revoir l’exercice":"Ouvrir l’essai du Carnet"}<ArrowRight size={18} aria-hidden="true"/></Link>}
            <small>Reviens ensuite ici pour poursuivre. La fiche de démonstration n’est pas un avis réel.</small>
          </>}
          {stageIndex===2 && <>
            <p>Retrouve les cinq familles à partir des mots donnés. Tu peux réessayer après une erreur.</p>
            <div className={styles.register}>
              {LEARNING_FAMILIES.map((f,i)=>{
                const answer=state.recognized[f.id],ok=answer===f.id;
                return <div key={f.id} className={styles.row}>
                  <label htmlFor={`recognition-${i}`}>{f.clue}</label>
                  <select id={`recognition-${i}`} data-learning-recognize={f.id} value={answer??""} disabled={!enabled||ok}
                    onChange={event=>perform({type:"recognize",family:f.id,answer:event.target.value as LearningFamily})}>
                    <option value="" disabled>Choisir une famille</option>
                    {LEARNING_FAMILIES.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                  <p aria-live="polite" className={ok?styles.correct:styles.feedback}>{ok?"✓ Exact":answer?"Réessaie : compare les exemples des fiches.":""}</p>
                </div>;
              })}
            </div>
            {enabled&&<KqProgressMeter label="Familles reconnues" value={stage.current} max={stage.target}/>}
          </>}
          {stageIndex===3 && <>
            <p>Complète trois fiches fictives à partir de leur description. La comparaison s’ouvre quand elles sont toutes renseignées.</p>
            <div className={styles.register}>
              {LEARNING_PROFILES.map(p=>{
                const profile=state.profiles[p.id]??{};
                return <article className={styles.row} key={p.id} data-learning-profile={p.id}>
                  <h3>{p.label} {isProfileComplete(profile)&&enabled?"· Renseignée":""}</h3>
                  <p>{p.description}</p>
                  <div className={styles.profileFields}>
                    {(["dominant","secondary","strength"] as const).map(field=><label key={field}>
                      {field==="dominant"?"Dominante":field==="secondary"?"Note secondaire":"Intensité annoncée"}
                      <select value={profile[field]??""} disabled={!enabled} data-profile-field={field}
                        onChange={event=>perform({type:"profile",id:p.id,field,value:event.target.value})}>
                        <option value="">Choisir</option>
                        {(field==="strength"?LEARNING_STRENGTHS:LEARNING_FAMILIES).map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
                      </select>
                    </label>)}
                  </div>
                  {profile.dominant&&profile.dominant===profile.secondary&&<p className={styles.feedback}>Choisis deux familles différentes dans cette fiche.</p>}
                </article>;
              })}
            </div>
            <button type="button" className={`${styles.sign} ${styles.primary}`} data-learning-compare disabled={!enabled||!completeProfiles}
              onClick={()=>perform({type:"compare"})}>{state.compared?"Comparaison affichée":"Comparer mes trois fiches"}<ArrowRight size={18} aria-hidden="true"/></button>
            {state.compared&&completeProfiles&&<section aria-label="Comparaison des descriptions fictives" className={styles.comparison} data-learning-comparison>
              {LEARNING_PROFILES.map(p=><article key={p.id}><h3>{p.label}</h3><dl>
                <dt>Dominante</dt><dd>{familyLabel(state.profiles[p.id]?.dominant)}</dd>
                <dt>Secondaire</dt><dd>{familyLabel(state.profiles[p.id]?.secondary)}</dd>
                <dt>Intensité</dt><dd>{LEARNING_STRENGTHS.find(x=>x.id===state.profiles[p.id]?.strength)?.label}</dd>
              </dl></article>)}
              <small>Comparaison de tes réponses aux textes uniquement, pas de mesures ni de résultats produits.</small>
            </section>}
          </>}
          {stageIndex===4&&quiz&&<>
            <p>Réponds aux dix questions différentes, puis vérifie ton résultat. Huit bonnes réponses valident l’étape.</p>
            {best!==null&&<p className={styles.best}>Meilleur résultat sur cet appareil : {best}/10.</p>}
            {quiz.submitted&&correct!==null?<div className={styles.quizResult}>
              <strong className={styles.quizScore}>{correct}/10</strong>
              <p role="status">{correct>=8?"Quiz réussi !":"Pas encore huit bonnes réponses."}</p>
              <details><summary>Voir les corrections</summary>
                <ul>{questions.map(q=><li key={q.id}><strong>{quiz.answers[q.id]===q.correct?"✓":"×"} {q.prompt}</strong><p>{q.explanation}</p></li>)}</ul>
              </details>
              <button type="button" className={styles.sign} disabled={!enabled} data-learning-quiz-restart onClick={()=>{perform({type:"quiz-restart"});setQuizIndex(0);}}>Rejouer avec d’autres questions</button>
            </div>:question&&<>
              <KqProgressMeter label="Questions renseignées" value={answered} max={10}/>
              <div className={styles.question} data-question-id={question.id}>
                <small>Question {questionIndex+1} / 10</small><h3>{question.prompt}</h3>
                <div role="group" aria-label="Choisir une réponse" className={styles.options}>
                  {question.options.map((option,i)=><button type="button" className={styles.sign} key={i} data-quiz-answer={i} aria-pressed={quiz.answers[question.id]===i} disabled={!enabled}
                    onClick={()=>{setQuizIndex(questionIndex);perform({type:"quiz-answer",id:question.id,answer:i});}}>{option}</button>)}
                </div>
              </div>
              <div className={styles.quizNav}>
                <button className={styles.sign} type="button" disabled={questionIndex===0} onClick={()=>setQuizIndex(questionIndex-1)} aria-label="Question précédente"><ChevronLeft size={18} aria-hidden="true"/></button>
                <button className={styles.sign} type="button" disabled={questionIndex===9} onClick={()=>setQuizIndex(questionIndex+1)} data-learning-quiz-next>Suivante <ChevronRight size={18} aria-hidden="true"/></button>
              </div>
              <button className={`${styles.sign} ${styles.primary}`} type="button" disabled={!enabled||answered!==10} data-learning-quiz-submit onClick={()=>perform({type:"quiz-submit"})}>Vérifier mes dix réponses</button>
            </>}
          </>}
          {stageIndex===5&&<>
            <p>{enabled&&stage.done?"Bravo ! Tu as terminé les cinq activités de découverte sur cet appareil.":"Retrouve les cinq étapes encore à compléter."}</p>
            <ul className={styles.bilan}>{progress.stages.slice(0,5).map((s,i)=><li key={s.id}>
              <button className={styles.sign} type="button" onClick={()=>goTo(i)}>{s.title}<span data-game-caption>{enabled&&s.done?"✓ Terminée":"À revoir"}</span></button>
            </li>)}</ul>
            <small>Cette pratique ne crée ni point de classement, carte, monnaie, avis public ou récompense de compte.</small>
          </>}
          <div className={styles.footer}>
            {stageIndex>0&&<button type="button" className={styles.sign} onClick={()=>goTo(stageIndex-1)}><ChevronLeft size={18} aria-hidden="true"/> Précédente</button>}
            {stageIndex<5&&<button type="button" className={`${styles.sign} ${styles.primary}`} onClick={()=>goTo(stageIndex+1)}>Étape suivante <ChevronRight size={18} aria-hidden="true"/></button>}
          </div>
        </section>:null}
      </>}
    </div>
  </div>;
}
