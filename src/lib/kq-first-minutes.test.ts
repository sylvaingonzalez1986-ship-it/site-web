import { describe, expect, it } from "vitest";
import { clearFirstMinuteGuideForView, FIRST_MINUTE_DESTINATIONS, showFirstMinutes, showPracticeWhileWaiting } from "./kq-first-minutes";
import type { SylvainState } from "./kanab-quest-sylvain-guide";

const initial: SylvainState = {mode:"invited",completed:[],skipped:[],selected:null};
const base = {state:initial,history:"ready",hub:true,authenticated:true,practiceOnly:false} as const;

describe("first minutes, existing Loïc guide only",()=>{
  it("offers three real destinations to an unstarted guide with successful history reads",()=>{
    expect(showFirstMinutes(base)).toBe(true);
    expect(FIRST_MINUTE_DESTINATIONS.farm.view).toBe("workshop");
    expect(FIRST_MINUTE_DESTINATIONS.arena.href).toContain("guide=loic-dice");
    expect(FIRST_MINUTE_DESTINATIONS.cards.href).toContain("section=buddies");
  });
  it.each(["checking","error","partial"] as const)("does not assume a new farm when history is %s",history=>expect(showFirstMinutes({...base,history})).toBe(false));
  it.each(["active","paused","off"] as const)("preserves the %s guide",mode=>expect(showFirstMinutes({...base,state:{...initial,mode}})).toBe(false));
  it("does not add onboarding to visitors, demos or other views",()=>{
    expect(showFirstMinutes({...base,authenticated:false})).toBe(false);
    expect(showFirstMinutes({...base,practiceOnly:true})).toBe(false);
    expect(showFirstMinutes({...base,hub:false})).toBe(false);
    expect(showFirstMinutes({...base,state:{...initial,completed:["warehouse"]}})).toBe(false);
    expect(showFirstMinutes({...base,state:{...initial,skipped:["warehouse"]}})).toBe(false);
  });
  it("clears practice and welcome-pack shortcut markers when leaving without touching the old guide request",()=>{
    const arena = new URLSearchParams("view=competition&guide=loic-dice&foo=1");
    clearFirstMinuteGuideForView(arena,"competition");
    expect(arena.get("guide")).toBe("loic-dice");
    clearFirstMinuteGuideForView(arena,"hub");
    expect(arena.get("guide")).toBeNull();
    expect(arena.get("foo")).toBe("1");
    const packs = new URLSearchParams("guide=first-packs");
    clearFirstMinuteGuideForView(packs,"shop");
    expect(packs.get("guide")).toBe("first-packs");
    clearFirstMinuteGuideForView(packs,"workshop");
    expect(packs.get("guide")).toBeNull();
    const existing = new URLSearchParams("guide=1");
    clearFirstMinuteGuideForView(existing,"hub");
    expect(existing.get("guide")).toBe("1");
  });
  it("waits for a confirmed sowing before recommending Arena and does not change guide receipts",()=>{
    const state: SylvainState = {...initial, mode:"active",completed:["warehouse","install","prepare","launch"]};
    expect(showPracticeWhileWaiting(state,"next")).toBe(true);
    expect(showPracticeWhileWaiting(state,"next",true)).toBe(false);
    expect(showPracticeWhileWaiting({...state,completed:["warehouse","install"]},"next")).toBe(false);
    expect(showPracticeWhileWaiting(state,"launch")).toBe(false);
    expect(state.completed).toEqual(["warehouse","install","prepare","launch"]);
  });
});
