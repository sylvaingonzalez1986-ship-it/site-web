import {afterEach,describe,expect,it,vi} from "vitest";
import {flowerPaths,loadFlowerArt} from "./kq-plant-spikes";

class TestImage {
 static images:TestImage[]=[];
 onload:(()=>void)|null=null;
 onerror:(()=>void)|null=null;
 naturalWidth=100;
 naturalHeight=80;
 src="";
 constructor(){TestImage.images.push(this);}
}
afterEach(()=>{
 TestImage.images=[];
 vi.useRealTimers();
 vi.unstubAllGlobals();
});

describe("Textures facultatives de la plante enregistrée",()=>{
 it("débloque le dessin si une texture ne répond jamais, sans écraser celles déjà chargées",async()=>{
  vi.useFakeTimers();
  vi.stubGlobal("Image",TestImage);
  const loaded=loadFlowerArt();
  const images=TestImage.images;
  expect(images.map(i=>i.src)).toEqual(flowerPaths);
  images[0].onload?.();
  images[1].onerror?.();
  images[3].onload?.();
  const late=images[2].onload;
  await vi.advanceTimersByTimeAsync(3500);
  expect(await loaded).toEqual([images[0],undefined,undefined,images[3]]);
  expect(images.every(i=>i.onload===null&&i.onerror===null)).toBe(true);
  late?.(); // an already queued decode event does not change the result
  expect(await loaded).toEqual([images[0],undefined,undefined,images[3]]);
  expect(vi.getTimerCount()).toBe(0);
 });
 it("conserve les quatre textures valides sans attendre le délai",async()=>{
  vi.useFakeTimers();
  vi.stubGlobal("Image",TestImage);
  const loaded=loadFlowerArt();
  TestImage.images.forEach(i=>i.onload?.());
  expect(await loaded).toEqual(TestImage.images);
  expect(vi.getTimerCount()).toBe(0);
 });
});
