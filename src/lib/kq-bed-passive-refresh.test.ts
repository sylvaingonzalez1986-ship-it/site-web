import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {watchKqBedPassiveRefresh} from "./kq-bed-passive-refresh";

const clock=(random=.5)=>{
 let hidden=false;
 return {
  now:Date.now,wallNow:Date.now,hidden:()=>hidden,random:()=>random,hide:(v:boolean)=>{hidden=v;},
  schedule:(callback:()=>void,delay:number)=>{const t=setTimeout(callback,delay);return ()=>clearTimeout(t);},
 };
};
const advance=vi.advanceTimersByTimeAsync;
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(0);});
afterEach(()=>{vi.useRealTimers();});

describe("relevés passifs de la coupe",()=>{
 it("lit dès l’ouverture, puis 3 minutes et ne double pas sur le focus",async()=>{
  const refresh=vi.fn().mockResolvedValue(true);
  const c=clock(),watch=watchKqBedPassiveRefresh(c,refresh,vi.fn());
  expect(refresh).toHaveBeenCalledTimes(1);
  watch.onFocus();watch.onVisibility();
  await advance(179_999);
  watch.onFocus();
  expect(refresh).toHaveBeenCalledTimes(1);
  await advance(1);
  expect(refresh).toHaveBeenCalledTimes(2);
  await advance(419_999);
  expect(refresh).toHaveBeenCalledTimes(4);
  watch.stop();
  await advance(900_000);
  expect(refresh).toHaveBeenCalledTimes(4);
 });
 it("décale la relance de deux joueurs en laissant l’ouverture immédiate",async()=>{
  const fast=vi.fn().mockResolvedValue(true),slow=vi.fn().mockResolvedValue(true);
  const watchers=[watchKqBedPassiveRefresh(clock(0),fast,vi.fn()),watchKqBedPassiveRefresh(clock(1),slow,vi.fn())];
  await advance(165_000);
  expect(fast).toHaveBeenCalledTimes(2);
  expect(slow).toHaveBeenCalledTimes(1);
  await advance(30_000);
  expect(slow).toHaveBeenCalledTimes(2);
  watchers.forEach(w=>w.stop());
 });
 it("reste silencieux dans un onglet masqué, et ne lit qu’une fois au vrai retour",async()=>{
  const refresh=vi.fn().mockResolvedValue(true),c=clock();
  const watch=watchKqBedPassiveRefresh(c,refresh,vi.fn());
  c.hide(true);watch.onVisibility();
  await advance(29_000);
  c.hide(false);watch.onFocus();watch.onVisibility();
  expect(refresh).toHaveBeenCalledTimes(1);
  c.hide(true);watch.onVisibility();
  await advance(250_000);
  watch.onFocus();
  expect(refresh).toHaveBeenCalledTimes(1);
  c.hide(false);watch.onFocus();watch.onVisibility();watch.onFocus();
  expect(refresh).toHaveBeenCalledTimes(2);
  watch.stop();
 });
 it("attend le premier retour si le montage est masqué, ne lance pas un second appel en cours",async()=>{
  const c=clock(), notify=vi.fn();
  c.hide(true);
  let resolve!: (v:boolean)=>void;
  const refresh=vi.fn(()=>new Promise<boolean>(r=>{resolve=r;}));
  const watch=watchKqBedPassiveRefresh(c,refresh,notify);
  expect(refresh).not.toHaveBeenCalled();
  c.hide(false);watch.onVisibility();watch.onFocus();
  await advance(180_001);
  watch.onFocus();watch.onVisibility();
  expect(refresh).toHaveBeenCalledTimes(1);
  watch.stop();resolve(true);await advance(0);
  expect(notify.mock.calls).toEqual([["reading"]]);
 });
 it("remonte l’échec puis reprend sans requête en boucle",async()=>{
  const refresh=vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(true),notify=vi.fn();
  const watch=watchKqBedPassiveRefresh(clock(),refresh,notify);
  await advance(180_000);
  expect(notify.mock.calls).toEqual([["reading"],["unavailable"],["reading"],[null]]);
  watch.stop();
 });
});

it("reprend une seule fois après la veille si le chronomètre du navigateur est suspendu",async()=>{
 const refresh=vi.fn().mockResolvedValue(true),c=clock();
 const watch=watchKqBedPassiveRefresh({...c,now:()=>400},refresh,vi.fn());
 await advance(0);
 c.hide(true);watch.onVisibility();
 await advance(300_000);
 expect(refresh).toHaveBeenCalledTimes(1);
 c.hide(false);watch.onFocus();watch.onVisibility();
 await advance(0);
 watch.onVisibility();watch.onFocus();
 expect(refresh).toHaveBeenCalledTimes(2);
 expect(vi.getTimerCount()).toBe(1);
 watch.stop();
});
