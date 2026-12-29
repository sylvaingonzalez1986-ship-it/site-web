import { describe, expect, it, vi } from "vitest";
import { drawMarketShelfMotionFrame, getMarketShelfMotionStep, MARKET_FRAME_COUNT, isMarketShelfPaused, setMarketShelfPaused, subscribeMarketShelfPause } from "./market-shelf-motion";

describe("market shelf automatic motion", () => {
  it("starts immediately and loops through the existing atlas", () => {
    let index = 0;
    const frames = Array.from({length: MARKET_FRAME_COUNT}, () => { const step = getMarketShelfMotionStep(false,index); index = step.next; expect(step.duration).toBe(115); return step.frame; });
    expect(frames).toEqual(Array.from({length:24},(_,i)=>i));
    expect(index).toBe(0);
  });
  it("automatically plays a small blink even with reduced motion, keeping the rest of the picture fixed", () => {
    const rest=getMarketShelfMotionStep(true,0), blink=getMarketShelfMotionStep(true,rest.next);
    expect(rest).toEqual({frame:0,eyeOnly:false,duration:3200,next:1});
    expect(blink).toEqual({frame:9,eyeOnly:true,duration:180,next:0});
    const drawImage=vi.fn(); const context={drawImage} as unknown as CanvasRenderingContext2D;
    const atlas={} as CanvasImageSource;
    drawMarketShelfMotionFrame(context,atlas,blink);
    expect(drawImage).toHaveBeenNthCalledWith(1,atlas,0,0,720,240,0,0,720,240);
    expect(drawImage).toHaveBeenNthCalledWith(2,atlas,1268,550,16,14,548,70,16,14);
  });
  it("keeps a voluntary pause even when storage cannot be written", () => {
    const target = new EventTarget();
    const sessionStorage = {getItem: () => null, setItem: () => {throw new Error("quota")}, removeItem: () => {}};
    vi.stubGlobal("window", Object.assign(target,{sessionStorage}));
    try {
      const listener = vi.fn(); const unsubscribe = subscribeMarketShelfPause(listener);
      setMarketShelfPaused(true); expect(isMarketShelfPaused()).toBe(true); expect(listener).toHaveBeenCalledTimes(1);
      setMarketShelfPaused(false); expect(isMarketShelfPaused()).toBe(false); unsubscribe();
    } finally { vi.unstubAllGlobals(); }
  });
});
