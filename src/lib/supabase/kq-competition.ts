import "server-only";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { createSupabaseServiceClient } from "./admin";
import { getKqPlayerOwnedBuddies } from "./kanab-quest-backend";
import { arenaPublicPlayerKey } from "../arena-public-player-key";
import { isKqMaintenanceEnabled } from "../kq-maintenance";
import { getKqBuddieRotationRemaining } from "../kanab-quest-buddie-rotation";
import { KQ_BUDDIES, KQ_STAGES, type KqGameState } from "../kanab-quest-game";
import { KQ_COMPETITION_CARD_CATALOG, getKqCompetitionCardAction, validateKqCompetitionDeck } from "../kq-competition-cards";
import { KQ_COMPETITION_VERSION, type CompetitionAttempt, type CompetitionBoard, type CompetitionAction, type CompetitionCard, type CompetitionMode, type CompetitionResult } from "../kq-competition-contract";
import { competitionResult, competitionScenarioSeed, competitionSituation, competitionStabilize, startCompetition, stepCompetition } from "../kq-competition-engine";
import { competitionClock, competitionClosesAt } from "../kq-competition-clock";

const attemptsTable = "kq_competition_attempts";
const receiptTable = "kq_competition_receipts";
const attemptColumns = "id,owner_id,mode,day,revision,buddie_code,state,result,submitted_at";
type FrozenBuddy = { code: string; name: string; rarity: string; imageUrl: string; advantage: number };
type Row = { id: string; owner_id: string; mode: CompetitionMode; day: string; revision: number; buddie_code: string; state: KqGameState & { competitionBuddy?: FrozenBuddy }; result: CompetitionResult | null; submitted_at: string | null };
type Inventory = Record<string, { copies: number; imageUrl: string }>;
const playerLabel = (owner: string) => "Chanvrier " + arenaPublicPlayerKey(owner).slice(0, 8).toUpperCase();
export const isCompetitionRankedOpen = () => !isKqMaintenanceEnabled() && process.env.KQ_COMPETITION_RANKED_ENABLED === "true";

export class CompetitionConflict extends Error {}
function checked<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw new Error("competition_persistence_unavailable");
  return result.data;
}

async function inventory(owner: string): Promise<Inventory> {
  const db = createSupabaseServiceClient();
  const definitions = checked(await db.from("lottery_card_definitions")
    .select("id,code,image_url").in("code", KQ_COMPETITION_CARD_CATALOG.map(card => card.code))) ?? [];
  if (!definitions.length) return {};
  const counts = checked(await db.rpc("rpc_kq_card_copy_counts", { p_user_id: owner, p_definition_ids: definitions.map(card => card.id) }));
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw new Error("competition_inventory_unavailable");
  return Object.fromEntries(definitions.map(card => [card.code, { copies: Number(counts[card.id]) || 0, imageUrl: card.image_url ?? "" }]));
}

function displayCard(card: (typeof KQ_COMPETITION_CARD_CATALOG)[number], stock: Inventory): CompetitionCard {
  return { code: card.code, name: card.name, rarity: card.rarityLabel, description: card.description, timing: card.window, xp: card.xpCost, imageUrl: stock[card.code]?.imageUrl };
}

function publicAttempt(row: Row, stock: Inventory, clock: ReturnType<typeof competitionClock>): CompetitionAttempt {
  const s = row.state;
  const buddy = KQ_BUDDIES.find(candidate => candidate.code === row.buddie_code);
  const deck = new Set([...s.deckCodes, ...KQ_COMPETITION_CARD_CATALOG.filter(c => c.status === "reserve" && (s.revealedPest || s.usedCards.includes(c.code)) && s.collectionCodes.includes(c.code)).map(c => c.code)]);
  return {
    id: row.id, revision: row.revision, mode: row.mode, day: row.day, closesAt: competitionClosesAt(row.day),
    phase: s.phase, stageIndex: s.stageIndex, stage: KQ_STAGES[s.stageIndex],
    buddieCode: row.buddie_code, buddieName: s.varietyName, buddieAdvantage: s.competitionBuddy?.advantage ?? buddy?.advantageLevel ?? 0,
    xp: s.xp, quality: s.quality, pressure: s.pressure, dice: s.dice, history: s.history,
    notices: (s.effectNotices ?? []).filter(notice => !notice.startsWith("Récolte estimée :")),
    situation: competitionSituation(s) ?? null, stabilize: competitionStabilize(s),
    cards: KQ_COMPETITION_CARD_CATALOG.filter(c => deck.has(c.code)).map(c => ({
      ...displayCard(c, stock), used: s.usedCards.includes(c.code), ...getKqCompetitionCardAction(s, c.code),
    })),
    result: row.result, submitted: row.submitted_at !== null,
    expired: row.mode === "ranked" && row.day !== clock.day && row.submitted_at === null,
  };
}

