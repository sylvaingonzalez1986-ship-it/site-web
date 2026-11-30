import type { KqSchoolChallengeQuestion } from './kanab-quest-school-challenge';
import type { ChanvrierAvatarProfile } from './arena-chanvrier';
import type { KqTournamentBotCode } from './kanab-quest-school-tournament-bots';
import { isKqSchoolUuid } from './kanab-quest-school';

export const KQ_TOURNAMENT_VERSION = '2026-11-14.champion1';
export const KQ_TOURNAMENT_QUALIFICATION_VERSION = '2026-11-27.qualification1';
export const KQ_TOURNAMENT_QUESTION_MS = 20_000;
export const KQ_TOURNAMENT_QUALIFICATION_FORMATS = { duo: 1, carre: 2, free: 5 } as const;

export type KqTournamentQualificationFormat = keyof typeof KQ_TOURNAMENT_QUALIFICATION_FORMATS;
export type KqTournamentQualificationQuestion = {
  id: string; prompt: string; theme: string; bankRevision: string; options: { id: string; text: string }[];
};
export type KqTournamentQualificationResult = {
  questionId: string; bankRevision: string; format: KqTournamentQualificationFormat; submitted: string | null;
  skipped: boolean; correct: boolean; points: number; answer: string; explanation: string; sourceUrl: string;
};
export type KqTournamentQualification = {
  phase: 'intro' | 'format' | 'answer' | 'reveal' | 'waiting' | 'summary';
  position: 1 | 2; score: number; maxScore: 10; seats: 3;
  question: KqTournamentQualificationQuestion | null; format: KqTournamentQualificationFormat | null;
  results: KqTournamentQualificationResult[]; qualified: boolean | null; readyForNextRound: boolean;
};

export function isKqTournamentQualificationFormat(value: unknown): value is KqTournamentQualificationFormat {
  return typeof value === 'string' && Object.hasOwn(KQ_TOURNAMENT_QUALIFICATION_FORMATS, value);
}
export const KQ_TOURNAMENT_STAGES = [
  { stage: 1, title: 'Les qualifications', entrants: 4, survivors: 3 },
  { stage: 2, title: 'La demi-finale', entrants: 3, survivors: 2 },
  { stage: 3, title: 'La finale', entrants: 2, survivors: 1 },
  { stage: 4, title: 'Le fauteuil', entrants: 1, survivors: 1 },
] as const;

export type KqTournamentCommand =
  | { action: 'join'; requestKey: string }
  | { action: 'leave'; requestKey: string; roomId: string }
  | { action: 'fill_replays'; requestKey: string; roomId: string }
  | { action: 'fill_opponents'; requestKey: string; roomId: string }
  | { action: 'ready'; requestKey: string; roomId: string; ready: boolean }
  | { action: 'answer'; requestKey: string; roomId: string; questionId: string; optionId: string }
  | { action: 'qualification_start' | 'qualification_continue'; requestKey: string; roomId: string }
  | { action: 'qualification_next' | 'qualification_skip'; requestKey: string; roomId: string; questionId: string }
  | { action: 'qualification_lock'; requestKey: string; roomId: string; questionId: string; format: KqTournamentQualificationFormat }
  | { action: 'qualification_answer'; requestKey: string; roomId: string; questionId: string; optionId: string }
  | { action: 'qualification_answer'; requestKey: string; roomId: string; questionId: string; text: string };

