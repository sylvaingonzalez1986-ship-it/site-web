import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { competitionResult, competitionScenarioSeed, startCompetition, stepCompetition } from "../kq-competition-engine";
import { resolveLotLeaguePair, type LotLeaguePair } from "../kq-lot-league";
import { KQ_STAGES, KQ_BUDDIES, type KqGameState } from "../kanab-quest-game";
import type { CompetitionAction } from "../kq-competition-contract";
import { getKqCompetitionCardAction, validateKqCompetitionDeck } from "../kq-competition-cards";

test("deux tentatives indépendantes : six étapes réelles, reprise, confrontation et rang sans écriture de ferme", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create table farm_sentinel(balance int,quantity int,clock int); insert into farm_sentinel values(50000,250,42)");
    const migration = readFileSync("supabase/migrations/20261215221000_kq_competition.sql", "utf8");
    await db.exec(migration);
    const completeRankingMigration = readFileSync("supabase/migrations/20261216115049_kq_competition_complete_ranking.sql", "utf8");
    await db.exec(completeRankingMigration);
    const get = async <T>(sql: string, values: unknown[] = []) => (await db.query<{value:T}>(sql, values)).rows[0].value;
    const day = await get<string>("select ((clock_timestamp() at time zone 'Europe/Paris' - interval '21h')::date+1)::text value");
    const a = randomUUID(), b = randomUUID();
    const results = [];
    for (const [owner, buddy, faces] of [[a, KQ_BUDDIES[0].code, [3,6,6]], [b, KQ_BUDDIES.at(-1)!.code, [1,2,4]]] as const) {
      const id = randomUUID();
      const state = { ...startCompetition(competitionScenarioSeed(day), buddy, [], "2026-12-15T17:00:00Z"), challengeDayKey: day };
      expect(await get("select rpc_kq_competition_start($1,$2,'ranked',$3,'start',$4,$5::jsonb) value",[id,owner,randomUUID(),buddy,JSON.stringify(state)])).toBe("ok");
      let revision = 0;
      const read = () => get<KqGameState>("select state value from kq_competition_attempts where id=$1",[id]);
      for (let stage = 0; stage < KQ_STAGES.length; stage++) {
        for (const action of ["roll", "resolve", "next"] as const) {
          const key = randomUUID();
          const cmd = {action,attemptId:id,revision,key};
          let index = 0;
          const previous = await read();
          const next = stepCompetition(previous,cmd,()=>faces[index++ % faces.length]);
          const score = competitionResult(next);
          const query = "select rpc_kq_competition_move($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,false) value";
          const params = [owner,id,key,action,revision,JSON.stringify(next),score ? JSON.stringify(score) : null];
          expect(await get(query,params)).toBe("ok");
          if (action === "roll" && stage === 2) {
            expect(await get(query,params)).toBe("ok");
            expect(await get(query,[owner,id,randomUUID(),action,revision,JSON.stringify(next),null])).toBe("conflict");
            expect((await read()).dice).toEqual(faces);
          }
          revision++;
        }
      }
      const finalized = await read();
      expect(finalized.history.map(p => p.stage)).toEqual(KQ_STAGES);
      results.push(competitionResult(finalized));
      expect(await get("select rpc_kq_competition_move($1,$2,$3,'submit',$4,null,null,true) value",[owner,id,randomUUID(),revision])).toBe("ok");
    }
    expect(results[0]!.score).toBeGreaterThan(results[1]!.score);
    expect(await get("select rpc_kq_competition_pending(150) value")).toEqual([]);
    // Explicit isolated clock fixture: relocate the pair to an already closed cycle.
    await db.exec("update kq_competition_attempts set day=day-1");
    const queue = await get<LotLeaguePair[]>("select rpc_kq_competition_pending(150) value");
    expect(queue).toHaveLength(1);
    const ranking = () => get("select rpc_kq_competition_complete_ranking($1,$2) value", [a,"2026-01-01"]);
    expect(await ranking()).toEqual({calculating:true,ranking:[]});
    const verdicts = queue.map(resolveLotLeaguePair);
    expect(verdicts[0].rounds).toHaveLength(3);
    const settle = () => get("select rpc_kq_competition_write($1::jsonb) value",[JSON.stringify(verdicts)]);
    expect(await settle()).toBe(1);
    expect(await settle()).toBe(0);
    await db.exec(migration);
    expect(await settle()).toBe(0);
    await db.exec(completeRankingMigration);
    expect(await ranking()).toMatchObject({calculating:false,ranking:[{wins:1,duels:1},{wins:0,duels:1}]});
    expect(await get<{wins:number;duels:number}[]>("select rpc_kq_competition_ranking($1,$2) value",[a,"2026-01-01"]))
      .toMatchObject([{wins:1,duels:1},{wins:0,duels:1}]);
    expect(await get("select to_jsonb(farm_sentinel) value from farm_sentinel")).toEqual({balance:50000,quantity:250,clock:42});
  } finally { await db.close(); }
}, 30000);

test("compare les stratégies sur 384 graines communes, sans confondre rareté et aptitude", () => {
  const profiles = [
    { name:"Commun, sans carte", buddy:KQ_BUDDIES.at(-1)!.code,deck:[] },
    { name:"Commun, préparation", buddy:KQ_BUDDIES.at(-1)!.code,deck:["BOTTE-003","BOTTE-004","BOTTE-006","BOTTE-032","BOTTE-021","BOTTE-034"] },
    { name:"Légendaire, même préparation", buddy:KQ_BUDDIES[0].code,deck:["BOTTE-003","BOTTE-004","BOTTE-006","BOTTE-032","BOTTE-021","BOTTE-034"] },
  ];
  // Reserve cards (010, 012) cannot be selected in a real opening hand.
  const stats = profiles.map(profile => {
    const owned = Object.fromEntries(profile.deck.map(code => [code, 1]));
    const hand = validateKqCompetitionDeck(profile.deck, owned);
    let cardsUsed = 0; const scores = [];
    for (let seed=1;seed<=384;seed++) {
      let state = startCompetition(seed,profile.buddy,hand,"2026-12-15T17:00:00Z");
      const next = (action: "roll" | "resolve" | "next" | "card", face: () => number, code = "") => {
        const base = {key:"x",attemptId:"x",revision:0};
        const command: Extract<CompetitionAction,{attemptId:string}> = action === "card" ? {...base,action,code} : {...base,action};
        state=stepCompetition(state,command,face);
      };
      for(let stage=0;stage<6;stage++){
        let step=seed*1009+stage*193;
        const face = () => { step=(Math.imul(step,1664525)+1013904223)>>>0;return ((step>>>20)%6)+1; };
        for(const code of hand) if(getKqCompetitionCardAction(state,code).allowed) { next("card",face,code); break; }
        next("roll",face);
        for(const code of hand) if(getKqCompetitionCardAction(state,code).allowed) { next("card",face,code); break; }
        next("resolve",face);next("next",face);
      }
      cardsUsed+=state.usedCards.length;scores.push(competitionResult(state)!.score);
    }
    return {strategie:profile.name,moyenne:scores.reduce((a,b)=>a+b)/scores.length,min:Math.min(...scores),max:Math.max(...scores),cartes:cardsUsed/384};
  });
  console.info("Arène, 384 scénarios/stratégie (pas d’observation humaine):",JSON.stringify(stats));
  expect(stats[1].cartes).toBeGreaterThan(0);
  expect(stats.every(record => record.max - record.min > 0.5)).toBe(true);
});
