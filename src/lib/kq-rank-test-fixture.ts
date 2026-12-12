import type { ArenaCustomerRewardPool } from "@/components/contest/ArenaCustomerRewards";
import { ARENA_FORMULA_VERSION, calculateArenaScore } from "./arena-ranking";
import { buildArenaCustomerRewardPreview } from "./arena-customer-rewards";
import { rankSummary } from "./kq-rank";
import { getArenaRewardMilestone } from "./arena-reward-presentation";

export function makeRankFixture(size: number, mode: "tie" | "ineligible" | "settled" | "surprise" | "normal" = "normal", poolGrams = 120.5): ArenaCustomerRewardPool {
  const view = mode === "surprise" || mode === "tie" ? size : mode === "ineligible" ? 1 : Math.min(size,3);
  const standings = Array.from({length:size}, (_,i)=>{
    const rank = mode === "tie" && i >= 9 ? 10 : i+1;
    const excluded = mode === "ineligible" && i === 0;
    const tastedFlowerCount = excluded ? 0 : Math.min(5,size-rank+1);
    const duelSeasonPoints = excluded ? 50 : 0;
    const businessScore = excluded ? 600 + size : size - rank;
    const score = calculateArenaScore({tastedFlowerCount,duelSeasonPoints,businessScore});
    return {
      playerId:"test-"+String(i+1).padStart(6,"0"), pseudo:i+1 === view ? "Toi" : "Ferme "+(i+1),
      leaderboardRank: rank, rating:1000, wins:0,losses:excluded ? 1 : 0, tastedFlowerCount, duelSeasonPoints, businessScore,
      rankingFormulaVersion:ARENA_FORMULA_VERSION, notebookScore:score.notebook,placardScore:score.placard,score:score.total,
    };
  });
  const result = buildArenaCustomerRewardPreview(poolGrams,standings);
  const me = standings[view-1];
  const winner = result.rankingWinners.find(row=>row.playerId===me?.playerId);
  const candidate = result.surpriseCandidates.some(row=>row.playerId===me?.playerId);
  return {
    seasonCode:"Essai privé",rankingFormulaVersion:ARENA_FORMULA_VERSION,formulaVersion:"arena-customer-dice-v2",
    status:mode==="settled"?"settled":"active",startsAt:null,endsAt:mode==="settled"?"2026-01-15T20:00:00Z":null,
    updatedAt:"2026-01-15T20:00:00Z",summary:rankSummary(standings,me?.playerId),
    viewer:{rank:me?.leaderboardRank??null, battles:me?.losses??0,tastedFlowerCount:me?.tastedFlowerCount??0,
      estimatedGrams:winner?.grams??null,eligible:Boolean(winner||candidate),
      grant:mode==="settled" && winner?.grams ? {kind:"ranking",grams:winner.grams}: null},
    poolGrams,wholePoolGrams:result.wholePoolGrams,carriedGrams:result.carriedGrams,
    minimumHumanBattles:result.minBattles,minimumTastedFlowers:1,eligiblePlayers:result.eligiblePlayers,
    milestone:getArenaRewardMilestone(poolGrams),contributionRateBps:100,currentWeekGrams:0,
    weeklyDice:{startsOn:null,endsOn:null,rollCount:0,average:null,rateBps:100,eligibleFlowerGrams:0,contributionGrams:0},
    topRewards:result.rankingWinners.filter(w=>w.grams>0).map(w=>({entryKey:w.playerId,leaderboardRank:w.leaderboardRank,
      rewardRank:w.rewardRank,pseudo:w.pseudo,shareBps:w.shareBps,estimatedGrams:w.grams,tiedPlayers:w.tiedPlayers,occupiedThroughRank:w.occupiedThroughRank})),
    surpriseReward:{shareBps:1000,estimatedGrams:result.surprisePoolGrams,eligiblePlayers:result.surpriseCandidates.length,oneChancePerCustomer:true},
  };
}
