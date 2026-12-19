import { describe, expect, it } from "vitest";
import { KQ_STAGES } from "@/lib/kanab-quest-game";
import type { CompetitionAttempt } from "@/lib/kq-competition-contract";
import { getLoicDiceProof, getLoicDiceStep } from "./kq-competition-loic";
import { canReplaceLoicDiceExample, readLoicDiceExample, restoreLoicDiceExample, serializeLoicDiceExample, startLoicDiceExample, stepLoicDiceExample } from "./kq-competition-loic-example";

const history = KQ_STAGES.map((stage, i) => ({
  stage, situation:"fixture", dice:[2,4,5] as [number, number, number], total:2,
  target:2, outcome:i === 4 ? "failure" as const : "success" as const, trait:"fixture",
}));
const attempt: CompetitionAttempt = {
  id:"known-attempt", revision:20, mode:"practice", day:"2026-12-18", closesAt:"2026-12-18T19:00:00Z",
  phase:"complete", stageIndex:5, stage:KQ_STAGES[5], buddieCode:"fixture", buddieName:"Buddie test",
  buddieAdvantage:1, xp:5, quality:7, pressure:0, dice:null, stabilize:{allowed:false,reason:"fixture"},
  situation:null, notices:[], history, cards:[], result:{score:7,stats:{appearance:70,aroma:70,vigor:70,mastery:70,regularity:70}},
  submitted:false, expired:false,
};
const situation: Parameters<typeof getLoicDiceStep>[0] = {
  tab:"play", mode:"practice", attempt, choosing:false, canChooseBuddie:true,
  visibleBuddyAvailable:true, hasBuddie:true, busy:false, unknown:false, practiceContext:true,
};

describe("proofs for Loïc's Dice Table", () => {
  it("counts unique confirmed stages and accepts a non-winning practice attempt without subscribing", () => {
    expect(getLoicDiceProof(attempt)).toEqual({resolved:6,practiceAttemptId:"known-attempt"});
    expect(getLoicDiceProof({...attempt,history:[...history.slice(0,5),history[0]]})).toEqual({resolved:5,practiceAttemptId:undefined});
    expect(getLoicDiceProof({...attempt,phase:"resolved", result:null})).toEqual({resolved:6,practiceAttemptId:undefined});
    expect(getLoicDiceProof({...attempt,mode:"ranked",submitted:true})).toEqual({resolved:6,practiceAttemptId:undefined});
    expect(getLoicDiceProof(null)).toEqual({resolved:0,practiceAttemptId:undefined});
  });
  it("points at the phase's real action on each of the six stages", () => {
    for (const [stageIndex, stage] of KQ_STAGES.entries()) {
      for (const [phase, target] of [["prepare","roll"],["rolled","resolve"],["resolved","next"]] as const) {
        expect(getLoicDiceStep({...situation,attempt:{...attempt,phase,stageIndex,stage,result:null,history:history.slice(0,stageIndex)}}).target).toBe(target);
      }
    }
  });
  it("never points at a disabled action while the server is resolving, or an expired attempt", () => {
    expect(getLoicDiceStep({...situation,busy:true,unknown:true}).target).toBeUndefined();
    expect(getLoicDiceStep({...situation,busy:true}).target).toBeUndefined();
    expect(getLoicDiceStep({...situation,unknown:true}).target).toBe("check");
    expect(getLoicDiceStep({...situation,attempt:{...attempt,phase:"prepare",expired:true}}).target).toBeUndefined();
    expect(getLoicDiceStep({...situation,choosing:true,hasBuddie:false,canChooseBuddie:false}).target).toBeUndefined();
    expect(getLoicDiceStep({...situation,choosing:true,hasBuddie:false,canChooseBuddie:false,canStartExample:true}).target).toBe("example");
  });
  it("allows a start without cards and never directs the user to subscribe a ranked score", () => {
    expect(getLoicDiceStep({...situation,choosing:true}).target).toBe("start");
    expect(getLoicDiceStep({...situation,choosing:true,hasBuddie:false}).target).toBe("buddie");
    expect(getLoicDiceStep({...situation,tab:"modes"}).target).toBe("practice");
    const calculated = getLoicDiceStep({...situation,mode:"ranked",attempt:{...attempt,mode:"ranked"}});
    expect(calculated.target).toBeUndefined();
    expect(calculated.instruction).toContain("n’est pas inscrit");
    expect(getLoicDiceStep({...situation,mode:"ranked",attempt:{...attempt,mode:"ranked",submitted:true}}).target).toBe("ranking");
  });
});

