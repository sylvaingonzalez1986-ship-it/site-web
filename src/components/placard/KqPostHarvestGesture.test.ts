import { describe, expect, it } from "vitest";
import { cancelPostHarvestGesture } from "./KqPostHarvestGesture";

describe("post-harvest interrupted gesture", () => {
  it("discards only an active fixture drag and is idempotent on lost-capture after cancel", () => {
    const pointers = new Map([[7,{ moved:true, previewed:true, hit:{ id:"fixture" } }]]);
    expect(cancelPostHarvestGesture(pointers,false)).toBe(true);
    expect(pointers.size).toBe(0);
    expect(cancelPostHarvestGesture(pointers,false)).toBe(false);
    pointers.set(8,{ moved:true,previewed:true,hit:{ id:"next" }});
    expect(cancelPostHarvestGesture(pointers,false)).toBe(true);
  });
  it("does not clear a prior selection when a tap or camera motion is interrupted", () => {
    expect(cancelPostHarvestGesture(new Map([[1,{ moved:false, previewed:false, hit:{ id:"fixture" }}]]),false)).toBe(false);
    expect(cancelPostHarvestGesture(new Map([[1,{ moved:true, previewed:false, hit:null }]]),false)).toBe(false);
    expect(cancelPostHarvestGesture(new Map([[1,{ moved:true, previewed:false, hit:{id:"fixture"} }]]),false)).toBe(false);
  });
  it("clears both tracked pointers without completing a pinch or clearing an already discarded preview twice", () => {
    const pointers = new Map([[1,{ moved:true, previewed:true, hit:{ id:"fixture" }}],[2,{ moved:true,previewed:true,hit:{ id:"other" }}]]);
    expect(cancelPostHarvestGesture(pointers,true)).toBe(false);
    expect(pointers.size).toBe(0);
  });
});
