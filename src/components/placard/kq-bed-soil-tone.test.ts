import {describe,expect,it,vi} from "vitest";
import {kqBedSoilTintStops,paintKqBedSoilTone} from "./kq-bed-soil-tone";
describe("Teinte observable du sol, sans incidence sur le moteur",()=>{
 it("n'invente aucun relevé quand le profil est absent, incomplet ou invalide",()=>{
  for(const p of [undefined,null,[],[40,50],[40,50,60,70],[40,NaN,60],[0,101,0],[-1,0,0]])expect(kqBedSoilTintStops(p)).toEqual([]);
  const ctx={createLinearGradient:vi.fn()};
  paintKqBedSoilTone(ctx as unknown as CanvasRenderingContext2D,undefined);
  expect(ctx.createLinearGradient).not.toHaveBeenCalled();
 });
 it("distingue un vrai zéro enregistré d'une donnée absente",()=>{
  expect(kqBedSoilTintStops([0,0,0])[0].color).toBe("rgba(201,157,99,0.460)");
  expect(kqBedSoilTintStops([50,50,50])[0].color).toBe("rgba(23,39,34,0.000)");
 });
 it("place les centres des trois couches au bon endroit, sans interpolation horizontale",()=>{
  const dry=[26,34,42],wet=[82,75,68], a=kqBedSoilTintStops(dry),b=kqBedSoilTintStops(wet);
  expect(a.map(s=>s.at)).toEqual([0,1/6,1/2,5/6,1]);
  expect(a[1].color).toBe("rgba(201,157,99,0.221)");
  expect(b[1].color).toBe("rgba(23,39,34,0.256)");
  expect(a[0].color).toEqual(a[1].color);
  expect(a[3].color).toEqual(a[4].color);
  expect(kqBedSoilTintStops([42,34,26])[1].color).toEqual(a[3].color);
  expect(dry).toEqual([26,34,42]);
 });
 it("ne colore que la coupe de terre existante, et restaure le contexte",()=>{
  const addColorStop=vi.fn(),ctx={createLinearGradient:vi.fn(()=>({addColorStop})),save:vi.fn(),restore:vi.fn(),fillRect:vi.fn(),globalCompositeOperation:"source-over",fillStyle:""};
  paintKqBedSoilTone(ctx as unknown as CanvasRenderingContext2D,[26,34,42]);
  expect(ctx.createLinearGradient).toHaveBeenCalledWith(0,125,0,520);
  expect(addColorStop).toHaveBeenCalledTimes(5);
  expect(ctx.fillRect).toHaveBeenCalledWith(0,125,1000,395);
  expect(ctx.globalCompositeOperation).toBe("source-atop");
  expect(ctx.save).toHaveBeenCalledOnce();expect(ctx.restore).toHaveBeenCalledOnce();
 });
});
