'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import { useCookieConsent } from '@/components/cookies/CookieConsentProvider';
import { ARENA_RELEVE_SCENES } from '@/lib/arena-releve';
import { KqGameLoading, KqLoadingContent } from '../placard/KqGameLoading';
import { KqBetaWelcome } from '../placard/KqBetaWelcome';
import { QuarterCharacterGate } from './QuarterCharacterGate';
import styles from './ArenaGameEntry.module.css';

function IntroductionLoading() {
  return <div className={styles.loading} data-arena-introduction-loading role="status">
    <Image src={ARENA_RELEVE_SCENES.arrival} alt="" fill sizes="100vw" loading="eager" fetchPriority="high" />
    <span className={styles.loadingLabel}><KqLoadingContent>Ton accueil se prépare…</KqLoadingContent></span>
  </div>;
}

const Game = dynamic(() => import('../placard/PlacardPlayerShell').then(module => module.PlacardPlayerShell), {
  loading: () => <KqGameLoading>Ton quartier se prépare…</KqGameLoading>,
});
const subscribeHydration = () => () => undefined;
type EntryProps = { userId: string; connectionKey?: string | null; betaConnectionKey?: string | null; resetVersion?: string; roomEquipmentAdmin?: boolean };

function ReadyEntry({ userId, connectionKey, betaConnectionKey, resetVersion, roomEquipmentAdmin }: EntryProps) {
  const { showBanner } = useCookieConsent();
  if (showBanner) return <IntroductionLoading />;
  const game = <QuarterCharacterGate key={userId} ownerId={userId} gameGeneration={resetVersion} trackBetaGeneration={!roomEquipmentAdmin}>
    {!resetVersion && betaConnectionKey && <KqBetaWelcome ownerId={userId} connectionKey={betaConnectionKey} />}
    <Game key={resetVersion ?? "initial"} draftOwnerId={userId} connectionKey={connectionKey} gameGeneration={resetVersion} />
  </QuarterCharacterGate>;
  return resetVersion ? <KqBetaWelcome ownerId={userId} connectionKey={resetVersion} notice="reset">{game}</KqBetaWelcome> : game;
}

/** First arrival leads through the story and character before entering the farm. */
export function ArenaGameEntry(props: EntryProps) {
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  if (!hydrated) return <IntroductionLoading />;
  return <ReadyEntry key={props.userId} {...props} />;
}
