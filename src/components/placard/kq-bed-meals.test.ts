import {describe,it,expect,vi} from "vitest";
import {createMealPainter,mealStage} from "./kq-bed-meals";
import type {KqEcosystemHit,KqEcosystemScene} from "./kq-bed-ecosystem-render";

const meal={at:"2026-12-19",fungi:[1,0,0],groups:{epigeic:true,springtails:true},grazed:0,returned:1} as const;
const sample={...meal,fungi:[1,0,0] as [number,number,number]};
describe("repas du dernier relevé",()=>{
 it("ne fait pas manger les groupes à jeun",()=>{
  expect(mealStage("woodlice",1,sample)).toBeNull();
 });
 it("distingue le broutage des débris",()=>{
  expect(mealStage("springtails",1,sample)?.hypha).toBe(false);
  expect(mealStage("springtails",1,{...sample,grazed:2})?.hypha).toBe(true);
 });
 it("exige un retour de matière confirmé pour dessiner les déjections",()=>{
  const translate=vi.fn();
  const c=new Proxy({translate},{get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as CanvasRenderingContext2D;
  const draw=createMealPainter();
  const s:KqEcosystemScene={seed:4,worms:1,springtails:0,woodlice:0,feeding:sample};
  const h:KqEcosystemHit={id:"epigeic:1",kind:"worms",x:50,y:130,body:[{x:70,y:130},{x:30,y:130}],mouth:{x:70,y:130},label:"",detail:"",action:""};
  draw(c,{...s,feeding:{...sample,returned:0}},[h],7);
  draw(c,{...s,feeding:{...sample,returned:undefined}},[h],7);
  expect(translate).not.toHaveBeenCalled();
  draw(c,s,[h],7);
  expect(translate).toHaveBeenLastCalledWith(28,131);
  draw(c,s,[{...h,body:[{x:79,y:130},{x:39,y:130}]}],8);
  expect(translate).toHaveBeenLastCalledWith(28,131);
 });
 it("la pelote ne saute pas avec le collembole et ne passe pas à son voisin",()=>{
  const translate=vi.fn();
  const c=new Proxy({translate},{get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as CanvasRenderingContext2D;
  const draw=createMealPainter();
  const s:KqEcosystemScene={seed:4,worms:0,springtails:2,woodlice:0,feeding:sample};
  const h:KqEcosystemHit={id:"springtails:1",kind:"springtails",x:60,y:127,mouth:{x:62,y:127},label:"",detail:"",action:""};
  draw(c,s,[h],2);
  const position=translate.mock.calls.at(-1);
  expect(position).toBeDefined();
  const jump={...h,y:114,mouth:undefined};
  const neighbor={...h,id:"springtails:2",x:75,mouth:{x:77,y:127}};
  translate.mockClear();
  draw(c,s,[neighbor,jump],4);
  expect(translate.mock.calls).toEqual([position]);
  expect(jump.deposit).toBeDefined();
  expect(neighbor.deposit).toBeUndefined();
 });
 it("garde la pose en pause et décale la digestion après le repas",()=>{
  const phase=(time:number)=>mealStage("epigeic",time,sample)?.action;
  expect(phase(1)).toEqual(phase(17));
  expect(phase(5)).toMatch(/Digestion/);
  expect(phase(7)).toMatch(/turricule/);
  expect(phase(9)).toMatch(/microbes/);
  expect(phase(11)).toMatch(/ammonium/);
  expect(phase(14)).toMatch(/phosphate/);
  expect(mealStage("epigeic",14,{...sample,returned:0})?.action).not.toMatch(/phosphate/);
 });
});
