import {describe,expect,it} from "vitest";
import {kqBotanicalPerches,kqBotanicalStage,kqBotanicalPlacement} from "./kq-bed-botanical-sprite";
import {kqBedCanopyLayout} from "./kq-bed-canopy";

describe("planche botanique du bac",()=>{
 it("n'affiche aucun plant pour la germination et respecte les stades",()=>{
  const keys=Array.from({length:7},(_,phase)=>kqBotanicalStage({phase,shoot:1,stretch:1,flowers:[],late:0},undefined));
  expect(keys).toEqual([null,"plantule","vegetation","premieres-fleurs","premieres-fleurs","floraison","floraison"]);
  expect(kqBotanicalStage(undefined,0)).toBeNull();
  const shape=kqBedCanopyLayout({phase:5,shoot:1,stretch:1,flowers:[],late:0})!;
  expect(kqBotanicalPlacement({key:"floraison",img:{} as HTMLImageElement,perches:[]},shape).y).toBe(shape.tip.y);
 });
 it("choisit des points de suivi à l'intérieur d'une feuille, sans franchir de transparence",()=>{
  const width=86,height=90, data=new Uint8ClampedArray(width*height*4);
  for(let y=10;y<75;y++)for(const [start,end] of [[4,29],[55,80]])for(let x=start;x<end;x++){
   data.set([68,114,42,255],4*(y*width+x));
  }
  for(let x=28;x<55;x++)data.set([72,96,39,140],4*(32*width+x));
  const result=kqBotanicalPerches(data,width,height);
  expect(result.length).toBeGreaterThan(2);
  expect(kqBotanicalPerches(data,width,height)).toEqual(result);
  expect(result.every(p=>p.right<30/width||p.left>54/width)).toBe(true);
  expect(kqBotanicalPerches(new Uint8ClampedArray(data.length),width,height)).toEqual([]);
 });
});
