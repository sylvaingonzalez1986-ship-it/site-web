"use client";
import Image from "next/image";
import type { Ref } from "react";
import { ArrowRight, Bell, BellOff } from "lucide-react";
import { KqGestureArt } from "./KqGestureArt";
import { dailyGesture } from "./kq-next-gesture";
import { useKqLanguage } from "./KqLanguage";
import { dailyCultureActionKey, dailyCultureCopy, type DailyTourAction } from "@/lib/kq-daily-tour";
import styles from "./KqDailyTour.module.css";

function describe(action: DailyTourAction, lang:"fr"|"en") {
  const en=lang==="en";
  if (action.kind === "culture") {
    const copy = dailyCultureCopy(action.culture, lang);
    return {
      tone: "gold", eyebrow: en?"Action required":"Action requise",
      title: copy.title, detail: [copy.zone, copy.deadline].filter(Boolean).join(" · "),
      button: copy.button,
    };
  }
  if (action.kind === "lot") return {
    tone: action.exposed ? "gold" : "teal", eyebrow: action.exposed ? en?"To protect":"À protéger" : action.matured ? en?"In storage":"Dans ton stockage" : en?"Ready to sell":"Prêt à vendre",
    title: action.exposed ? en?"Storage to check":"Rangement à vérifier" : action.matured ? en?"Curing complete":"Affinage terminé"
      : en ? action.count + (action.count === 1 ? " batch to sell" : " batches to sell") : action.count + (action.count === 1 ? " lot à vendre" : " lots à vendre"),
    detail: action.exposed || action.matured ? action.count + (en?" batch":" lot") + (action.count === 1?"":"s") + (action.exposed ? en?" without confirmed storage":" sans rangement confirmé" : en?" to view":" à consulter") : "",
    button: action.exposed || action.matured ? en?"My harvests":"Mes récoltes" : en?"View batches":"Voir les lots",
  };
  if(action.result){
    const result=action.result;
    const date=new Intl.DateTimeFormat(en?"en-GB":"fr-FR",{timeZone:"UTC",day:"numeric",month:"short"}).format(new Date(result.day+"T12:00:00Z"));
    return {tone:"blue",eyebrow:(en?"Closed · ":"Clôture · ")+date,
      title:result.rank===null&&result.protected?(en?"Result to discover":"Résultat à découvrir"):result.rank===null?(en?"Entry closed":"Dépôt clos"):(en?"Your arena result":"Ton résultat d’Arène"),
      detail: result.rank===null&&result.protected?(en?"Suspense kept.":"Résultat masqué."):result.rank===null?(en?"No ranked duel":"Aucune confrontation classée"):"#"+result.rank+" · "+result.points.toLocaleString(en?"en-GB":"fr-FR")+" pts",
      button:result.rank===null?(en?"Details":"Détails"):(en?"Results":"Résultats")};
  }
  return { tone: "blue", eyebrow: "", title: en?"Today’s Arena":"L’Arène du jour", detail: en?"Open · 9 pm Paris time":"Ouverte · 21 h (Paris)", button: en?"Play":"Jouer" };
}

