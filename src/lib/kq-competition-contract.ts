import type { KqFlowerCard } from "./kanab-quest-battle";
import type { KqGameState, KqStage } from "./kanab-quest-game";

export const KQ_COMPETITION_VERSION = 1;
export const KQ_COMPETITION_DECK_LIMIT = 6;
export const KQ_COMPETITION_API = "/api/arena/placard/competition";
export type CompetitionMode = "practice" | "ranked";
export type CompetitionStats = KqFlowerCard["stats"];
export type CompetitionResult = { score: number; stats: CompetitionStats };
export type CompetitionCard = { code: string; name: string; rarity: string; description: string; timing: string; xp: number; imageUrl?: string };
export type CompetitionBuddy = { code: string; name: string; rarity: string; imageUrl: string; advantage: number; available: boolean };
export type CompetitionArtwork = { src: string; alt: string };
export type CompetitionAttempt = {
  id: string;
  revision: number;
  mode: CompetitionMode;
  day: string;
  closesAt: string;
  phase: KqGameState["phase"];
  stageIndex: number;
  stage: KqStage;
  buddieCode: string;
  buddieName: string;
  buddieAdvantage: number;
  xp: number;
  quality: number;
  pressure: number;
  dice: KqGameState["dice"];
  stabilize: { allowed: boolean; reason: string };
  situation: { code?: string; name: string; story: string; target: number; artwork?: CompetitionArtwork;
    verdict?: { label: string; trait: string; artwork: CompetitionArtwork } } | null;
  notices: string[];
  history: KqGameState["history"];
  cards: Array<CompetitionCard & { used: boolean; allowed: boolean; reason: string }>;
  result: CompetitionResult | null;
  submitted: boolean;
  expired: boolean;
};
export type CompetitionDuel = { day: string; opponent: string; won: boolean; roundsWon: number; rounds: Array<{ label: string; won: boolean; tieBreak: boolean }> };
export type CompetitionRank = { rank: number; player: string; wins: number; duels: number; own: boolean };
export type CompetitionBoard = {
  closesAt: string;
  day: string;
  rankedOpen: boolean;
  buddies: CompetitionBuddy[];
  cards: CompetitionCard[];
  ranked: CompetitionAttempt | null;
  practice: CompetitionAttempt | null;
  duels: CompetitionDuel[];
  ranking: CompetitionRank[];
  rankingCalculating: boolean;
};
export type CompetitionAction = (
  | { action: "start"; mode: CompetitionMode; buddieCode: string; deck: string[] }
  | { action: "card"; attemptId: string; revision: number; code: string }
  | { action: "roll" | "resolve" | "next" | "submit" | "stabilize"; attemptId: string; revision: number }
) & { key: string };