export async function getCompetitionBoard(owner: string): Promise<CompetitionBoard> {
  const db = createSupabaseServiceClient();
  const clock = competitionClock();
  const [stock, owned, rated, practice, rank] = await Promise.all([
    inventory(owner), getKqPlayerOwnedBuddies(owner),
    db.from(attemptsTable).select(attemptColumns).eq("owner_id", owner).eq("version", KQ_COMPETITION_VERSION).eq("mode", "ranked")
      .order("created_at", { ascending: false }).limit(32).then(r => (checked(r) ?? []) as Row[]),
    db.from(attemptsTable).select(attemptColumns).eq("owner_id", owner).eq("version", KQ_COMPETITION_VERSION).eq("mode", "practice")
      .order("created_at", { ascending: false }).limit(1).maybeSingle().then(r => checked(r) as Row | null),
    db.rpc("rpc_kq_competition_complete_ranking", { p_owner: owner, p_from: clock.rankingFrom }).then(r => checked(r) as { calculating: boolean; ranking: Array<{rank:number;owner_id:string;wins:number;duels:number}> }),
  ]);
  if (typeof rank?.calculating !== "boolean" || !Array.isArray(rank.ranking)) throw new Error("competition_ranking_unavailable");
  const ranked = rated.find(row => row.day === clock.day) ?? rated[0];
  const recent = rated.filter(row => row.day !== clock.day).slice(0, 2).map(row => row.buddie_code);
  const ownEntries = rated.filter(row => row.submitted_at).map(row => row.id);
  const duels = ownEntries.length ? checked(await db.from("kq_competition_duels").select("day,a,b,winner,rounds")
    .eq("version", KQ_COMPETITION_VERSION).or(`a.in.(${ownEntries.join(",")}),b.in.(${ownEntries.join(",")})`)
    .order("day", { ascending: false }).order("a", { ascending: true }).order("b", { ascending: true }).limit(30)) ?? [] : [];
  const ownSet = new Set(ownEntries);
  const rivalIds = [...new Set(duels.map(d => ownSet.has(d.a) ? d.b : d.a))];
  const rivals = rivalIds.length ? checked(await db.from(attemptsTable).select("id,owner_id").in("id", rivalIds)) ?? [] : [];
  const players = new Map(rivals.map(row => [row.id, playerLabel(row.owner_id)]));
  return {
    day: clock.day, closesAt: clock.closesAt, rankedOpen: isCompetitionRankedOpen(),
    buddies: owned.flatMap(entry => {
      const buddy = KQ_BUDDIES.find(b => b.code === entry.code);
      return buddy ? [{ code: entry.code, name: entry.name, rarity: entry.rarity, imageUrl: entry.imageUrl,
        advantage: buddy.advantageLevel, available: getKqBuddieRotationRemaining(entry.code, recent) === 0 }] : [];
    }),
    cards: KQ_COMPETITION_CARD_CATALOG.filter(c => c.status === "deck" && (stock[c.code]?.copies ?? 0) > 0).map(c => displayCard(c, stock)),
    ranked: ranked ? publicAttempt(ranked, stock, clock) : null,
    practice: practice ? publicAttempt(practice, stock, clock) : null,
    rankingCalculating: rank.calculating,
    ranking: rank.ranking.map(row => ({ rank: row.rank, player: playerLabel(row.owner_id), wins: row.wins, duels: row.duels, own: row.owner_id === owner })),
    duels: duels.map(d => {
      const wasA = ownSet.has(d.a);
      const rounds = (d.rounds as Array<{ label: string; winner: string; tieBreak?: boolean }>).map((round, index) => ({
        label: round.label ?? `Manche ${index + 1}`, won: round.winner === (wasA ? "player" : "opponent"), tieBreak: round.tieBreak === true,
      }));
      return { day: d.day, opponent: players.get(wasA ? d.b : d.a) ?? "Adversaire", won: ownSet.has(d.winner),
        roundsWon: rounds.filter(round => round.won).length, rounds };
    }),
  };
}

