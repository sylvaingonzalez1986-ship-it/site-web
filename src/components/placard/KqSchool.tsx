"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft } from 'lucide-react';
import type { KqSchoolSnapshot } from '@/lib/kanab-quest-school';
import type { KqSchoolSource } from '@/lib/kanab-quest-school-content';
import { formatKqCash } from '@/lib/kanab-quest-equipment';
import { getKqStaffReconnectHref } from '@/lib/kanab-quest-staff-reauth';
import { resolveKqSchoolSection, type KqSchoolSection } from '@/lib/kanab-quest-school-navigation';
import { KqSchoolHome, schoolDestinations } from './KqSchoolHome';
import { KqQuizzShowScene } from './KqQuizzShowScene';
import retro from '../contest/ArenaRetro.module.css';
import styles from './KqSchool.module.css';

const Tournament = dynamic(() => import('./KqSchoolTournament').then(module => module.KqSchoolTournament), { ssr: false, loading: () => <KqGameLoading>Ouverture du tournoi…</KqGameLoading> });
const Reference = dynamic(() => import('./KqCannabisReference').then(module => module.KqCannabisReference), { ssr: false, loading: () => <KqGameLoading>Ouverture de l’encyclopédie…</KqGameLoading> });
const Rankings = dynamic(() => import('./KqSchoolRankings').then(module => module.KqSchoolRankings), { ssr: false, loading: () => <KqGameLoading>Ouverture du classement…</KqGameLoading> });
export type { KqSchoolSection } from '@/lib/kanab-quest-school-navigation';
/** Retained for archived components, which are no longer mounted by the school. */
export function SchoolSources({ sources }: { sources: readonly KqSchoolSource[] }) {
  return <details><summary>Sources</summary><ul className={styles.sources}>{sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> — {source.organization}.</li>)}</ul></details>;
}
export function KqSchool({ initialSection, initialModuleId, initialPassageId, onSectionChange, onExit, hasHallReturn = false, libraryOnly = false }: {
  initialSection?: KqSchoolSection | 'quiz' | 'workshops'; initialModuleId?: string; initialPassageId?: string;
  onSectionChange: (section: KqSchoolSection, moduleId?: string, passageId?: string) => void;
  onOpenBuddy: (buddyCode: string, moduleId: string, passageId?: string) => void;
  onExit: () => void;
  hasHallReturn?: boolean;
  libraryOnly?: boolean;
}) {
  const [snapshot, setSnapshot] = useState<KqSchoolSnapshot | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [reconnectHref, setReconnectHref] = useState('');
  const requestedSection = resolveKqSchoolSection(initialSection, initialModuleId, initialPassageId);
  const section = libraryOnly && requestedSection !== "learn" ? "home" : requestedSection;
  const chapterTitle = useRef<HTMLSpanElement>(null);
  const previousSection = useRef(section);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (previousSection.current === section) return;
    const previous = previousSection.current;
    previousSection.current = section;
    const school = chapterTitle.current?.parentElement;
    const target = section === 'home' ? school?.querySelector<HTMLElement>(`[data-school-destination="${previous}"]`) : chapterTitle.current;
    (target ?? chapterTitle.current)?.focus({ preventScroll: true });
    (school?.closest('[data-village-activity-panel]') ?? window).scrollTo({ top: 0, behavior: 'instant' });
  }, [section]);
  const load = useCallback(async () => {
    request.current?.abort();
    setLoading(true); setError('');
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
    request.current = controller;
    try {
      const response = await fetch('/api/arena/placard/school', { cache: 'no-store', signal: controller.signal });
      const payload = await response.json();
      if (request.current !== controller) return;
      if (response.status === 401) setReconnectHref(getKqStaffReconnectHref(window.location));
      if (!response.ok) throw new Error(payload.error || 'La connexion à l’École est momentanément indisponible.');
      setReconnectHref(''); setSnapshot(payload as KqSchoolSnapshot);
    } catch (cause) {
      if (request.current === controller) setError(cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'Connexion interrompue. Réessaie pour retrouver ta partie.');
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (libraryOnly) return;
    void load();
    return () => { request.current?.abort(); request.current = null; };
  }, [load, libraryOnly]);
  const navigate = (next: KqSchoolSection, moduleId?: string, passageId?: string) => onSectionChange(next, moduleId, passageId);
  if (libraryOnly) return <div className={styles.school} data-school data-school-library-only>
    <span ref={chapterTitle} id="school-chapter-title" tabIndex={-1} className={styles.screenReaderOnly}>
      {section === "home" ? "La bibliothèque" : "Encyclopédie du chanvre"}
    </span>
    {section === "home" ? <>
      <KqQuizzShowScene mode="library" onChoose={destination => { if (destination === "learn") navigate("learn"); }} />
      <nav className={styles.tabs} aria-label="Bibliothèque">
        <button type="button" className={retro.sectionSign} data-school-destination="learn" onClick={() => navigate("learn")}>Rechercher dans l’encyclopédie</button>
      </nav>
    </> : <>
      <nav className={styles.tabs} aria-label="Bibliothèque">
        <button type="button" className={styles.hallReturn} onClick={() => navigate("home")} data-school-home-return><ArrowLeft size={16} aria-hidden />La bibliothèque</button>
      </nav>
      <Reference moduleId={initialModuleId} passageId={initialPassageId} onOpen={(module, passage) => navigate("learn", module, passage)} onHome={() => navigate("learn")} />
    </>}
  </div>;
  return <div className={styles.school} data-school>
    <span ref={chapterTitle} id="school-chapter-title" tabIndex={-1} className={styles.screenReaderOnly}>{section === 'home' ? 'École' : section === 'learn' ? 'Encyclopédie du chanvre' : section === 'ranking' ? 'Classement de QuizzShow' : 'Tournoi du chanvre'}</span>
    {section !== 'home' ? <nav className={styles.tabs} aria-label="Les espaces de l’École">
      {!hasHallReturn ? <button type="button" className={styles.hallReturn} onClick={() => navigate('home')} data-school-home-return><ArrowLeft size={16} aria-hidden/>La salle</button> : null}
      {schoolDestinations.map(({ id, title, icon: Icon }) => id === section
        ? <span key={id} className={retro.sectionSign} data-school-nav-section={id} aria-current="page"><Icon size={17} aria-hidden/>{title}</span>
        : <button type="button" key={id} className={retro.sectionSign} data-school-switch={id} data-school-nav-section={id} onClick={() => navigate(id)}><Icon size={17} aria-hidden/>{title}</button>)}
    </nav> : null}
    {error ? <div className={styles.error} role="alert"><p>{error}</p><button type="button" disabled={loading} onClick={() => void load()}>Réessayer la connexion</button></div> : null}
    {reconnectHref ? <a className={styles.buttonLink} href={reconnectHref}>Se reconnecter et reprendre</a> : null}
    {section === 'home' ? <KqSchoolHome onChoose={navigate}/> : section === 'learn' ? <Reference moduleId={initialModuleId} passageId={initialPassageId} onOpen={(module, passage) => navigate('learn', module, passage)} onHome={() => navigate('learn')}/>
      : error && !snapshot ? null
      : section === 'ranking' ? loading && !snapshot ? <KqGameLoading>Connexion au classement…</KqGameLoading> : <Rankings ownerId={snapshot?.ownerId} onTournament={() => navigate('tournament')}/>
      : loading && !snapshot ? <KqGameLoading>Lecture de l’ancienne partie…</KqGameLoading> : <><p>Le QuizShow n’accepte plus de nouvelles inscriptions. Une partie déjà engagée reste consultable ici.</p><Tournament key={'tournament:'+(snapshot?.ownerId || 'guest')} ownerId={snapshot?.ownerId} onEncyclopedia={() => navigate('learn')} onOpen={(module, passage) => navigate('learn', module, passage)} onExit={onExit}/></>}
    {snapshot && snapshot.totalPaidCents > 0 ? <details><summary>Mes gains déjà reçus</summary><p>{formatKqCash(snapshot.totalPaidCents)} déjà versés.</p></details> : null}
  </div>;
}
