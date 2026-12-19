"use client";

import { KqGameLoading } from "./KqGameLoading";
import Image from 'next/image';
import { createClientRequestKey } from '@/lib/client-request-key';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, Circle, Clock, Crown, Diamond, DoorOpen, LogOut, Square, Triangle, Trophy, Users, Volume2, VolumeX, X } from 'lucide-react';
import { KQ_TOURNAMENT_QUESTION_MS, KQ_TOURNAMENT_STAGES, KQ_TOURNAMENT_VERSION, parseKqSchoolTournamentCommand, type KqTournamentChampion, type KqTournamentCommand, type KqTournamentIdentity, type KqTournamentPlayer, type KqTournamentRoom, type KqTournamentSnapshot, type KqTournamentReveal } from '@/lib/kanab-quest-school-tournament';
import { getKqTournamentEntryState, formatKqTournamentOpening } from '@/lib/kanab-quest-school-entry';
import { getKqQuizShowHostLine } from '@/lib/kq-quiz-show-host';
import { KqQuizzShowScene } from './KqQuizzShowScene';
import { KqQuizShowPresenter } from './KqQuizShowPresenter';
import { KqSchoolQualification, QualificationRecap, QualificationRule } from './KqSchoolQualification';
import { KqChapterHeading } from './KqChapterHeading';
import { KqBarChart } from './KqVisuals';
import { useKqQuizShowAudio } from './useKqQuizShowAudio';
import { ChanvrierAvatar } from '../contest/ChanvrierAvatar';
import { HEMP_QUIZ_BANK_SIZE, HEMP_TOURNAMENT_LEVEL_LABELS, HEMP_QUIZ_TOPICS } from '@/lib/kanab-quest-hemp-quiz-meta';
import styles from './KqSchoolTournament.module.css';

type Props = { ownerId?: string; onEncyclopedia: () => void; onOpen: (module: string, passage: string) => void; onExit: () => void };
const endpoint = '/api/arena/placard/school/tournament';
const shapes = [Triangle, Diamond, Circle, Square];
const points = (value: number) => `${value.toLocaleString('fr-FR')} pts`;
const editionDate = (value: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(value));
const duration = (value: number) => `${(value / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} s`;
const storageKey = (owner: string) => `kq-school-tournament-pending:v1:${owner}`;
const PlayerAvatar = memo(ChanvrierAvatar, (previous, next) => previous.view === next.view && previous.className === next.className && JSON.stringify(previous.profile) === JSON.stringify(next.profile));
const profileOf = (player: KqTournamentIdentity) => player.avatar;
const isReplay = (player: KqTournamentPlayer) => player.isReplay;
const endReasons: Readonly<Record<string, string>> = {
  lobby_expired: 'Le salon a expiré avant le départ.',
  event_closed: 'Le dimanche est terminé. Ce salon n’avait pas encore démarré ; retrouve le tournoi dimanche prochain.',
  no_active_players: 'La partie s’est arrêtée : plus aucun participant n’était en jeu.',
  finalist_absent: 'Le finaliste n’était plus présent à la clôture. Le fauteuil n’a pas été attribué.',
  champion_timeout: 'Le défi du fauteuil a expiré avant son résultat.',
  champion_changed: 'Le titulaire du fauteuil a changé. Un nouveau salon permet de le défier.',
  already_champion: 'Le finaliste détient déjà le fauteuil.',
};

function restorePending(owner?: string): KqTournamentCommand | null {
  if (!owner) return null;
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey(owner)) || 'null');
    if (stored?.ownerId !== owner || stored?.version !== KQ_TOURNAMENT_VERSION) return null;
    return parseKqSchoolTournamentCommand(stored.command);
  } catch { /* The tournament also works without browser storage. */ }
  return null;
}

function savePending(owner: string, command: KqTournamentCommand | null) {
  try {
    if (command) sessionStorage.setItem(storageKey(owner), JSON.stringify({ ownerId: owner, version: KQ_TOURNAMENT_VERSION, command }));
    else sessionStorage.removeItem(storageKey(owner));
  } catch { /* A failed write never submits an extra command. */ }
}

function confirmsQualification(room: KqTournamentRoom, command: KqTournamentCommand) {
  const qualification = room.qualification;
  if (!qualification) return false;
  if (command.action === 'qualification_start') return qualification.phase !== 'intro';
  if (command.action === 'qualification_continue') return qualification.readyForNextRound || room.stage > 1;
  if (command.action === 'qualification_lock') return (qualification.question?.id === command.questionId && qualification.format === command.format)
    || qualification.results.some(result => result.questionId === command.questionId && result.format === command.format);
  if (command.action === 'qualification_next') return qualification.results.some(result => result.questionId === command.questionId)
    && (qualification.phase !== 'reveal' || qualification.results[qualification.position - 1]?.questionId !== command.questionId);
  if (command.action === 'qualification_skip') return qualification.results.some(result => result.questionId === command.questionId && result.skipped);
  if (command.action === 'qualification_answer') return qualification.results.some(result => result.questionId === command.questionId && !result.skipped);
  return false;
}

function canRetryQualification(room: KqTournamentRoom, command: KqTournamentCommand) {
  if (room.stage !== 1 || !room.qualification) return false;
  const { phase, question, results, position, qualified } = room.qualification;
  if (command.action === 'qualification_start') return phase === 'intro';
  if (command.action === 'qualification_continue') return phase === 'summary' && qualified === true && !room.qualification.readyForNextRound;
  if (command.action === 'qualification_lock') return phase === 'format' && question?.id === command.questionId;
  if (command.action === 'qualification_next') return phase === 'reveal' && results[position - 1]?.questionId === command.questionId;
  if (command.action === 'qualification_answer' || command.action === 'qualification_skip') return phase === 'answer' && question?.id === command.questionId;
  return false;
}

function Avatar({ player }: { player: KqTournamentIdentity }) {
  const [failed, setFailed] = useState(false);
  const profile = profileOf(player);
  return <span className={styles.avatar} aria-hidden>{profile ? <PlayerAvatar profile={profile} view="portrait"/> : player.avatarUrl && !failed
    ? <Image src={player.avatarUrl} alt="" width={64} height={64} unoptimized onError={() => setFailed(true)}/>
    : <span>{player.displayName.trim().slice(0, 2).toLocaleUpperCase('fr')}</span>}</span>;
}