export async function runCompetitionAction(owner: string, cmd: CompetitionAction) {
  const db = createSupabaseServiceClient();
  const { key, ...changes } = cmd;
  const signature = createHash("sha256").update(JSON.stringify(changes)).digest("hex");
  const receipt = checked(await db.from(receiptTable).select("signature").eq("owner_id", owner).eq("request_key", key).maybeSingle());
  if (receipt) {
    if (receipt.signature !== signature) throw new CompetitionConflict("Cette action ne correspond pas au reçu.");
    return getCompetitionBoard(owner);
  }
  let status: unknown;
  if (cmd.action === "start") {
    if (cmd.mode === "ranked" && !isCompetitionRankedOpen()) throw new CompetitionConflict("Le classement n’est pas ouvert. Tu peux t’entraîner.");
    const [stock, buddies] = await Promise.all([inventory(owner), getKqPlayerOwnedBuddies(owner)]);
    const owned = buddies.find(b => b.code === cmd.buddieCode);
    const profile = KQ_BUDDIES.find(b => b.code === cmd.buddieCode);
    if (!owned || !profile) throw new CompetitionConflict("Ce Buddie n’est pas dans ta collection.");
    let deck: string[];
    try { deck = validateKqCompetitionDeck(cmd.deck, Object.fromEntries(Object.entries(stock).map(([code, value]) => [code, value.copies]))); }
    catch (error) { throw new CompetitionConflict((error as Error).message); }
    const now = new Date();
    const clock = competitionClock(now);
    const initial = startCompetition(cmd.mode === "ranked" ? competitionScenarioSeed(clock.day) : randomInt(100000), cmd.buddieCode, deck, now.toISOString());
    const state = { ...initial, competitionBuddy: { code: owned.code, name: owned.name, rarity: owned.rarity, imageUrl: owned.imageUrl, advantage: profile.advantageLevel }, challengeDayKey: clock.day, collectionCodes: [...deck, ...KQ_COMPETITION_CARD_CATALOG
      .filter(c => c.status === "reserve" && (stock[c.code]?.copies ?? 0) > 0).map(c => c.code)] };
    status = checked(await db.rpc("rpc_kq_competition_start", { p_id: randomUUID(), p_owner: owner, p_mode: cmd.mode,
      p_key: key, p_signature: signature, p_buddie: cmd.buddieCode, p_state: state }));
  } else {
    const row = checked(await db.from(attemptsTable).select(attemptColumns).eq("id", cmd.attemptId).eq("owner_id", owner)
      .eq("version", KQ_COMPETITION_VERSION).maybeSingle()) as Row | null;
    if (!row) throw new CompetitionConflict("Partie introuvable.");
    if (row.revision !== cmd.revision) {
      const currentReceipt = checked(await db.from(receiptTable).select("signature").eq("owner_id", owner).eq("request_key", key).maybeSingle());
      if (currentReceipt?.signature === signature) return getCompetitionBoard(owner);
      throw new CompetitionConflict("La partie a avancé. Recharge l’étape enregistrée.");
    }
    if (cmd.action === "submit" && (!row.result || row.mode !== "ranked" || !isCompetitionRankedOpen())) {
      throw new CompetitionConflict("Ce résultat ne peut pas être inscrit.");
    }
    if (cmd.action === "card") {
      const permission = getKqCompetitionCardAction(row.state, cmd.code);
      if (!permission.allowed) throw new CompetitionConflict(permission.reason);
    }
    const state = stepCompetition(row.state, cmd);
    if (state === row.state && cmd.action !== "submit") {
      // The command might have committed concurrently between the first receipt and the read.
      const replay = checked(await db.from(receiptTable).select("signature").eq("owner_id", owner).eq("request_key", key).maybeSingle());
      if (replay?.signature === signature) return getCompetitionBoard(owner);
      throw new CompetitionConflict("Cette action n’est pas disponible à cette étape.");
    }
    status = checked(await db.rpc("rpc_kq_competition_move", { p_owner: owner, p_id: cmd.attemptId, p_key: key, p_signature: signature,
      p_revision: cmd.revision, p_state: state, p_result: competitionResult(state), p_submit: cmd.action === "submit" }));
  }
  if (status !== "ok") {
    const errors: Record<string, string> = { conflict: "La partie a avancé dans un autre onglet.", expired: "La session de 21 h est clôturée.",
      not_found: "Partie introuvable.", rotation: "Choisis un autre Buddie pour la prochaine tentative classée.",
      already_started: "Une tentative est déjà enregistrée. Reprends-la.", invalid: "Cette action n’est pas disponible." };
    if (typeof status === "string" && status in errors) throw new CompetitionConflict(errors[status]);
    throw new Error("competition_persistence_unavailable");
  }
  return getCompetitionBoard(owner);
}
