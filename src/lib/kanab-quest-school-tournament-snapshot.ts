import 'server-only';
import { isKqSchoolUuid } from './kanab-quest-school';
import { isKqTournamentQualificationFormat, KQ_TOURNAMENT_QUALIFICATION_FORMATS, type KqTournamentIdentity,
  type KqTournamentChampion, type KqTournamentRoom, type KqTournamentSnapshot, type KqTournamentEvent,
  type KqTournamentQualification } from './kanab-quest-school-tournament';
import type { KqSchoolChallengeQuestion } from './kanab-quest-school-challenge';
import { getKqTournamentBot, isKqTournamentBotId, type KqTournamentBotCode } from './kanab-quest-school-tournament-bots';

function invalid(): never { throw new Error('[tournament] invalid snapshot'); }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function string(value: unknown, maximum = 8000): string {
  if (typeof value !== 'string' || !value.length || value.length > maximum) return invalid();
  return value;
}
function integer(value: unknown, maximum = Number.MAX_SAFE_INTEGER, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) return invalid();
  return value;
}
function boolean(value: unknown): boolean { return typeof value === 'boolean' ? value : invalid(); }
function uuid(value: unknown): string { return isKqSchoolUuid(value) ? value.toLowerCase() : invalid(); }
function time(value: unknown): string {
  const result = string(value, 64);
  return Number.isFinite(Date.parse(result)) ? result : invalid();
}
function sunday(value: unknown): string {
  const result = string(value, 10), parsed = new Date(result + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(parsed.getTime())
    || parsed.toISOString().slice(0, 10) !== result || parsed.getUTCDay() !== 0) return invalid();
  return result;
}
function event(value: unknown, serverNow: string): KqTournamentEvent {
  const data = object(value);
  if (data.timeZone !== 'Europe/Paris') return invalid();
  const result: KqTournamentEvent = { timeZone: 'Europe/Paris', isOpen: boolean(data.isOpen), editionDate: sunday(data.editionDate),
    opensAt: time(data.opensAt), closesAt: time(data.closesAt), nextOpensAt: time(data.nextOpensAt), awardAt: time(data.awardAt),
    participated: boolean(data.participated), completed: boolean(data.completed) };
  const now = Date.parse(serverNow), start = Date.parse(result.opensAt), end = Date.parse(result.closesAt);
  if (end <= start || end - start > 169 * 3600_000 || result.isOpen !== (now >= start && now < end) || Date.parse(result.awardAt) !== end
    || Date.parse(result.nextOpensAt) < start || (result.completed && !result.participated)) return invalid();
  return result;
}
function list(value: unknown, maximum: number): unknown[] {
  return Array.isArray(value) && value.length <= maximum ? value : invalid();
}
function option(value: unknown): string { return typeof value === 'string' && /^[a-d]$/.test(value) ? value : invalid(); }
function identity(value: unknown): KqTournamentIdentity {
  const data = object(value), avatarUrl = data.avatarUrl === null ? null : string(data.avatarUrl, 2048);
  if (avatarUrl !== null && !/^(?:\/(?!\/)|https:\/\/)/.test(avatarUrl)) return invalid();
  return { userId: uuid(data.userId), displayName: string(data.displayName, 128), avatarUrl };
}
function champion(value: unknown): KqTournamentChampion | null {
  if (value === null) return null;
  const data = object(value);
  if (isKqTournamentBotId(uuid(data.userId))) return invalid();
  return { ...identity(data), score: integer(data.score, 450), correctCount: integer(data.correctCount, 3),
    elapsedMs: integer(data.elapsedMs, 60_000), since: time(data.since), defenses: integer(data.defenses) };
}
function question(value: unknown): KqSchoolChallengeQuestion {
  const data = object(value), options = list(data.options, 4).map(item => {
    const choice = object(item);
    return { id: option(choice.id), text: string(choice.text) };
  });
  if (options.length !== 4 || new Set(options.map(item => item.id)).size !== 4) return invalid();
  if (data.difficulty !== 'easy' && data.difficulty !== 'medium') return invalid();
  const id = string(data.id, 80);
  if (!/^[a-z0-9-]+$/.test(id)) return invalid();
  const sources = list(data.sources, 30).map(item => {
    const source = object(item), url = string(source.url, 2048);
    if (!/^https:\/\//.test(url)) return invalid();
    const provenance = Object.fromEntries(['author', 'published', 'access', 'documentKind', 'passage', 'limitation']
      .filter(key => source[key] !== undefined).map(key => [key, string(source[key])]));
    return { id: string(source.id, 100), title: string(source.title), organization: string(source.organization),
      url, verifiedAt: string(source.verifiedAt, 64), ...provenance, ...(source.note === undefined ? {} : { note: string(source.note) }) };
  });
  if (!sources.length) return invalid();
  return { id, prompt: string(data.prompt), options, difficulty: data.difficulty, lessonId: string(data.lessonId, 100),
    ...(data.bankRevision === undefined ? {} : { bankRevision: string(data.bankRevision, 100) }),
    sectionId: string(data.sectionId, 100), sources, themeId: string(data.themeId, 100), level: integer(data.level, 4, 1) as 1 | 2 | 3 | 4,
    ...(data.buddyCodes === undefined ? {} : { buddyCodes: list(data.buddyCodes, 30).map(item => string(item, 100)) }) };
}

function qualification(value: unknown): KqTournamentQualification | null {
  if (value === null || value === undefined) return null;
  const raw = object(value);
  if (!['intro', 'format', 'answer', 'reveal', 'waiting', 'summary'].includes(String(raw.phase))) return invalid();
  const phase = raw.phase as KqTournamentQualification['phase'];
  const format = raw.format;
  if (format !== null && !isKqTournamentQualificationFormat(format)) return invalid();
  if ((phase === 'answer' || phase === 'reveal') !== (format !== null)) return invalid();
  const position = integer(raw.position, 2, 1) as 1 | 2;
  let question: KqTournamentQualification['question'] = null;
  if (phase === 'format' || phase === 'answer' || phase === 'reveal') {
    const current = object(raw.question);
    // Never pass preloaded options through the format gate, even if a storage response includes them.
    const options = format === 'duo' || format === 'carre' ? list(current.options, 4).map(item => {
      const data = object(item);
      return { id: option(data.id), text: string(data.text) };
    }) : [];
    const size = format === 'duo' ? 2 : format === 'carre' ? 4 : 0;
    if (options.length !== size || new Set(options.map(item => item.id)).size !== size) return invalid();
    question = { id: string(current.id, 80), theme: string(current.theme, 100), prompt: string(current.prompt),
      bankRevision: string(current.bankRevision, 100), options };
  }
  const resultCount = phase === 'waiting' || phase === 'summary' ? 2 : phase === 'reveal' ? position : position - 1;
  const results = list(raw.results, 2).slice(0, resultCount).map(item => {
    const row = object(item), formula = row.format;
    if (!isKqTournamentQualificationFormat(formula)) return invalid();
    const correct = boolean(row.correct), skipped = boolean(row.skipped), points = integer(row.points, 5);
    const sourceUrl = string(row.sourceUrl, 2048);
    if (!/^https:\/\//.test(sourceUrl) || (skipped && correct) || points !== (correct ? KQ_TOURNAMENT_QUALIFICATION_FORMATS[formula] : 0)) return invalid();
    return { questionId: string(row.questionId, 80), bankRevision: string(row.bankRevision, 100), format: formula,
      submitted: row.submitted === null ? null : string(row.submitted), skipped, correct, points,
      answer: string(row.answer), explanation: string(row.explanation), sourceUrl };
  });
  const score = integer(raw.score, 10);
  if (score !== results.reduce((total, item) => total + item.points, 0) || raw.maxScore !== 10 || raw.seats !== 3) return invalid();
  return { phase, position, score, maxScore: 10, seats: 3, question, format, results,
    qualified: raw.qualified === null ? null : boolean(raw.qualified), readyForNextRound: boolean(raw.readyForNextRound) };
}

/** Rebuild the public response instead of returning privileged RPC JSON verbatim. */
export function projectKqSchoolTournamentSnapshot(value: unknown, ownerId: string): KqTournamentSnapshot {
  const data = object(value);
  if (data.version !== 1 || data.ownerId !== ownerId) return invalid();
  let room: KqTournamentRoom | null = null;
  if (data.room !== null) {
    const raw = object(data.room);
    if (!['lobby', 'question', 'reveal', 'stage_result', 'champion_wait', 'complete', 'cancelled'].includes(String(raw.status))) return invalid();
    const players = list(raw.players, 4).map(item => {
      const player = object(item);
      const isBot = player.isBot === undefined ? false : boolean(player.isBot);
      const botCode = player.botCode ?? null, bot = getKqTournamentBot(botCode);
      if (isBot ? !bot || bot.userId !== player.userId || player.isReplay || player.replayRecordedAt !== null
        : botCode !== null || isKqTournamentBotId(uuid(player.userId))) return invalid();
      return { ...identity(player), seat: integer(player.seat, 4, 1), ready: boolean(player.ready), connected: boolean(player.connected),
        isBot, botCode: botCode as KqTournamentBotCode | null,
        isReplay: boolean(player.isReplay), replayRecordedAt: player.replayRecordedAt === null ? null : time(player.replayRecordedAt),
        isActive: boolean(player.isActive), stageScore: integer(player.stageScore, 450), stageElapsedMs: integer(player.stageElapsedMs, 60_000),
        score: integer(player.score, 1800), correctCount: integer(player.correctCount, 3), answered: boolean(player.answered) };
    });
    if (!players.some(player => player.userId === ownerId) || new Set(players.map(player => player.userId)).size !== players.length
      || new Set(players.map(player => player.seat)).size !== players.length) return invalid();
    if (players.some(player => player.isReplay !== (player.replayRecordedAt !== null) || (player.userId === ownerId && (player.isReplay || player.isBot)))) return invalid();
    const currentQuestion = raw.question === null ? null : question(raw.question);
    // Citation titles and URLs can name the correct choice before the round closes.
    const publicQuestion = currentQuestion && raw.status === 'question'
      ? { ...currentQuestion, sources: [] }
      : currentQuestion;
    let reveal: KqTournamentRoom['reveal'] = null;
    if (raw.reveal !== null) {
      // An answered player's correction must never disclose the answer to players still deciding.
      if (!['reveal', 'stage_result', 'complete'].includes(String(raw.status))) return invalid();
      const feedback = object(raw.reveal);
      const answers = list(feedback.answers, 4).map(item => {
        const answer = object(item);
        return { userId: uuid(answer.userId), optionId: answer.optionId === null ? null : option(answer.optionId),
          isCorrect: boolean(answer.isCorrect), awardedPoints: integer(answer.awardedPoints, 150), elapsedMs: integer(answer.elapsedMs, 20_000) };
      });
      if (new Set(answers.map(answer => answer.userId)).size !== answers.length
        || answers.some(answer => !players.some(player => player.userId === answer.userId))) return invalid();
      reveal = { question: question(feedback.question), correctOptionId: option(feedback.correctOptionId), explanation: string(feedback.explanation), answers };
    }
    const openedAt = raw.openedAt === null ? null : time(raw.openedAt), closesAt = raw.closesAt === null ? null : time(raw.closesAt);
    const qualificationState = qualification(raw.qualification);
    const qualificationRound = raw.stage === 1 && qualificationState !== null;
    if (raw.status === 'question' && (!openedAt || (qualificationRound
      ? publicQuestion !== null || closesAt !== null || reveal !== null
      : !publicQuestion || !closesAt || Date.parse(closesAt) <= Date.parse(openedAt)))) return invalid();
    const eliminatedIds = list(raw.eliminatedIds, 4).map(uuid), winnerId = raw.winnerId === null ? null : uuid(raw.winnerId);
    if (eliminatedIds.some(id => !players.some(player => player.userId === id)) || (winnerId && !players.some(player => player.userId === winnerId))) return invalid();
    room = { id: uuid(raw.id), status: raw.status as KqTournamentRoom['status'], stage: integer(raw.stage, 4, 1),
      editionDate: raw.editionDate === null ? null : sunday(raw.editionDate), resultEditionDate: raw.resultEditionDate === null ? null : sunday(raw.resultEditionDate), autofillAt: raw.autofillAt === null ? null : time(raw.autofillAt),
      questionNumber: integer(raw.questionNumber, 3), availableReplays: integer(raw.availableReplays), players, question: publicQuestion, openedAt, closesAt,
      nextAt: raw.nextAt === null ? null : time(raw.nextAt), ownAnswerId: raw.ownAnswerId === null ? null : option(raw.ownAnswerId),
      reveal, championTarget: champion(raw.championTarget), winnerId, eliminatedIds, titleWon: boolean(raw.titleWon),
      reason: raw.reason === null ? null : string(raw.reason, 500), ...(raw.qualification === undefined ? {} : { qualification: qualificationState }) };
  }
  const leaderboard = list(data.leaderboard, 50).map(item => {
    const row = object(item);
    if (isKqTournamentBotId(uuid(row.userId))) return invalid();
    return { ...identity(row), rank: integer(row.rank, Number.MAX_SAFE_INTEGER, 1), tournaments: integer(row.tournaments),
      finals: integer(row.finals), titles: integer(row.titles), bestScore: integer(row.bestScore, 1800) };
  });
  const serverNow = time(data.serverNow);
  const weeklyLeaderboard = list(data.weeklyLeaderboard, 50).map(item => {
    const row = object(item);
    if (isKqTournamentBotId(uuid(row.userId))) return invalid();
    return { ...identity(row), rank: integer(row.rank, 50, 1), score: integer(row.score, 450), correctCount: integer(row.correctCount, 3),
      elapsedMs: integer(row.elapsedMs, 60_000), completedAt: time(row.completedAt) };
  });
  if (new Set(weeklyLeaderboard.map(row => row.userId)).size !== weeklyLeaderboard.length) return invalid();
  return { version: 1, ownerId, serverNow, event: event(data.event, serverNow), champion: champion(data.champion), leaderboard, weeklyLeaderboard, room, replayed: boolean(data.replayed) };
}