export function KqDailyTour({ actions, priority, headingRef, partial, onAction, onLater, onPlayArena, reminders, onReminders, resultsStatus, onRetryResults }: {
  headingRef?: Ref<HTMLHeadingElement>;
  priority?: { key: string; kind: string; title: string; detail: string; label: string };
  actions: DailyTourAction[]; partial: boolean; onAction: (action: DailyTourAction) => void; onLater: () => void;
  onPlayArena:()=>void; reminders:boolean; onReminders:(enabled:boolean)=>void;
  resultsStatus?:"loading"|"confirmed"|"unavailable";onRetryResults?:()=>void;
}) {
  const {lang}=useKqLanguage();
  const en=lang==="en";
  const ordered = priority ? [...actions].sort((a,b) => Number(b.key === priority.key) - Number(a.key === priority.key)) : actions;
  return <section className={styles.panel} aria-labelledby="daily-tour-heading" data-kq-daily-tour>
    <header className={styles.head}>
      <Image src="/placard/tutorial/sylvain-culture-v1.webp" alt="" width={72} height={72} unoptimized />
      <h2 id="daily-tour-heading" ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{priority ? en ? "Start here" : "À faire maintenant" : en ? "My daily round" : "Mon tour du jour"}</h2>
    </header>
    <div className={styles.tasks}>
      {ordered.map(action => {
        const task = describe(action,lang);
        const result = action.kind === "arena" ? action.result : undefined;
        const main = action.key === priority?.key ? priority : undefined;
        const detail = main && !en ? main.detail : task.detail;
        return <article className={styles.task} data-daily-action={action.kind} data-tone={main ? "gold" : task.tone === "gold" ? "paper" : task.tone}
          data-placard-next-action={main ? true : undefined} data-priority={main?.kind}
          data-daily-result={result?(result.rank===null?(result.protected?"protected":"unranked"):"ranked"):undefined} key={action.kind}>
        <KqGestureArt kind={dailyGesture(action)} size={52} />
        <div className={styles.copy}>{!main && task.eyebrow && (action.kind !== "lot" || action.exposed) && <small>{task.eyebrow}</small>}
          <h3>{main && !en ? main.title : task.title}</h3>
          {detail && <span>{detail}</span>}</div>
        {result&&action.kind==="arena"&&action.currentOpen?<div className={styles.arenaActions}>
          <button type="button" data-tour-result onClick={()=>onAction(action)}>{task.button}<ArrowRight aria-hidden="true" size={15}/></button>
          <button type="button" data-tour-play aria-label={en?"Play or resume today’s Arena":"Jouer ou reprendre l’Arène du jour"} onClick={onPlayArena}>{en?"Play":"Jouer"}<ArrowRight aria-hidden="true" size={15}/></button>
        </div>:<button type="button" data-tour-result={result?true:undefined} data-daily-culture-target={action.kind === "culture" ? action.culture.runId : undefined} onClick={() => onAction(action)}>{main && !en ? main.label : task.button}<ArrowRight aria-hidden="true" size={15}/></button>}
        {action.kind === "culture" && action.cultures.length > 1 && <details className={styles.otherCultures} data-daily-other-cultures>
          <summary>{en ? "Other crops to check" : "Autres cultures à traiter"} ({action.cultures.length - 1})</summary>
          {action.cultures.slice(1).map(culture => {
            const copy = dailyCultureCopy(culture, lang);
            return <div key={dailyCultureActionKey(culture)} className={styles.otherCulture}>
              <div className={styles.copy}><h3>{copy.title}</h3><span>{[copy.zone, copy.deadline].filter(Boolean).join(" · ")}</span></div>
              <button type="button" data-daily-culture-target={culture.runId} onClick={() => onAction({ ...action, culture })}>{copy.button}<ArrowRight aria-hidden="true" size={15}/></button>
            </div>;
          })}
        </details>}
      </article>; })}
      {!actions.length && <p className={styles.empty}>{partial ? en?"Activities still need checking.":"Les activités restent à vérifier." : en?"No confirmed action at the moment.":"Aucune action confirmée pour le moment."}</p>}
    </div>
    {resultsStatus==="unavailable"&&onRetryResults&&<div className={styles.resultNotice} data-tour-results-unavailable><small>{en?"Arena results not confirmed.":"Résultats de l’Arène à vérifier."}</small><button type="button" onClick={onRetryResults}>{en?"Refresh":"Actualiser"}</button></div>}
    {partial && <p className={styles.notice} role="status">{en?"Partial overview: some activities still need checking.":"Suivi partiel : certaines activités restent à vérifier."}</p>}
    <footer><button type="button" className={styles.later} onClick={onLater}>{en?"Later":"Plus tard"}</button><label className={styles.reminder} title={en?"Automatic reminders in this game on this browser only.":"Rappels automatiques dans le jeu sur ce navigateur uniquement."}>{reminders?<Bell aria-hidden="true" size={17}/>:<BellOff aria-hidden="true" size={17}/>}<span>{en?"In-game reminders":"Rappels en jeu"}</span><input type="checkbox" checked={reminders} onChange={event=>onReminders(event.target.checked)} data-tour-reminders aria-label={en?"Automatic in-game reminders":"Rappels automatiques en jeu"} /></label></footer>
    <span className="sr-only">{en?"Actions remain in your neighborhood even if reminders are disabled.":"Les actions restent dans ton quartier même si les rappels sont désactivés."}</span>
  </section>;
}