export type KqTournamentIdentity = { userId: string; displayName: string; avatarUrl: string | null; avatar?: ChanvrierAvatarProfile | null };
export type KqTournamentChampion = KqTournamentIdentity & {
  score: number; correctCount: number; elapsedMs: number; since: string; defenses: number;
};
export type KqTournamentPlayer = KqTournamentIdentity & {
  seat: number; ready: boolean; connected: boolean; isActive: boolean;
  isReplay: boolean; replayRecordedAt: string | null;
  isBot: boolean; botCode: KqTournamentBotCode | null;
  stageScore: number; stageElapsedMs: number; score: number; correctCount: number; answered: boolean;
};
export type KqTournamentRanking = KqTournamentIdentity & {
  rank: number; tournaments: number; finals: number; titles: number; bestScore: number;
};
export type KqTournamentWeeklyRanking = KqTournamentIdentity & {
  rank: number; score: number; correctCount: number; elapsedMs: number; completedAt: string;
};
export type KqTournamentReveal = {
  question: KqSchoolChallengeQuestion; correctOptionId: string; explanation: string;
  answers: { userId: string; optionId: string | null; isCorrect: boolean; awardedPoints: number; elapsedMs: number }[];
};
export type KqTournamentRoom = {
  id: string;
  editionDate: string | null; resultEditionDate: string | null; autofillAt: string | null;
  status: 'lobby' | 'question' | 'reveal' | 'stage_result' | 'champion_wait' | 'complete' | 'cancelled';
  stage: number; questionNumber: number; availableReplays: number;
  players: KqTournamentPlayer[];
  question: KqSchoolChallengeQuestion | null;
  openedAt: string | null; closesAt: string | null; nextAt: string | null;
  ownAnswerId: string | null; reveal: KqTournamentReveal | null;
  championTarget: KqTournamentChampion | null;
  winnerId: string | null; eliminatedIds: string[]; titleWon: boolean;
  reason: string | null;
  qualification?: KqTournamentQualification | null;
};
export type KqTournamentEvent = {
  timeZone: 'Europe/Paris'; isOpen: boolean; editionDate: string;
  opensAt: string; closesAt: string; nextOpensAt: string; awardAt: string;
  participated: boolean; completed: boolean;
};
export type KqTournamentSnapshot = {
  version: 1; ownerId: string; serverNow: string;
  event: KqTournamentEvent;
  champion: KqTournamentChampion | null; leaderboard: KqTournamentRanking[]; weeklyLeaderboard: KqTournamentWeeklyRanking[];
  room: KqTournamentRoom | null; replayed: boolean; qualificationEnabled?: boolean;
};

/** Only these commands cross the browser boundary; clocks and grades stay on the server. */
export function parseKqSchoolTournamentCommand(value: unknown): KqTournamentCommand | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!isKqSchoolUuid(input.requestKey)) return null;
  const keys = input.action === 'join' ? ['action', 'requestKey']
    : input.action === 'leave' || input.action === 'fill_replays' || input.action === 'fill_opponents'
      || input.action === 'qualification_start' || input.action === 'qualification_continue' ? ['action', 'requestKey', 'roomId']
      : input.action === 'ready' ? ['action', 'requestKey', 'roomId', 'ready']
        : input.action === 'qualification_next' || input.action === 'qualification_skip' ? ['action', 'requestKey', 'roomId', 'questionId']
          : input.action === 'qualification_lock' ? ['action', 'requestKey', 'roomId', 'questionId', 'format']
            : input.action === 'qualification_answer' && Object.hasOwn(input, 'text') ? ['action', 'requestKey', 'roomId', 'questionId', 'text']
              : input.action === 'answer' || input.action === 'qualification_answer' ? ['action', 'requestKey', 'roomId', 'questionId', 'optionId'] : [];
  if (!keys.length || keys.length !== Object.keys(input).length || !keys.every(key => Object.hasOwn(input, key))) return null;
  const requestKey = input.requestKey.toLowerCase();
  if (input.action === 'join') return { action: 'join', requestKey };
  if (!isKqSchoolUuid(input.roomId)) return null;
  const roomId = input.roomId.toLowerCase();
  if (input.action === 'leave' || input.action === 'fill_replays' || input.action === 'fill_opponents') return { action: input.action, requestKey, roomId };
  if (input.action === 'qualification_start' || input.action === 'qualification_continue') return { action: input.action, requestKey, roomId };
  if (input.action === 'ready') return typeof input.ready === 'boolean' ? { action: 'ready', requestKey, roomId, ready: input.ready } : null;
  if (typeof input.questionId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(input.questionId)) return null;
  const base = { requestKey, roomId, questionId: input.questionId };
  if (input.action === 'qualification_next' || input.action === 'qualification_skip') return { ...base, action: input.action };
  if (input.action === 'qualification_lock') return isKqTournamentQualificationFormat(input.format) ? { ...base, action: input.action, format: input.format } : null;
  if (input.action === 'qualification_answer' && typeof input.text === 'string') {
    return input.text.trim() && input.text.length <= 160 && !/[\u0000-\u0008\u000e-\u001f\u007f]/.test(input.text)
      ? { ...base, action: input.action, text: input.text } : null;
  }
  if ((input.action !== 'answer' && input.action !== 'qualification_answer') || typeof input.optionId !== 'string' || !/^[a-d]$/.test(input.optionId)) return null;
  const choice = { ...base, optionId: input.optionId };
  return input.action === 'answer' ? { ...choice, action: 'answer' } : { ...choice, action: 'qualification_answer' };
}
