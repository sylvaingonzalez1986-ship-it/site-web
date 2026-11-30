import 'server-only';
import { createSupabaseServiceClient } from './admin';
import { getArenaRankingAvatars } from './arena-ranking-avatars';
import { isKqSchoolUuid } from '../kanab-quest-school';
import { KqSchoolError } from '../kanab-quest-school-server';
import { createKqSchoolQuizShowPlan, createKqSchoolTournamentPlan } from '../kanab-quest-school-tournament-server';
import { parseKqSchoolTournamentCommand, type KqTournamentCommand, type KqTournamentIdentity,
  type KqTournamentSnapshot } from '../kanab-quest-school-tournament';
import { projectKqSchoolTournamentSnapshot } from '../kanab-quest-school-tournament-snapshot';
import { getKqTournamentBot } from '../kanab-quest-school-tournament-bots';

export async function getKqSchoolTournament(ownerId: string, input?: KqTournamentCommand): Promise<KqTournamentSnapshot> {
  if (!isKqSchoolUuid(ownerId)) throw new KqSchoolError('Session invalide.', 401);
  const owner = ownerId.toLowerCase(), command = input === undefined ? null : parseKqSchoolTournamentCommand(input);
  if (input !== undefined && !command) throw new KqSchoolError('Action de tournoi invalide.', 400, 'school_tournament_invalid');
  // Operational rollback for new rooms. Existing rooms always resume their persisted version.
  const legacyRooms = process.env.KQ_QUIZ_SHOW_LEGACY_ROOMS === '1';
  const createPlan = legacyRooms ? createKqSchoolTournamentPlan : createKqSchoolQuizShowPlan;
  const plan = command?.action === 'join' ? createPlan() : null;
  const { data, error } = await createSupabaseServiceClient().rpc('rpc_kq_school_tournament', { p_user_id: owner, p_command: command, p_plan: plan });
  if (error) {
    if (/\bschool_tournament_closed\b/.test(error.message)) {
      throw new KqSchoolError('Le tournoi ouvre le dimanche, de 0 h à minuit, à l’heure de Paris.', 409, 'school_tournament_closed');
    }
    if (/\bschool_tournament_not_ready\b/.test(error.message)) {
      throw new KqSchoolError('Signale que tu es prêt avant de compléter les places.', 409, 'school_tournament_not_ready');
    }
    if (/\bschool_tournament_replays_unavailable\b/.test(error.message)) {
      throw new KqSchoolError('Aucune session enregistrée disponible pour ces places. Attends d’autres joueurs.', 409, 'school_tournament_replays_unavailable');
    }
    if (/\bschool_tournament_already_champion\b/.test(error.message)) {
      throw new KqSchoolError('Tu es déjà champion. Ton score attend les finalistes.', 409, 'school_tournament_already_champion');
    }
    const conflict = /\b(school_tournament_(?:room_changed|request_mismatch|answer_locked|format_locked|format_required|question_changed|full|not_active))\b/.exec(error.message)?.[1];
    if (conflict === 'school_tournament_format_locked') throw new KqSchoolError('La formule est déjà verrouillée pour cette question.', 409, conflict);
    if (conflict === 'school_tournament_format_required') throw new KqSchoolError('Choisis une formule avant de valider ta réponse.', 409, conflict);
    if (conflict) throw new KqSchoolError(conflict === 'school_tournament_answer_locked'
      ? 'Cette réponse est déjà fixée. Retrouve le tournoi enregistré.' : 'Le tournoi a changé. Retrouve son état avant de continuer.', 409, conflict);
    const invalidCode = /\b(school_tournament_(?:invalid|invalid_plan))\b/.exec(error.message)?.[1];
    if (invalidCode) throw new KqSchoolError('Action de tournoi invalide.', 400, invalidCode);
    throw new Error('[tournament] storage unavailable');
  }
  const result = projectKqSchoolTournamentSnapshot(data, owner);
  if (legacyRooms) result.qualificationEnabled = false;
  for (const player of result.room?.players ?? []) {
    if (player.isBot) {
      const bot = getKqTournamentBot(player.botCode)!;
      player.avatar = bot.avatar; player.avatarUrl = null; player.displayName = bot.displayName;
    }
  }
  const identities: KqTournamentIdentity[] = [...(result.room?.players.filter(player => !player.isBot) ?? []), ...result.leaderboard, ...result.weeklyLeaderboard];
  if (result.champion) identities.push(result.champion);
  if (result.room?.championTarget) identities.push(result.room.championTarget);
  const avatars = await getArenaRankingAvatars([...new Set(identities.map(item => item.userId))]);
  for (const item of identities) {
    const profile = avatars.get(item.userId);
    // The existing avatar reader projects only public appearance attributes.
    item.avatar = profile ? { gender: profile.gender, clothing: profile.clothing, skin: profile.skin,
      ...(profile.appearance ? { appearance: profile.appearance } : {}) } : null;
  }
  return result;
}
