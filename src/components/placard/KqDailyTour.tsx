"use client";
import Image from "next/image";
import { ArrowRight, Bell, BellOff, X } from "lucide-react";
import { KqPrintedArt } from "./KqPrintedArt";
import { useKqLanguage } from "./KqLanguage";
import { dailyCultureActionKey, dailyCultureCopy, type DailyTourAction } from "@/lib/kq-daily-tour";
import styles from "./KqDailyTour.module.css";

function describe(action: DailyTourAction, lang:"fr"|"en") {
  const en=lang==="en";
  if (action.kind === "culture") {
    const copy = dailyCultureCopy(action.culture, lang);
    return {
      art: "warehouse" as const, tone: "gold", eyebrow: en?"Action required":"Action requise",
      title: copy.title, detail: [copy.zone, copy.deadline].filter(Boolean).join(" · "),
      button: copy.button,
    };
  }
  if (action.kind === "lot") return {
    art: "harvest" as const, tone: action.exposed ? "gold" : "teal", eyebrow: action.exposed ? en?"To protect":"À protéger" : action.matured ? en?"In storage":"Dans ton stockage" : en?"Ready to sell":"Prêt à vendre",
    title: action.exposed ? en?"Storage to check":"Rangement à vérifier" : action.matured ? en?"Curing complete":"Affinage terminé" : en?"Batch available":"Lot disponible",
    detail: action.count + (en?" batch":" lot") + (action.count === 1?"":"s") + (action.exposed ? en?" without confirmed storage":" sans rangement confirmé" : action.matured ? en?" to view":" à consulter" : en?" ready to sell":action.count === 1 ? " prêt à vendre" : " prêts à vendre"), button: action.exposed || action.matured ? en?"My harvests":"Mes récoltes" : en?"Sell":"Vendre",
  };
  if(action.result){
    const result=action.result;
    const date=new Intl.DateTimeFormat(en?"en-GB":"fr-FR",{timeZone:"UTC",day:"numeric",month:"short"}).format(new Date(result.day+"T12:00:00Z"));
    return {art:"arena" as const,tone:"blue",eyebrow:(en?"Closed · ":"Clôture · ")+date,
      title:result.rank===null&&result.protected?(en?"Result to discover":"Résultat à découvrir"):result.rank===null?(en?"Entry closed":"Dépôt clos"):(en?"Your arena result":"Ton résultat d’Arène"),
      detail: result.rank===null&&result.protected?(en?"Suspense kept.":"Surprise gardée."):result.rank===null?(en?"No ranked duel":"Aucune confrontation classée"):"#"+result.rank+" · "+result.points.toLocaleString(en?"en-GB":"fr-FR")+" pts",
      button:result.rank===null?(en?"Details":"Détails"):(en?"Results":"Résultats")};
  }
  return { art: "arena" as const, tone: "blue", eyebrow: en?"9 pm rendezvous":"Rendez-vous de 21 h", title: en?"Today’s Arena":"L’Arène du jour", detail: en?"Open · Paris time":"Partie ouverte · heure de Paris", button: en?"Play":"Jouer" };
}

export function KqDailyTour({ actions, partial, onAction, onLater, onPlayArena, reminders, onReminders, resultsStatus, onRetryResults }: {
  actions: DailyTourAction[]; partial: boolean; onAction: (action: DailyTourAction) => void; onLater: () => void;
  onPlayArena:()=>void; reminders:boolean; onReminders:(enabled:boolean)=>void;
  resultsStatus?:"loading"|"confirmed"|"unavailable";onRetryResults?:()=>void;
}) {
  const {lang}=useKqLanguage();
  const en=lang==="en";
  return <section className={styles.panel} aria-labelledby="daily-tour-heading" data-kq-daily-tour>
    <header className={styles.head}>
      <Image src="/placard/tutorial/sylvain-culture-v1.webp" alt="" width={72} height={72} unoptimized />
      <div><h2 id="daily-tour-heading">{en?"Hello, grower!":"Bonjour, chanvrier !"}</h2><p>{en?"Your daily round, prepared by Loïc.":"Ton tour du jour, préparé par Loïc."}</p></div>
      <button type="button" className={styles.close} aria-label={en?"Close my daily round":"Fermer mon tour du jour"} onClick={onLater}><X aria-hidden="true" size={20} /></button>
    </header>
    <div className={styles.tasks}>
      {actions.map(action => { const task = describe(action,lang); const result=action.kind==="arena"?action.result:undefined;return <article className={styles.task} data-daily-action={action.kind} data-tone={task.tone} data-daily-result={result?(result.rank===null?(result.protected?"protected":"unranked"):"ranked"):undefined} key={action.kind}>
        <KqPrintedArt kind={task.art} variant="destination" sizes="56px" />
        <div className={styles.copy}><small>{task.eyebrow}</small><h3>{task.title}</h3><span>{task.detail}</span></div>
        {result&&action.kind==="arena"&&action.currentOpen?<div className={styles.arenaActions}>
          <button type="button" data-tour-result onClick={()=>onAction(action)}>{task.button}<ArrowRight aria-hidden="true" size={15}/></button>
          <button type="button" data-tour-play aria-label={en?"Play or resume today’s Arena":"Jouer ou reprendre l’Arène du jour"} onClick={onPlayArena}>{en?"Play":"Jouer"}<ArrowRight aria-hidden="true" size={15}/></button>
        </div>:<button type="button" data-tour-result={result?true:undefined} data-daily-culture-target={action.kind === "culture" ? action.culture.runId : undefined} onClick={() => onAction(action)}>{task.button}<ArrowRight aria-hidden="true" size={15}/></button>}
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
