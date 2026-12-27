import {describe,it,expect} from "vitest";
import * as A from "./kq-v8/arbitre.mjs";
import {arenaDailyCycle,parseArenaDaily,parseArenaHistory,previousArenaDay,parseArenaClosedBoard,arenaResultHref} from "./kq-arena-daily";
describe("arena daily projection",()=>{
 it("matches the server cycle at winter/summer and rollover boundaries",()=>{for(const t of ['2026-03-28T19:59:59Z','2026-03-28T20:00:00Z','2026-03-29T19:00:00Z','2026-10-25T20:00:00Z','2026-12-26T19:59:59Z','2026-12-26T20:00:00Z'])expect(arenaDailyCycle(Date.parse(t))).toEqual(A.cycle(Date.parse(t)));});
 it("does not infer started or completed from null and rejects malformed or stale cycle",()=>{const now=Date.parse('2026-12-26T19:00:00Z'),day='2026-12-26';expect(parseArenaDaily({now,day,total:null}).kind).toBe('open');expect(parseArenaDaily({now,day,total:3}).kind).toBe('deposited');for(const v of [{now,day:'2026-12-25',total:3},{now,day,total:-1},{now,day},{now:NaN,day,total:null}])expect(parseArenaDaily(v).kind).toBe('unavailable');});
 it("counts distinct closed own deposits from the current authenticated board only",()=>{const prior=previousArenaDay('2026-12-27');expect(prior).toBe('2026-12-26');const board={day:'2026-12-27',liveDay:'2026-12-27',me:{id:5},history:[{day:prior},{day:prior},{day:'2026-12-25'}]};expect(parseArenaHistory(board,'2026-12-27')).toEqual({days:2,last:prior});expect(parseArenaHistory({...board,day:prior},'2026-12-27')).toBeNull();expect(parseArenaHistory({...board,history:[{day:'2026-12-27'}]},'2026-12-27')).toBeNull();expect(parseArenaHistory({...board,history:[]},'2026-12-27')).toEqual({days:0,last:null});});
});

describe("authenticated closed arena result",()=>{
  const now=Date.parse("2026-12-26T20:00:00Z");
  const liveDay="2026-12-27";
  const board={day:liveDay,liveDay,now,me:{id:5},history:[{day:"2026-12-26",rank:2,pts:64.5}]};
  it("only accepts explicit closed ranks and points after Paris rollover",()=>{
    expect(parseArenaClosedBoard(board,liveDay,now)).toEqual({liveDay,days:1,latest:{day:"2026-12-26",rank:2,points:64.5},latestDay:{day:"2026-12-26",rank:2,points:64.5}});
    expect(parseArenaClosedBoard({...board,day:"2026-12-26",liveDay:"2026-12-26"},liveDay,now)).toBeNull();
    expect(parseArenaClosedBoard({...board,now:now-1},liveDay,now)).toBeNull();
    expect(parseArenaClosedBoard({...board,history:[{day:liveDay,rank:1,pts:100}]},liveDay,now)).toBeNull();
  });
  it("no deposit is not a loss, no adversary is not rank zero and zero is a valid score",()=>{
    expect(parseArenaClosedBoard({...board,history:[]},liveDay,now)?.latestDay).toBeNull();
    expect(parseArenaClosedBoard({...board,history:[{day:"2026-12-26",rank:null,pts:null}]},liveDay,now)?.latestDay).toEqual({day:"2026-12-26",rank:null,points:null});
    expect(parseArenaClosedBoard({...board,history:[{day:"2026-12-26",rank:4,pts:0}]},liveDay,now)?.latestDay?.points).toBe(0);
    expect(parseArenaClosedBoard({...board,history:[{day:"2026-12-25",rank:1,pts:100}]},liveDay,now)?.latestDay).toBeNull();
  });
  it("rejects stale timestamps, duplicates, partial and malformed rows",()=>{
    for(const history of [[{day:"2026-12-26",rank:null,pts:90}],[{day:"2026-12-26",rank:1}],[{day:"2026-12-26",rank:1,pts:101}], [board.history[0],board.history[0]],[{day:"2026-12-19",rank:1,pts:-1}]]){
      expect(parseArenaClosedBoard({...board,history},liveDay,now)).toBeNull();
    }
    expect(parseArenaClosedBoard({...board,me:{id:0}},liveDay,now)).toBeNull();
    expect(arenaResultHref("2026-12-26")).toBe("/kanab-quest/arene-v9/index.html?vue=duels&jour=2026-12-26");
  });
});
