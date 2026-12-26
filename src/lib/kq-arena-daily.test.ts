import {describe,it,expect} from "vitest";
import * as A from "./kq-v8/arbitre.mjs";
import {arenaDailyCycle,parseArenaDaily,parseArenaHistory,previousArenaDay} from "./kq-arena-daily";
describe("arena daily projection",()=>{
 it("matches the server cycle at winter/summer and rollover boundaries",()=>{for(const t of ['2026-03-28T19:59:59Z','2026-03-28T20:00:00Z','2026-03-29T19:00:00Z','2026-10-25T20:00:00Z','2026-12-26T19:59:59Z','2026-12-26T20:00:00Z'])expect(arenaDailyCycle(Date.parse(t))).toEqual(A.cycle(Date.parse(t)));});
 it("does not infer started or completed from null and rejects malformed or stale cycle",()=>{const now=Date.parse('2026-12-26T19:00:00Z'),day='2026-12-26';expect(parseArenaDaily({now,day,total:null}).kind).toBe('open');expect(parseArenaDaily({now,day,total:3}).kind).toBe('deposited');for(const v of [{now,day:'2026-12-25',total:3},{now,day,total:-1},{now,day},{now:NaN,day,total:null}])expect(parseArenaDaily(v).kind).toBe('unavailable');});
 it("counts distinct closed own deposits from the current authenticated board only",()=>{const prior=previousArenaDay('2026-12-27');expect(prior).toBe('2026-12-26');const board={day:'2026-12-27',liveDay:'2026-12-27',me:{id:5},history:[{day:prior},{day:prior},{day:'2026-12-25'}]};expect(parseArenaHistory(board,'2026-12-27')).toEqual({days:2,last:prior});expect(parseArenaHistory({...board,day:prior},'2026-12-27')).toBeNull();expect(parseArenaHistory({...board,history:[{day:'2026-12-27'}]},'2026-12-27')).toBeNull();expect(parseArenaHistory({...board,history:[]},'2026-12-27')).toEqual({days:0,last:null});});
});
