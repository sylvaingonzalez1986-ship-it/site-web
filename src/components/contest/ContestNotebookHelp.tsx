'use client';

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { KQ_NOTEBOOK_PRACTICE_ENTRY, notebookPracticeGuideKey, notebookPracticeKey, readNotebookPractice } from '@/lib/kq-notebook-practice';
import { KQ_NOTEBOOK_LEARNING_ROUTE } from '@/lib/kq-notebook-learning';
import retro from './ArenaRetro.module.css';
import styles from './ArenaPlayableLesson.module.css';

const Lesson = lazy(() => import('./ArenaPlayableLesson').then(module => ({ default: module.ArenaPlayableLesson })));
const completed = () => undefined;

/** The example owns its local data; the real notebook stays in place. */
export function ContestNotebookHelp({ className, ownerId }: { className?: string; ownerId?: string | null }) {
  const owner = ownerId ?? 'anonymous';
  const router = useRouter();
  const [launchSource, setLaunchSource] = useState<'carnet'|'guide'|'learning'>('carnet');
  const [view, setView] = useState<'closed' | 'resume' | 'lesson'>('closed');
  const trigger = useRef<HTMLButtonElement>(null);
  const open = useCallback(() => {
    try {
      if (readNotebookPractice(localStorage.getItem(notebookPracticeKey(owner)), owner, KQ_NOTEBOOK_PRACTICE_ENTRY)) {
        setView('resume');
        return;
      }
      // A completed or discarded form must not leave the next exercise with
      // acknowledged hints but no marks. The separate completion proof stays.
      localStorage.removeItem(notebookPracticeGuideKey(owner));
    } catch { /* The exercise also works without storage. */ }
    setView('lesson');
  }, [owner]);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('learn') !== 'notebook') return;
    const frame = requestAnimationFrame(() => { setLaunchSource(url.searchParams.get('retour') === 'apprendre' ? 'learning' : 'guide'); open(); });
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const close = () => {
    setView('closed');
    if (launchSource !== 'carnet') {
      router.push(launchSource === 'learning' ? KQ_NOTEBOOK_LEARNING_ROUTE : '/arene/placard?guide=1');
      return;
    }
    const url = new URL(window.location.href);
    if (url.searchParams.get('learn') === 'notebook') {
      url.searchParams.delete('learn');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const exitLabel = launchSource === "learning" ? "Retour aux exercices" : launchSource === "guide" ? "Retour au guide" : "Retour au carnet";
  const restart = () => {
    try {
      localStorage.removeItem(notebookPracticeKey(owner));
      localStorage.removeItem(notebookPracticeGuideKey(owner));
    } catch { /* A fresh example is still available. */ }
    setView('lesson');
  };
  return <>
    <button ref={trigger} type="button" className={className} data-notebook-help aria-haspopup="dialog" onClick={open}>
      <CircleHelp size={20} aria-hidden="true" />Comment faire ?
    </button>
    {view !== 'closed' ? createPortal(view === 'resume'
      ? <AppDialog open dialogProps={{ "data-kq-lang-portal": true }} onClose={close} title="Mon essai du Carnet" closeLabel={exitLabel} className={retro.gameSurface}>
        <p>Ton essai fictif est enregistré sur cet appareil. Rien n’a été publié.</p>
        <div className={styles.practiceActions}>
          <button type="button" className={styles.guideReturn} onClick={() => setView('lesson')}>Reprendre mon essai</button>
          <button type="button" className={styles.guideReturn} onClick={restart}>Recommencer</button>
        </div>
      </AppDialog>
      : <Suspense fallback={<AppDialog open dialogProps={{ "data-kq-lang-portal": true }} onClose={close} title="Apprendre avec Loïc" closeLabel={exitLabel} className={retro.gameSurface}><p role="status">Loïc prépare ta fiche d’entraînement…</p></AppDialog>}>
        <Lesson lesson="notebook" onClose={close} notebookOwner={owner} notebookExitLabel={exitLabel} onCompleted={completed} />
      </Suspense>, document.body) : null}
  </>;
}