function Contestants({ seats, room, ownerId, waiting, closed }: {
  seats: (KqTournamentPlayer | null)[]; room?: KqTournamentRoom | null; ownerId?: string; waiting: boolean; closed: boolean;
}) {
  return <ol className={styles.podiums} aria-label="Les quatre pupitres">{seats.map((player, index) => {
    const feedback = room?.status === 'reveal' ? room.reveal?.answers.find(answer => answer.userId === player?.userId) : undefined;
    const own = Boolean(player && player.userId === ownerId);
    const qualification = room?.stage === 1 ? room.qualification : null;
    let state = 'En jeu';
    if (player && qualification?.qualified !== null && qualification?.qualified !== undefined) state = player.isActive ? 'Qualifié' : 'Éliminé';
    else if (room?.status === 'complete' || room?.status === 'cancelled') state = 'Parcours terminé';
    else if (!player?.isActive) state = 'Spectateur';
    else if (room?.status === 'lobby') state = player.ready ? 'Prêt' : 'En attente';
    else if (qualification) {
      if (own && qualification.phase === 'reveal') state = 'Résultat au pupitre';
      else if (own && qualification.phase === 'waiting') state = 'Deux questions jouées';
      else if (own) state = 'À toi de jouer';
      else if (player.isBot || player.isReplay) state = 'Performance enregistrée';
      else state = 'En qualification';
    }
    else if (waiting) state = 'Prêt';
    else if (feedback) state = feedback.isCorrect ? 'Bonne réponse' : 'Réponse manquée';
    else if (room?.status === 'question') {
      if (player.answered) state = player.isReplay ? 'Performance rejouée' : 'Choix envoyé';
      else if (closed) state = 'Temps écoulé';
      else if (player.userId === ownerId) state = 'À toi de jouer';
      else state = player.isReplay ? 'Replay en cours' : 'Réfléchit…';
    }
    return <li key={index} className={styles.contestant} data-tournament-seat={index + 1} data-tournament-player={player?.userId} data-replay={player?.isReplay ?? false} data-bot={player?.isBot ?? false} data-eliminated={Boolean(player && !player.isActive)} data-own={own}>
      <span className={styles.seatNumber}><span className={styles.visuallyHidden}>Pupitre </span>{index + 1}</span>
      <div><strong>{player ? <bdi translate="no">{player.displayName}</bdi> : 'Place libre'}{own ? ' · toi' : ''}</strong>
        {player ? <>
          <span>{player.isBot ? 'Personnage simulé' : player.isReplay ? 'Replay' : player.connected ? 'En direct' : 'Hors connexion'}{player.isReplay && player.replayRecordedAt ? ` du ${new Date(player.replayRecordedAt).toLocaleDateString('fr-FR')}` : ''}</span>
          <span>{state}{feedback ? ` · +${points(feedback.awardedPoints)}` : ''}</span>
          {room?.status !== 'lobby' ? <small className={styles.podiumScore}>{qualification
            ? `${player.stageScore} / ${qualification.maxScore} pts`
            : `${points(player.isActive ? player.stageScore : player.score)} ${player.isActive ? 'dans la manche' : 'au chrono'}`}</small> : null}
        </> : null}
      </div>
    </li>;
  })}</ol>;
}

function Champion({ champion, compact = false }: { champion: KqTournamentChampion | null; compact?: boolean }) {
  return <section className={`${styles.champion} ${compact ? styles.compactChampion : ''}`} aria-label="Score du champion">
    <Crown size={compact ? 27 : 36} aria-hidden/>
    {champion ? <><div className={styles.championIdentity}><Avatar player={champion}/><div><h3 translate="no">{champion.displayName}</h3><span>Champion en titre · score enregistré</span></div></div>
      <p className={styles.benchmark}>{champion.score}<span> / 450 pts</span></p><p className={styles.small}>{champion.correctCount} / 3 réponses justes · {duration(champion.elapsedMs)}</p></>
      : <><h3>Le fauteuil est libre</h3><p>Le meilleur finaliste de la semaine sera désigné dimanche à minuit.</p></>}
  </section>;
}

function Path({ stage, legacy }: { stage?: number; legacy: boolean }) {
  return <ol className={styles.path} aria-label="Parcours du tournoi">{KQ_TOURNAMENT_STAGES.map(item => <li key={item.stage} aria-current={item.stage === stage ? 'step' : undefined} data-passed={stage !== undefined && item.stage < stage}>
    <span className={styles.pathNumber}>{item.entrants === 1 ? <Crown size={22} aria-hidden/> : item.entrants}</span><span><strong>{item.title}</strong><small>{item.stage === 1 && !legacy ? 2 : 3} questions</small></span>
  </li>)}</ol>;
}

function Standings({ room, ownerId }: { room: KqTournamentRoom; ownerId?: string }) {
  const qualification = room.stage === 1 ? room.qualification : null;
  const scoreOf = (player: KqTournamentPlayer) => qualification ? player.stageScore : player.score;
  const players = [...room.players].sort((a, b) => Number(b.isActive) - Number(a.isActive) || scoreOf(b) - scoreOf(a) || a.seat - b.seat);
  return <section className={styles.standings} data-tournament-standings><h3>Les joueurs</h3><ul>{players.map(player => <li key={player.userId} data-own={player.userId === ownerId} data-eliminated={!player.isActive}>
    <Avatar player={player}/><div className={styles.playerName}><strong><bdi translate="no">{player.displayName}</bdi>{player.userId === ownerId ? ' · toi' : ''}</strong><small>{player.isBot ? 'Bot · ' : isReplay(player) ? 'Replay · ' : ''}{!player.isActive ? 'Spectateur' : player.answered && room.status === 'question' ? isReplay(player) ? 'Performance rejouée' : 'Réponse enregistrée' : isReplay(player) ? 'Performance enregistrée' : !player.isBot && !player.connected ? 'Hors connexion' : 'En jeu'}</small></div>
    <div className={styles.playerPoints}>{qualification ? <strong>{player.stageScore} / {qualification.maxScore}<small>points de qualification</small></strong> : <>
      {player.isActive ? <strong>{points(player.stageScore)}<small>cette manche</small></strong> : null}<span>{points(player.score)}<small>cumul chronométré</small></span>
    </>}</div>
  </li>)}</ul></section>;
}

/** Account changes remount the complete session, aborting requests and isolating pending commands. */
export function KqSchoolTournament(props: Props) {
  return <TournamentSession key={props.ownerId || 'guest'} {...props}/>;
}