it("lets a no-Buddie player try all six phases without a server attempt", () => {
  const clock={day:"2026-12-18",closesAt:"2026-12-18T19:00:00Z"};
  let example=startLoicDiceExample("test","2026-12-18T00:00:00Z");
  expect(stepLoicDiceExample(example,"resolve")).toBe(example);
  for (const stage of KQ_STAGES) {
    expect(readLoicDiceExample(example,clock)).toMatchObject({stage,phase:"prepare",cards:[],submitted:false});
    example=stepLoicDiceExample(example,"roll");
    expect(readLoicDiceExample(example,clock).phase).toBe("rolled");
    expect(getLoicDiceProof(readLoicDiceExample(example,clock)).practiceAttemptId).toBeUndefined();
    example=stepLoicDiceExample(example,"resolve");
    expect(readLoicDiceExample(example,clock).history.at(-1)?.stage).toBe(stage);
    example=stepLoicDiceExample(example,"next");
  }
  const restored=restoreLoicDiceExample(serializeLoicDiceExample(example));
  expect(restored).toEqual(example);
  expect(restored?.state.competitionScoringVersion).toBe(2);
  const old = restoreLoicDiceExample('{"version":1,"id":"test","startedAt":"2026-12-18T00:00:00Z","steps":1}');
  expect(old?.state.phase).toBe("rolled");
  expect(old?.state.competitionScoringVersion).toBeUndefined();
  expect(canReplaceLoicDiceExample(serializeLoicDiceExample(example))).toBe(true);
  expect(canReplaceLoicDiceExample('{"version":2,"id":"future-draft"}')).toBe(false);
  expect(restoreLoicDiceExample('{"version":1,"id":"test","startedAt":"2026-12-18T00:00:00Z","steps":19}')).toBeNull();
  const done=readLoicDiceExample(example,clock);
  expect(done).toMatchObject({id:"loic-example:test",phase:"complete",submitted:false});
  expect(getLoicDiceProof(done)).toEqual({resolved:6,practiceAttemptId:"loic-example:test"});
});

describe("Les mains prêtées par Loïc", () => {
  const clock = { day: "2026-12-18", closesAt: "2026-12-18T20:00:00Z" };
  const make = (size: 2 | 6) => startLoicDiceExample("hand-" + size, "2026-12-18T00:00:00Z", size);

  it.each([2, 6] as const)("permet de découvrir chacune des %i cartes en six étapes", size => {
    let ex = make(size);
    const available = new Set<string>();
    for (let stage = 0; stage < 6; stage++) {
      for (const action of ["roll", "resolve", "next"]) {
        const view = readLoicDiceExample(ex, clock);
        expect(view.cards).toHaveLength(size);
        expect(view.mode).toBe("practice");
        expect(view.submitted).toBe(false);
        for (const card of view.cards) if (card.allowed) available.add(card.code);
        ex = stepLoicDiceExample(ex, action);
      }
    }
    expect(available.size).toBe(size);
    expect(ex.state.history).toHaveLength(6);
    expect(readLoicDiceExample(ex, clock).result).not.toBeNull();
    expect(restoreLoicDiceExample(serializeLoicDiceExample(ex))).toEqual(ex);
  });

  it.each([2, 6] as const)("rejoue une réaction de la main de %i sans accepter les données de partie stockées", size => {
    let ex = make(size);
    for (const action of ["roll", "resolve", "next", "roll"]) ex = stepLoicDiceExample(ex, action);
    const used = stepLoicDiceExample(ex, "BOTTE-006");
    expect(used.state.usedCards).toEqual(["BOTTE-006"]);
    expect(used.state.xp).toBe(ex.state.xp - 2);
    expect(stepLoicDiceExample(used, "BOTTE-006")).toBe(used);
    expect(stepLoicDiceExample(used, "submit")).toBe(used);
    const raw = serializeLoicDiceExample(used);
    expect(canReplaceLoicDiceExample(raw, size)).toBe(true);
    expect(canReplaceLoicDiceExample(raw, size === 2 ? 6 : 2)).toBe(false);
    expect(restoreLoicDiceExample(JSON.stringify({ ...JSON.parse(raw), state: { xp: 9999 } }))).toEqual(used);
    for (const moves of [["BOTTE-012"], ["resolve"], ["submit"], Array(31).fill("roll"), [...used.moves, "BOTTE-006"]]) {
      expect(restoreLoicDiceExample(JSON.stringify({ ...JSON.parse(raw), moves }))).toBeNull();
    }
  });

  it("réserve la stabilisation à la préparation et applique le même coût que la Table", () => {
    let ex = make(6);
    for (const action of ["roll", "resolve", "next"]) ex = stepLoicDiceExample(ex, action);
    expect(readLoicDiceExample(ex, clock).stabilize.allowed).toBe(true);
    const stable = stepLoicDiceExample(ex, "stabilize");
    expect(stable.state.xp).toBe(ex.state.xp - 2);
    expect(stable.state.pressure).toBe(ex.state.pressure - 1);
    expect(stepLoicDiceExample(stable, "stabilize")).toBe(stable);
    expect(restoreLoicDiceExample(serializeLoicDiceExample(stable))).toEqual(stable);
  });
});
