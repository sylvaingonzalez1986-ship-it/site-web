import {afterEach,expect,it,vi} from "vitest";
import {createKqCompanionSpriteReader} from "./kq-bed-companion-sprites";

afterEach(()=>vi.unstubAllGlobals());

it("charge une seule image par stade, redemande le dessin et libère les observateurs fermés",()=>{
  const requests:FakeImage[]=[];
  class FakeImage {
    src="";
    onload?:()=>void;
    onerror?:()=>void;
    constructor(){requests.push(this);}
  }
  vi.stubGlobal("Image",FakeImage);
  const wake=vi.fn(),closed=vi.fn();
  const live=createKqCompanionSpriteReader(wake),disposed=createKqCompanionSpriteReader(closed);
  const plant={species:"basil",stage:"growing"} as const;
  expect(live.read(plant)).toBeUndefined();
  live.read(plant);
  disposed.read(plant);
  disposed.dispose();
  expect(requests.map(r=>r.src)).toEqual(["/placard/bed-companions/v1/basil-growing.webp"]);
  requests[0].onload?.();
  expect(live.read(plant)?.image).toBe(requests[0]);
  expect(wake).toHaveBeenCalledTimes(1);
  expect(live.revision()).toBe(1);
  expect(closed).not.toHaveBeenCalled();

  const injured={...plant,stage:"senescent"} as const;
  live.read(injured);
  expect(requests[1].src).toContain("basil-senescent");
  requests[1].onerror?.();
  expect(live.read(injured)).toBeUndefined();
  expect(live.revision()).toBe(1);
  expect(requests).toHaveLength(2);
  live.dispose();
});