function TournamentSession({ ownerId, onEncyclopedia, onOpen, onExit }: Props) {
  const [snapshot, setSnapshot] = useState<KqTournamentSnapshot | null>(null);
  const [pending, setPending] = useState<KqTournamentCommand | null>(() => restorePending(ownerId));
  const [notebook, setNotebook] = useState<{ roomId: string; pages: KqTournamentReveal[] }>();
  const [loading, setLoading] = useState(Boolean(ownerId));
  const [busy, setBusy] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [commandError, setCommandError] = useState('');
  const [rejected, setRejected] = useState(false);
  const [animations, setAnimations] = useState(true);
  const { sound, play, toggle: toggleSound, arm } = useKqQuizShowAudio();
  const lastSound = useRef('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [tick, setTick] = useState(0);
  const mounted = useRef(true), sequence = useRef(0);
  const request = useRef<{ controller: AbortController; kind: 'read' | 'write' } | null>(null);
  const latest = useRef<KqTournamentSnapshot | null>(null);
  const pendingRef = useRef(pending);
  const clock = useRef({ server: 0, client: 0 });
  const studio = useRef<HTMLDivElement>(null);
  const phaseFocus = useRef<HTMLDivElement>(null);
  const questionPanel = useRef<HTMLDivElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const revealPanel = useRef<HTMLDivElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const stayButton = useRef<HTMLButtonElement>(null);
  const commandAlert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (confirmLeave) stayButton.current?.focus();
  }, [confirmLeave]);

  useEffect(() => {
    if (commandError && !document.hidden) commandAlert.current?.focus();
  }, [commandError]);

  function stayInRoom() {
    setConfirmLeave(false);
    leaveButton.current?.focus({ preventScroll: true });
  }

  const clearPending = useCallback(() => {
    pendingRef.current = null; setPending(null); setRejected(false); setCommandError('');
    if (ownerId) savePending(ownerId, null);
  }, [ownerId]);

  const accept = useCallback((value: KqTournamentSnapshot) => {
    if (value.ownerId !== ownerId || !Number.isFinite(Date.parse(value.serverNow))) throw new Error('Le compte a changé. Rouvre le tournoi avec le bon joueur.');
    clock.current = { server: Date.parse(value.serverNow), client: performance.now() };
    setTick(performance.now()); latest.current = value; setSnapshot(value);
    const command = pendingRef.current, room = value.room;
    const correction = room?.reveal;
    if (room?.status === 'reveal' && correction) {
      setNotebook(previous => {
        const pages = previous?.roomId === room.id ? previous.pages : [];
        if (pages.some(page => page.question.id === correction.question.id)) return previous;
        return { roomId: room.id, pages: [...pages, correction] };
      });
    }
    const self = room?.players.find(player => player.userId === ownerId);
    // A read can confirm an action, but never sends or replays one.
    if (command && (
      (command.action === 'join' && self && room?.status !== 'complete' && room?.status !== 'cancelled') ||
      (command.action === 'leave' && (!room || room.id !== command.roomId || !self)) ||
      (command.action === 'ready' && room?.id === command.roomId && self?.ready === command.ready) ||
      ((command.action === 'fill_replays' || command.action === 'fill_opponents') && room?.id === command.roomId && room.players.length === 4) ||
      (command.action === 'answer' && room?.id === command.roomId && ((room.question?.id === command.questionId && room.ownAnswerId === command.optionId) || (room.reveal?.question.id === command.questionId && room.reveal.answers.some(answer => answer.userId === ownerId && answer.optionId === command.optionId)))) ||
      (command.action !== 'join' && room?.id === command.roomId && confirmsQualification(room, command))
    )) clearPending();
  }, [ownerId, clearPending]);

  const load = useCallback(async () => {
    if (!ownerId || request.current || !mounted.current) return;
    const controller = new AbortController(), token = ++sequence.current;
    request.current = { controller, kind: 'read' };
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, { cache: 'no-store', headers: { 'X-Kq-School-Owner': ownerId }, signal: controller.signal });
      const value = await response.json();
      if (!mounted.current || token !== sequence.current) return;
      if (!response.ok) throw new Error(value.error || 'Le tournoi est momentanément indisponible.');
      accept(value); setConnectionError('');
    } catch (cause) {
      if (mounted.current && token === sequence.current) setConnectionError(cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'Connexion interrompue. Le tournoi continue côté serveur.');
    } finally {
      clearTimeout(timeout);
      if (token === sequence.current) { request.current = null; if (mounted.current) setLoading(false); }
    }
  }, [ownerId, accept]);

  const stopRequests = useCallback(() => {
    mounted.current = false; sequence.current++; request.current?.controller.abort(); request.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true; void load();
    return stopRequests;
  }, [load, stopRequests]);

  const room = snapshot?.room;
  const players = room?.players;
  const seats = useMemo(() => Array.from({ length: 4 }, (_, index) => players?.find(player => player.seat === index + 1) ?? null), [players]);
  const status = room?.status;
  const qualification = room?.qualification;
  const terminal = status === 'complete' || status === 'cancelled';
  const onQualification = Boolean(qualification && room?.stage === 1 && status !== 'lobby' && (!terminal || room.reason === 'qualification_eliminated'));
  const serverNow = clock.current.server + Math.max(0, tick - clock.current.client);
  const startsIn = room?.openedAt ? Math.max(0, Date.parse(room.openedAt) - serverNow) : 0;
  const questionOpen = !onQualification && status === 'question' && Boolean(room?.openedAt) && startsIn <= 0;
  useEffect(() => {
    if (!ownerId) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const schedule = () => {
      if (stopped) return;
      clearTimeout(timer);
      const current = latest.current?.room?.status;
      const delay = document.hidden || !current || current === 'complete' || current === 'cancelled' ? 15000 : 2000;
      timer = setTimeout(async () => { await load(); schedule(); }, delay);
    };
    const visibility = () => { clearTimeout(timer); if (!document.hidden) void load(); schedule(); };
    schedule(); document.addEventListener('visibilitychange', visibility);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', visibility); };
  }, [ownerId, load, status]);

  useEffect(() => {
    if (!ownerId || (onQualification && qualification?.phase !== 'intro')) return;
    const timer = setInterval(() => { if (!document.hidden) setTick(performance.now()); }, status === 'question' ? 200 : 1000);
    return () => clearInterval(timer);
  }, [room?.id, status, ownerId, onQualification, qualification?.phase]);

  const questionId = room?.question?.id || room?.reveal?.question.id;
  useEffect(() => {
    if (!status || status === 'lobby' || onQualification || document.hidden) return;
    const panel = status === 'question' && questionOpen ? questionPanel.current : status === 'reveal' ? revealPanel.current : phaseFocus.current;
    const focusTarget = status === 'question' && questionOpen ? questionHeading.current : panel;
    const shellHeader = panel?.closest('[data-placard-view]')?.querySelector<HTMLElement>('#placard-content > header');
    if (!panel || !studio.current) return;
    const margin = (shellHeader?.getBoundingClientRect().height || 74) + 10;
    const firstAnswer = (panel.querySelector('[data-tournament-answer]') ?? panel.querySelector('h3'))?.getBoundingClientRect();
    const showSet = !firstAnswer || firstAnswer.bottom - studio.current.getBoundingClientRect().top <= window.innerHeight - margin;
    const anchor = status !== 'reveal' && showSet ? studio.current : panel;
    anchor.style.scrollMarginTop = `${margin}px`;
    focusTarget?.focus({ preventScroll: true });
    anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [room?.id, status, questionId, questionOpen, onQualification]);

  const submit = async (command: KqTournamentCommand) => {
    if (!ownerId || request.current?.kind === 'write' || (pendingRef.current && pendingRef.current.requestKey !== command.requestKey)) return;
    const currentRoom = latest.current?.room;
    if (command.action !== 'join' && currentRoom?.id !== command.roomId) { setCommandError('Cette action appartient à un autre salon. Actualise le tournoi.'); setRejected(true); return; }
    if (command.action === 'answer') {
      const currentTime = clock.current.server + Math.max(0, performance.now() - clock.current.client);
      if (currentRoom?.status !== 'question' || currentRoom.question?.id !== command.questionId || !currentRoom.openedAt || currentTime < Date.parse(currentRoom.openedAt) || !currentRoom.closesAt || currentTime >= Date.parse(currentRoom.closesAt)) return;
    }
    if (sound) {
      arm();
      if (command.action === 'qualification_answer' || command.action === 'qualification_skip') play('submit');
    }
    request.current?.controller.abort();
    const controller = new AbortController(), token = ++sequence.current;
    request.current = { controller, kind: 'write' };
    pendingRef.current = command; setPending(command); savePending(ownerId, command);
    setBusy(true); setCommandError(''); setRejected(false);
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Kq-School-Owner': ownerId }, body: JSON.stringify(command), signal: controller.signal });
      const value = await response.json();
      if (!mounted.current || token !== sequence.current) return;
      if (!response.ok) { setRejected(response.status >= 400 && response.status < 500 && ![408, 429].includes(response.status)); throw new Error(value.error || 'Cette action n’a pas été confirmée.'); }
      accept(value); clearPending(); setConnectionError(''); setConfirmLeave(false);
    } catch (cause) {
      if (mounted.current && token === sequence.current) setCommandError(cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'Envoi interrompu. Ton choix est conservé, en attente de confirmation.');
    } finally {
      clearTimeout(timeout);
      if (token === sequence.current) { request.current = null; if (mounted.current) { setBusy(false); setLoading(false); } }
    }
  };

  const self = room?.players.find(player => player.userId === ownerId);
  const remaining = room?.closesAt ? Math.max(0, Date.parse(room.closesAt) - serverNow) : 0;
  const seconds = Math.ceil(remaining / 1000);
  const nextSeconds = room?.nextAt ? Math.max(0, Math.ceil((Date.parse(room.nextAt) - serverNow) / 1000)) : null;
  const activeQuestion = status === 'question' && !onQualification;
  const reveal = status === 'reveal' ? room?.reveal : null;
  const question = activeQuestion ? room?.question : null;
  const titleHolder = snapshot?.champion?.userId === ownerId;
  const legacyEntry = snapshot?.qualificationEnabled === false;
  const entry = getKqTournamentEntryState(snapshot?.event, serverNow);
  const eventOpen = entry.kind === 'open';
  const fillingSeconds = room?.autofillAt ? Math.max(0, Math.ceil((Date.parse(room.autofillAt) - serverNow) / 1000)) : null;
  const stage = KQ_TOURNAMENT_STAGES.find(item => item.stage === room?.stage);
  const answerPending = pending?.action === 'answer' && pending.roomId === room?.id && pending.questionId === question?.id ? pending : null;
  const selected = room?.ownAnswerId || (!rejected ? answerPending?.optionId : null);
  const answerStatus = room?.ownAnswerId ? 'Réponse enregistrée. La correction arrive à la clôture.'
    : answerPending ? rejected ? 'Réponse refusée. Elle n’a pas été enregistrée.'
      : busy ? 'Envoi de la réponse…' : 'Réponse en attente de confirmation.'
    : !self?.isActive ? 'Observe les réponses. La correction sera dévoilée à la clôture.'
    : remaining <= 0 ? 'Les réponses sont fermées. En attente de la correction…' : 'Choisis une réponse. Ton choix est définitif.';
  const pendingFits = Boolean(snapshot && pending && !rejected && (pending.action === 'join'
    ? (!room || terminal) && !titleHolder && eventOpen
    : room && room.id === pending.roomId && (pending.action === 'answer' ? questionOpen && question?.id === pending.questionId && remaining > 0
      : pending.action === 'ready' || pending.action === 'fill_replays' || pending.action === 'fill_opponents' ? status === 'lobby'
        : pending.action === 'leave' ? !terminal : canRetryQualification(room, pending))));
  const activePlayers = room?.players.filter(player => player.isActive) || [];
  const finalist = room?.players.find(player => player.userId === room.winnerId) || (room?.stage === 4 && activePlayers.length === 1 ? activePlayers[0] : undefined);
  const ownFeedback = reveal?.answers.find(answer => answer.userId === ownerId);
  const humans = room?.players.filter(player => !player.isReplay && !player.isBot) || [];
  const weeklyResult = room?.reason === 'weekly_recorded';
  const titleDecided = weeklyResult || room?.titleWon || room?.reason === 'champion_defended';
  const playerAnswered = Boolean(qualification?.results.some(result => !result.skipped) || reveal?.answers.some(answer => answer.userId === ownerId && answer.optionId !== null));
  const showBilan = onQualification && (qualification?.phase === 'waiting' || qualification?.phase === 'summary');
  const leave = () => { if (room) void submit({ action: 'leave', requestKey: createClientRequestKey(), roomId: room.id }); };
  const phase = qualification?.phase;
  const earned = qualification?.results[(qualification?.position ?? 1) - 1]?.points;

  useEffect(() => {
    if (!room?.id) return;
    const key = `${room.id}:${room.stage}:${status}:${phase}:${qualification?.position}:${room.questionNumber}`;
    if (lastSound.current === key) return;
    lastSound.current = key;
    if (!sound) return;
    if (terminal) play('finale');
    else if (status === 'lobby' || phase === 'intro' || (room.stage > 1 && status === 'question' && room.questionNumber === 1)) play('arrival');
    else if (onQualification && phase === 'answer') play('lock');
    else if (onQualification && phase === 'reveal' && earned) play('gain');
    else if (onQualification && phase === 'summary' && qualification?.qualified) play('qualify');
    else if (status === 'reveal') play(ownFeedback?.isCorrect ? 'gain' : 'submit');
  }, [room?.id, room?.stage, room?.questionNumber, status, phase, qualification?.position, qualification?.qualified, earned, ownFeedback?.isCorrect, onQualification, terminal, sound, play]);

  const controls = <div className={styles.broadcastControls}>
      <strong className={styles.attempt}>Tournoi officiel</strong>
      <button type="button" className={styles.motionToggle} aria-label="Son du Quiz Show" aria-pressed={sound} data-quiz-show-sound onClick={toggleSound}>
        {sound ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />} {sound ? 'Son activé' : 'Mode silencieux'}
      </button>
      <button type="button" className={styles.motionToggle} aria-label="Animations" aria-pressed={animations} onClick={() => setAnimations(value => !value)}>Animations {animations ? 'activées' : 'réduites'}</button>
    </div>;

  return <section className={styles.tournament} data-school-tournament data-tutorial-ready={!!snapshot && !loading && !connectionError} data-guide-school-answered={!commandError && !connectionError && playerAnswered || undefined} data-motion={animations ? 'on' : 'off'} aria-label="Tournoi du fauteuil">
    {connectionError ? <div className={styles.error} role="alert"><p>{connectionError}</p><button type="button" data-tournament-retry disabled={busy} onClick={() => void load()}>Actualiser la connexion</button></div> : null}
    {commandError ? <p className={styles.error} ref={commandAlert} tabIndex={-1} role="alert">{commandError}</p> : null}
    {pending ? <div className={styles.pending} role="status"><p>{busy ? 'Enregistrement en cours…' : !snapshot ? 'Vérification de ton action précédente…' : pendingFits ? 'Une action attend sa confirmation.' : 'Cette action n’est plus disponible dans l’état actuel du tournoi.'}</p>{!busy && snapshot ? pendingFits
      ? <button type="button" data-tournament-retry onClick={() => void submit(pending)}>Retrouver cette validation</button>
      : <button type="button" data-tournament-retry onClick={() => { clearPending(); void load(); }}>Retrouver le tournoi enregistré</button> : null}</div> : null}
    {!ownerId ? <p>Connecte-toi pour rejoindre le tournoi et retrouver ton classement.</p> : null}
    {loading && !snapshot ? <KqGameLoading>Ouverture du tournoi…</KqGameLoading> : null}

    {!room || status === 'lobby' ? <KqChapterHeading title="Le tournoi du fauteuil" compact>
      <p data-tournament-question-bank>Quatre pupitres et un fauteuil à conquérir · {HEMP_QUIZ_BANK_SIZE} questions en réserve</p>
    </KqChapterHeading> : null}
    {room ? controls : null}
    <div ref={studio} className={styles.studio}>
      <div className={styles.broadcast}>
        {snapshot && (!room || status === 'lobby') ? <div data-tournament-lobby>
          {room ? <section className={styles.lobby}><div className={styles.sectionTop}><h3>Le plateau se remplit</h3><span role="status">{room.players.length} / 4 participants · {humans.length} joueur{humans.length > 1 ? 's' : ''} en direct</span></div><div className={styles.matchmaking} data-tournament-matchmaking><Users size={26} aria-hidden/><div><strong>{fillingSeconds !== null && fillingSeconds > 0 ? 'Recherche de joueurs' : 'Préparation du plateau…'}</strong><p>Les places libres seront complétées automatiquement avec les replays de la semaine, puis des bots.</p></div>{fillingSeconds !== null && fillingSeconds > 0 ? <span className={styles.searchCountdown} role="timer" aria-label={"Remplissage automatique dans " + fillingSeconds + " secondes"}>{fillingSeconds} s</span> : null}</div><div className={styles.actions}><button type="button" data-tournament-leave disabled={busy || Boolean(pending)} onClick={leave}>Quitter le salon<LogOut size={17} aria-hidden/></button></div></section>
            : <div className={styles.join}>{titleHolder ? <p className={styles.holder}>Tu détiens le fauteuil. Ton score reste à battre cette semaine. Le meilleur challenger prendra le fauteuil dimanche à minuit s’il fait mieux que toi.</p> : eventOpen ? <>
              <button type="button" className={styles.primary} data-tournament-join disabled={busy || Boolean(pending) || !!connectionError} onClick={() => void submit({ action: 'join', requestKey: createClientRequestKey() })}>Participer au tournoi<ArrowRight size={20} aria-hidden/></button>
              <p>{legacyEntry ? 'Commence par les qualifications : trois questions, 20 secondes pour chacune.' : 'Commence par les qualifications : deux questions, trois façons de répondre.'}</p>
              <details className={styles.entryRules}><summary>Voir les règles des qualifications</summary>
                {legacyEntry ? <p>Les trois premiers candidats de la qualification passent en demi-finale.</p> : <>
                  <p>Duo pour 1 point, Carré pour 2 ou Réponse libre pour 5.</p><QualificationRule />
                </>}
              </details>
              <KqQuizShowPresenter line={getKqQuizShowHostLine({ kind: 'welcome' }, ownerId)} />
            </> : <>
              <h3 data-tournament-entry={entry.kind}>{entry.kind === 'closed' ? 'Inscriptions fermées' : 'Vérification de la nouvelle édition'}</h3>
              {entry.kind === 'closed' && entry.opensAt ? <p>Prochaine ouverture : <time dateTime={entry.opensAt}>{formatKqTournamentOpening(entry.opensAt)}</time> (heure de Paris).</p> : null}
              {entry.kind === 'checking' ? <p>Le jeu doit confirmer que tu peux rejoindre le plateau.</p> : null}
              <button type="button" className={styles.primary} onClick={onEncyclopedia}><BookOpen size={18} aria-hidden/>Réviser avec l’encyclopédie</button>
            </>}</div>}
        </div> : null}
        {room && onQualification && qualification ? <KqSchoolQualification qualification={qualification} roomId={room.id} startsIn={startsIn} disabled={busy || Boolean(pending)}
          onExit={onExit} onReplay={terminal && eventOpen && !titleHolder ? () => void submit({ action: 'join', requestKey: createClientRequestKey() }) : undefined}
          onCommand={command => void submit({ ...command, roomId: room.id, requestKey: createClientRequestKey() })} /> : null}
        {room && status !== 'lobby' && !onQualification ? <div ref={phaseFocus} tabIndex={-1} className={styles.phase} data-answering={activeQuestion}>
          {!terminal ? <header className={styles.roundHeader}><div><h2>{stage?.title || 'Le tournoi'}</h2><p>{room.stage === 4 ? 'Défi hors ligne contre un score enregistré' : `${activePlayers.length} joueur${activePlayers.length > 1 ? 's' : ''} en jeu`}</p></div><dl><div><dt>{self?.isActive ? 'Ta manche' : 'Ta dernière manche'}</dt><dd>{self ? points(self.stageScore) : '—'}</dd></div><div><dt>Ton total</dt><dd>{self ? points(self.score) : '—'}</dd></div></dl></header> : null}
          {self && !self.isActive && !terminal ? <p className={styles.spectator} role="status">Tu es éliminé. Tu peux suivre la suite comme spectateur.</p> : null}
          {!terminal && room.stage > 1 && (room.questionNumber === 1 || room.stage === 4) ? <div className={styles.roundHost}>
            <KqQuizShowPresenter line={room.stage === 4 && !room.championTarget
              ? 'Trois questions pour inscrire ton score de finale au tableau de la semaine.'
              : getKqQuizShowHostLine(room.stage === 2 || room.stage === 3 ? { kind: 'round', number: room.stage } : { kind: 'final' }, room.id)} />
          </div> : null}
          {room.stage === 4 && !terminal ? <><Champion champion={room.championTarget} compact/><p className={styles.small}>Reste jusqu’au résultat pour enregistrer ta finale.</p></> : null}

          {question && !questionOpen ? <div className={styles.countdown} data-tournament-countdown><h3>La question arrive</h3><strong role="timer" aria-label={`Départ dans ${Math.ceil(startsIn / 1000)} secondes`}>{Math.ceil(startsIn / 1000)}</strong><p>Prépare-toi : 20 secondes pour répondre.</p></div> : null}
          {question && questionOpen ? <div ref={questionPanel} className={styles.questionPanel} data-tournament-question={question.id}>
            <div className={styles.questionMeta}><span>Question {room.questionNumber} / 3</span><span>{HEMP_QUIZ_TOPICS.find(topic => topic.id === question.themeId)?.title} · {HEMP_TOURNAMENT_LEVEL_LABELS[question.level]}</span></div>
            <div className={styles.timer} data-expired={remaining <= 0}><div><Clock size={19} aria-hidden/><span>{remaining > 0 ? 'Temps pour répondre' : 'Temps écoulé'}</span><strong role="timer" aria-label={`${seconds} secondes restantes`}>{seconds} s</strong></div><div className={styles.timerTrack} aria-hidden><span style={{ width: `${Math.min(100, remaining / KQ_TOURNAMENT_QUESTION_MS * 100)}%` }}/></div></div>
            <h3 ref={questionHeading} tabIndex={-1} className={styles.prompt}>{question.prompt}</h3>
            <p className={styles.answerHint} role="status">{answerStatus}</p>
            <div className={styles.options} role="group" aria-label="Les quatre réponses">{question.options.map((option, index) => { const Shape = shapes[index] || Square; return <button key={option.id} type="button" className={styles.option} data-tournament-answer={option.id} data-tone={index + 1} data-selected={selected === option.id} aria-pressed={selected === option.id} disabled={busy || Boolean(pending) || !self?.isActive || Boolean(room.ownAnswerId) || Boolean(self?.answered) || remaining <= 0} onClick={() => void submit({ action: 'answer', requestKey: createClientRequestKey(), roomId: room.id, questionId: question.id, optionId: option.id })}><span className={styles.answerMarker} aria-hidden><Shape size={24}/><span>{index + 1}</span></span><span>{option.text}{selected === option.id ? <small>Ton choix</small> : null}</span></button>; })}</div>
          </div> : null}

          {reveal ? <div ref={revealPanel} tabIndex={-1} className={styles.reveal} data-tournament-reveal><div className={styles.verdict}><h3>{ownFeedback ? ownFeedback.isCorrect ? 'Bonne réponse !' : ownFeedback.optionId ? 'La bonne réponse était…' : 'Temps écoulé' : 'La correction'}</h3>{ownFeedback ? <strong>{points(ownFeedback.awardedPoints)}</strong> : null}</div><p><strong>{reveal.question.options.find(option => option.id === reveal.correctOptionId)?.text}</strong></p><p className={styles.explanation}>{reveal.explanation}</p><p className={styles.revealPrompt}>{reveal.question.prompt}</p><ul className={styles.options} aria-label="Correction des réponses">{reveal.question.options.map((option, index) => { const Shape = shapes[index] || Square, correct = option.id === reveal.correctOptionId, own = option.id === ownFeedback?.optionId; return <li key={option.id} className={styles.option} data-outcome={correct ? 'correct' : own ? 'incorrect' : 'unused'}><span className={styles.answerMarker} aria-hidden><Shape size={24}/><span>{index + 1}</span></span><span>{option.text}{correct || own ? <small>{correct ? <Check size={17} aria-hidden/> : <X size={17} aria-hidden/>}{correct ? 'Bonne réponse' : 'Ton choix'}</small> : null}</span></li>; })}</ul><p className={styles.next} role="timer">{nextSeconds ? `La suite dans ${nextSeconds} s` : 'Le serveur prépare la suite…'}</p><details><summary>Lire la fiche après cette question</summary><button type="button" onClick={() => onOpen(reveal.question.lessonId, reveal.question.sectionId)}><BookOpen size={17} aria-hidden/>Ouvrir l’encyclopédie</button><p className={styles.small}>Le tournoi continue pendant ta lecture.</p></details></div> : null}

          {status === 'stage_result' ? <section className={styles.stageResult} data-tournament-result><Trophy size={42} aria-hidden/><h3>{room.stage === 4 ? 'Le défi est terminé' : 'Manche terminée'}</h3><p>{room.stage === 4 ? 'Les trois réponses sont enregistrées. Ta finale est inscrite au classement de la semaine.' : self?.isActive ? room.stage === 3 ? 'Tu accèdes au défi du fauteuil.' : 'Tu passes à la manche suivante.' : 'Ton parcours s’arrête ici. Tu peux suivre les autres joueurs.'}</p><div className={styles.survivors}>{activePlayers.map(player => <div key={player.userId}><Avatar player={player}/><strong translate="no">{player.displayName}</strong><span>{points(player.stageScore)}</span></div>)}</div><p className={styles.next} role="status">{nextSeconds ? `${room.stage === 4 ? 'Le résultat' : 'La prochaine étape'} dans ${nextSeconds} s` : 'Préparation de la suite…'}</p></section> : null}

          {status === 'champion_wait' ? <section className={styles.stageResult}><Crown size={42} aria-hidden/><h3>Le fauteuil se prépare</h3><p>Un autre finaliste termine son défi. Ton salon attend son tour.</p><p className={styles.small} role="status">La disponibilité est vérifiée automatiquement. Reste dans le salon pour commencer.</p></section> : null}

          {status === 'complete' ? <section className={styles.result} data-tournament-result><Trophy size={40} aria-hidden/><h2>{weeklyResult ? 'Finale enregistrée !' : room.reason === 'bots_won' ? 'Les bots remportent cette partie' : room.reason === 'replay_won' ? 'Les replays remportent cette partie' : room.titleWon && finalist ? `${finalist.displayName} prend le fauteuil !` : room.reason === 'champion_defended' && room.championTarget ? `${room.championTarget.displayName} garde le fauteuil` : 'Tournoi terminé'}</h2>{finalist && titleDecided ? <div className={styles.finalComparison}><div><Avatar player={finalist}/><strong translate="no">{finalist.displayName}</strong><span>{finalist.stageScore} / 450 pts</span><small>{finalist.correctCount} / 3 réponses justes · {duration(finalist.stageElapsedMs)}</small></div>{room.championTarget ? <div><Avatar player={room.championTarget}/><strong translate="no">{room.championTarget.displayName}</strong><span>{room.championTarget.score} / 450 pts</span><small>{room.championTarget.correctCount} / 3 réponses justes · {duration(room.championTarget.elapsedMs)}</small></div> : null}</div> : null}<p>{weeklyResult ? 'Ton meilleur résultat de finale compte pour le titre de la semaine. Les points incluent déjà le bonus de rapidité ; le titre sera attribué à la clôture.' : room.reason === 'bots_won' ? 'Retente ta chance ! Les bots ne gagnent ni titre ni place au classement. Tes réponses restent enregistrées.' : room.reason === 'replay_won' ? 'Aucun joueur en direct n’accède au fauteuil. Aucun titre n’est attribué aux performances rejouées.' : titleDecided ? 'Le défi compare deux scores enregistrés sur trois questions de niveau avancé, avec des questions différentes.' : endReasons[room.reason || ''] || 'Le tournoi est terminé.'}</p>{weeklyResult && room.resultEditionDate ? <p className={styles.small} data-tournament-result-edition>Clôture : {editionDate(room.resultEditionDate)} à minuit, heure de Paris.</p> : null}{titleHolder ? <p className={styles.holder}>Tu détiens le fauteuil. Ton score reste à défendre ; l’encyclopédie reste accessible.</p> : eventOpen ? <button type="button" className={styles.primary} data-tournament-join disabled={busy || Boolean(pending)} onClick={() => void submit({ action: 'join', requestKey: createClientRequestKey() })}>Rejouer<ArrowRight size={19} aria-hidden/></button> : <p>Prochain tournoi : {snapshot ? editionDate(snapshot.event.nextOpensAt) : 'dimanche'}.</p>}</section> : null}
          {terminal && notebook?.roomId === room.id && <section className={styles.reveal} aria-label="Corrections du tournoi">
            <h3>Revoir les corrections affichées</h3>
            {notebook.pages.map(page => {
              const answer = page.answers.find(item => item.userId === ownerId);
              return <details key={page.question.id}>
                <summary>{answer?.isCorrect ? 'Réussi' : answer ? 'À revoir' : 'En spectateur'} · {page.question.prompt}</summary>
                <p><strong>{page.question.options.find(option => option.id === page.correctOptionId)?.text}</strong></p>
                <p>{page.explanation}</p>
                <button type="button" onClick={() => onOpen(page.question.lessonId, page.question.sectionId)}>Relire la fiche</button>
              </details>;
            })}
          </section>}

          {status === 'cancelled' ? <section className={styles.result} data-tournament-result><h2>Tournoi interrompu</h2><p>{endReasons[room.reason || ''] || 'Ce salon ne peut plus continuer.'}</p>{titleHolder ? <p className={styles.holder}>Tu détiens le fauteuil. L’encyclopédie reste accessible.</p> : eventOpen ? <button type="button" className={styles.primary} data-tournament-join disabled={busy || Boolean(pending)} onClick={() => void submit({ action: 'join', requestKey: createClientRequestKey() })}>Rejouer</button> : <p>Prochain tournoi : {snapshot ? editionDate(snapshot.event.nextOpensAt) : 'dimanche'}.</p>}</section> : null}
          {terminal ? <section className={styles.roundHost}>
            <KqQuizShowPresenter line={getKqQuizShowHostLine({ kind: 'closing' }, room.id)} />
            <button type="button" data-quiz-show-exit onClick={onExit}>Retour à l’Arène <DoorOpen size={18} aria-hidden /></button>
          </section> : null}
        </div> : null}
      </div>
      <div className={styles.set}><KqQuizzShowScene mode="tournament" seats={seats} motion={animations}
        featuredSeat={onQualification && (phase === 'format' || phase === 'answer' || phase === 'reveal') ? self?.seat : undefined} /></div>
      {snapshot ? <Contestants room={room} ownerId={ownerId} seats={seats} waiting={activeQuestion && !questionOpen} closed={activeQuestion && remaining <= 0}/> : null}
    </div>

    {!room ? controls : null}
    {showBilan && room && qualification ? <div className={styles.qualificationBoard}>
      <KqBarChart title={qualification.phase === 'summary' ? 'Résultats des qualifications' : 'Scores provisoires des qualifications'} scaleMax={qualification.maxScore}
        items={[...room.players].sort((a, b) => (qualification.phase === 'summary' ? Number(b.isActive) - Number(a.isActive) : 0) || b.stageScore - a.stageScore).map(player => ({ label: `${player.displayName}${player.userId === ownerId ? ' · toi' : ''}${qualification.phase === 'summary' && player.isActive ? ' · qualifié' : ''}`,
          value: player.stageScore, displayValue: `${player.stageScore} / ${qualification.maxScore} pts`, tone: player.userId === ownerId ? 'teal' : 'gold' }))} />
    </div> : null}
    {room && room.stage > 1 && qualification?.results.length ? <details className={styles.rules}>
      <summary>Qualification {qualification.qualified ? 'obtenue' : 'manquée'} · {qualification.score} / {qualification.maxScore} points</summary>
      <QualificationRecap results={qualification.results} />
      <QualificationRule seats={qualification.seats} />
    </details> : null}
    {snapshot ? <Path stage={room && status !== 'lobby' ? room.stage : undefined} legacy={legacyEntry || Boolean(room && status !== 'lobby' && !qualification)} /> : null}
    {snapshot && (!room || status === 'lobby' || terminal) ? <section className={styles.eventCard} data-tournament-event data-open={eventOpen} aria-label="Attribution du prochain titre"><CalendarDays size={38} aria-hidden/><div><h3>{editionDate(snapshot.event.editionDate)}</h3><p>Clôture des finales dimanche à minuit · heure de Paris</p></div><strong role="status">{eventOpen ? "Inscriptions ouvertes" : entry.kind === "closed" ? "Inscriptions fermées" : "Ouverture à confirmer"}</strong></section> : null}
    {snapshot && (!room || status === 'lobby') ? <Champion champion={snapshot.champion} compact/> : null}
    {room && status !== 'lobby' ? <>
      {!onQualification ? <Standings room={room} ownerId={ownerId}/> : null}
      {!terminal ? <div className={styles.leave}>
        <button type="button" ref={leaveButton} data-tournament-leave aria-expanded={confirmLeave}
          disabled={busy || Boolean(pending)} onClick={() => setConfirmLeave(value => !value)}>
          Quitter le tournoi<LogOut size={16} aria-hidden/>
        </button>
        {confirmLeave ? <div className={styles.confirm} role="group" aria-label="Confirmer le départ" aria-describedby="tournament-leave-effect"
          onKeyDown={event => {
            if (event.key === 'Escape' && !busy && !pending) {
              event.preventDefault();
              event.stopPropagation();
              stayInRoom();
            }
          }}>
          <p id="tournament-leave-effect">{self?.isActive ? 'Quitter te retire du tournoi en cours. Les autres joueurs peuvent continuer.' : 'Quitter arrête le suivi de ce salon.'}</p>
          <button type="button" ref={stayButton} disabled={busy || Boolean(pending)} onClick={stayInRoom}>Rester</button>
          <button type="button" disabled={busy || Boolean(pending)} onClick={leave}>Confirmer le départ</button>
        </div> : null}
      </div> : null}
    </> : null}

    {snapshot && (!room || status === 'lobby' || terminal) ? <section className={styles.leaderboard} data-tournament-weekly-ranking><h3>La course au fauteuil</h3><p className={styles.small}>Meilleure finale par joueur · points et rapidité · titre dimanche à minuit</p>{snapshot.weeklyLeaderboard.length ? <ol>{snapshot.weeklyLeaderboard.map(player => <li key={player.userId} data-own={player.userId === ownerId}><span className={styles.rank}>{player.rank}</span><Avatar player={player}/><div className={styles.playerName}><strong><bdi translate="no">{player.displayName}</bdi>{player.userId === ownerId ? ' · toi' : ''}</strong><small>{player.correctCount} / 3 réponses justes · {duration(player.elapsedMs)}</small></div><div className={styles.rankingScore}><strong>{points(player.score)}</strong><small>sur 450 points</small></div></li>)}</ol> : <p>Aucune finale enregistrée cette semaine.</p>}</section> : null}

    {snapshot && (!room || status === 'lobby' || terminal) ? <section className={styles.leaderboard}><h3>Le palmarès</h3>{snapshot.leaderboard.length ? <ol>{snapshot.leaderboard.map(player => <li key={player.userId}><span className={styles.rank}>{player.rank}</span><Avatar player={player}/><div className={styles.playerName}><strong translate="no">{player.displayName}</strong><small>{player.tournaments} tournoi{player.tournaments > 1 ? 's' : ''} · {player.finals} finale{player.finals > 1 ? 's' : ''}</small></div><div className={styles.rankingScore}><strong>{player.titles} titre{player.titles > 1 ? 's' : ''}</strong><small>Record chronométré · {points(player.bestScore)}</small></div></li>)}</ol> : <p>Aucun résultat enregistré pour le moment.</p>}</section> : null}
    {!activeQuestion && !onQualification ? <div className={styles.footer}><button type="button" onClick={onEncyclopedia}><BookOpen size={18} aria-hidden/>Explorer l’encyclopédie</button></div> : null}
    <details className={styles.rules}><summary>Les règles et les départages</summary>
      <p>Le plateau cherche quatre candidats pendant quinze secondes. Les performances rejouées de la semaine, puis les personnages simulés du Quartier, complètent les places libres. Les personnages et les performances rejouées figurent aux pupitres avec leur mention.</p>
      {legacyEntry || (room && !qualification) ? <p>Les trois meilleurs après trois questions passent en demi-finale.</p> : <>
        <p>En qualification, chacun lit deux questions et choisit sa formule avant de voir ses choix. Une réponse juste rapporte 1 point en Duo, 2 en Carré ou 5 en réponse libre. Une réponse fausse ou passée rapporte 0 point.</p>
        <QualificationRule />
      </>}
      <p>Les deux meilleurs de la demi-finale passent à la finale, puis un finaliste accède au fauteuil. Ces manches durent trois questions chacune. Une réponse juste rapporte 100 points et jusqu’à 50 points de rapidité. Les réponses ferment après 20 secondes. En cas d’égalité, le nombre de bonnes réponses départage les candidats, puis le temps cumulé et enfin un tirage au sort.</p>
      <p>Une performance rejouée reproduit la réussite et le rythme d’une session précédente sur des questions de même niveau. Le titre et les points du classement hebdomadaire sont réservés aux candidats en direct.</p>
      <p>Le tournoi est ouvert tous les jours et la semaine de compétition se termine dimanche à minuit, heure de Paris. L’heure serveur de la dernière réponse du défi fixe la semaine du résultat.</p>
      <p>Le record chronométré cumule les manches jouées au chrono. Les anciennes éditions comptent aussi leur qualification chronométrée. La course au fauteuil compare uniquement les finales sur 450 points.</p>
      <p>Le dernier candidat répond à trois questions avancées et affronte le score enregistré du champion. Chaque joueur conserve sa meilleure finale de la semaine selon les points, les bonnes réponses puis le temps cumulé. Entre challengers parfaitement à égalité, la première finale enregistrée prime. Dimanche à minuit, le meilleur challenger remporte le titre s’il dépasse le score de référence du champion. À égalité parfaite, le champion garde le fauteuil.</p>
    </details>
  </section>;
}
