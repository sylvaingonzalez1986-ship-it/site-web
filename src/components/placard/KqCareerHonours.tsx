"use client";

import { useEffect, useRef, useState } from "react";
import type { ChanvrierProfile } from "@/lib/arena-chanvrier";
import type { ChanvrierCareerSnapshot } from "@/lib/chanvrier-career";
import { ACHIEVEMENTS, type ChanvrierProgress } from "@/lib/chanvrier-progress";
import { careerMemories, careerStep, kqGradeName, promotionCheck, validCareer } from "@/lib/kq-career-honours";
import s from "./KqCareerHonours.module.css";

export function KqCareerCrest({ level }: { level: number }) {
  return <svg className={s.crest} viewBox="0 0 52 60" aria-hidden="true">
    <path d="M2 5 26 1 50 5v26Q48 48 26 58 4 48 2 31Z" fill="#16342c" />
    <path d="M5 8 26 4 47 8v22Q45 46 26 54 7 46 5 30Z" fill={level >= 8 ? "#f5be4a" : "#f7e4b7"} />
    <path d="M8 11 26 7 44 11v18Q42 43 26 50 10 43 8 29Z" fill={level >= 5 ? "#075a50" : "#264439"}/>
    <path d="M26 34Q21 23 26 11 31 23 26 34M25 34Q16 30 14 18 23 24 25 34M27 34Q36 30 38 18 29 24 27 34M25 35Q17 36 11 29 19 29 25 35M27 35Q35 36 41 29 33 29 27 35M25 34H27L26 42Z" fill="#fff1d2"/>
    {Array.from({ length: level }, (_, index) => <circle key={index} cx={index < 5 ? 7 : 45} cy={13 + index % 5 * 4} r="1.5" fill="#aa5a20" />)}
  </svg>;
}

type VillageProps = {
  career?: ChanvrierCareerSnapshot | null;
  ownerId?: string | null;
  profile?: ChanvrierProfile | null;
  progress?: ChanvrierProgress | null;
  onOpenShop?: (code?: string) => void;
};

export function KqCareerVillage(props: VillageProps) {
  const career = props.career ?? props.progress?.career;
  if (!validCareer(career)) return null;
  return <CareerSign key={props.ownerId ?? "anonymous"} {...props} career={career} />;
}

function CareerSign({ career, ownerId, profile, progress, onOpenShop }: VillageProps & { career: ChanvrierCareerSnapshot }) {
  const [promotion, setPromotion] = useState<number | null>(null);
  const [sign, setSign] = useState("");
  const [failed, setFailed] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const key = ownerId ? "kq:grade:v1:" + encodeURIComponent(ownerId) : null;
  const { level } = career;
  const grade = kqGradeName(level, profile?.gender);
  const step = careerStep(career);
  const title = ACHIEVEMENTS.find(item => item.code === progress?.showcase.title)?.title;
  const pinned = progress?.showcase.badges.slice(0, 3).map(id => progress.badges.find(b => b.id === id && b.awardedAt)?.label).filter(Boolean);
  useEffect(() => {
    if (!key) return;
    const frame = requestAnimationFrame(() => {
      try {
        const check = promotionCheck(localStorage.getItem(key), level);
        localStorage.setItem(key, check.record);
        if (check.announce) setPromotion(level);
        setSign(localStorage.getItem(key + ":sign")?.slice(0, 24) ?? "");
      } catch { setFailed(true); }
    });
    return () => cancelAnimationFrame(frame);
  }, [key, level]);
  function dismiss() {
    setPromotion(null);
    if (details.current) details.current.open = false;
    heading.current?.focus({ preventScroll: true });
  }
  function visit() {
    dismiss();
    onOpenShop?.(step.code);
  }
  return <div className={s.village} data-career-village={level}>
    <details ref={details}>
      <summary ref={heading}><KqCareerCrest level={level} /><span><b>{grade}</b> · Niv. {level}{level >= 9 && sign && <small>{sign}</small>}</span></summary>
      <div className={s.info}>
        {title && <strong>{title}</strong>}
        {!!pinned?.length && <p>{pinned.join(" · ")}</p>}
        <p>{career.xp.toLocaleString("fr-FR")} XP métier{career.nextLevel && <> · encore {career.xpToNextLevel} avant {kqGradeName(career.nextLevel, profile?.gender)}</>}</p>
        <p>{step.detail}</p>
        {level !== 9 && onOpenShop && <button type="button" onClick={visit}>{step.action}</button>}
        {level >= 9 && key && <form onSubmit={event => {
          event.preventDefault();
          const name = input.current?.value.trim().slice(0, 24) ?? "";
          try {
            localStorage.setItem(key + ":sign", name);
            setSign(name); setFailed(false); dismiss();
          } catch { setFailed(true); }
        }}>
          <label>Enseigne sur cet appareil<input ref={input} key={sign} maxLength={24} defaultValue={sign} placeholder="Nom de ma grange" /></label>
          <button type="submit">Enregistrer</button>
          {failed && <small role="alert">Stockage indisponible : enseigne non enregistrée.</small>}
        </form>}
      </div>
    </details>
    {promotion === level && <div role="status" className={s.promotion}>
      <KqCareerCrest level={level} />
      <strong>Loïc : « La grange prend de l’allure ! »</strong>
      <p>Nouveau grade : {grade}. {step.detail}</p>
      {level === 9 ? <button type="button" onClick={() => {
        setPromotion(null);
        if (details.current) details.current.open = true;
        input.current?.focus();
      }}>{step.action}</button> : onOpenShop && <button type="button" onClick={visit}>{step.action}</button>}
      <button type="button" onClick={dismiss}>Fermer</button>
    </div>}
  </div>;
}

export function KqCareerMemories({ progress }: { progress: Pick<ChanvrierProgress, "missions" | "metrics" | "career"> }) {
  const entries = careerMemories(progress);
  const earned = entries.filter(entry => entry.earned);
  return <details className={s.memories} data-career-memories>
    <summary>Souvenirs de ferme · {earned.length} sur {entries.length}
      {earned.length > 0 && <small>{earned.map(entry => entry.title).join(" · ")}</small>}
    </summary>
    <p>Exploits honorifiques. Ils ne comptent pas pour les packs.</p>
    <ol>{entries.map(entry => <li key={entry.id} data-earned={entry.earned}>
      <b>{entry.title}</b><span>{entry.value === null ? "Non vérifié" : entry.earned ? "✓ Acquis" : Math.min(entry.value, entry.target) + " / " + entry.target + " " + entry.unit}</span>
      <small>{entry.condition}</small>
    </li>)}</ol>
  </details>;
}
