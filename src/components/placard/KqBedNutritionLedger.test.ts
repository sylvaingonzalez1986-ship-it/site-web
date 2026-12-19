import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {KqBedNutritionLedger,type KqNutritionNext} from "./KqBedNutritionLedger";
import {isKqRootNitrogen,type KqRootNitrogen} from "@/lib/kq-root-nitrogen";
import type {KqLivingBed} from "@/lib/kq-medium-recipes";

const after:KqRootNitrogen={
 at:"2026-12-17T12:00:00Z",demand:7,availableBefore:2,credited:0,surfaceTaken:5,
 taken:7,remaining:0,shortStreak:0,deficiencyActive:false,status:"covered",
};
const bed={nitrogen:{released:12,absorbed:5,available:7,threshold:12,lastSaved:false,tracking:false}} as KqLivingBed;

it("affiche l’azote venu du sol et le total déjà prélevé, même après retrait du couvert",()=>{
 expect(isKqRootNitrogen(after)).toBe(true);
 expect(isKqRootNitrogen({...after,surfaceTaken:6,remaining:1})).toBe(false);
 expect(isKqRootNitrogen({...after,surfaceTaken:0})).toBe(false);
 const html=renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{n:after}}));
 expect(html).toContain("Dont 5 du sol vivant");
 expect(html).toContain("Déjà prélevé");
 expect(html).not.toContain("Compte non suivi sur ce relevé");
});

it("propose la surface ou attend un déficit confirmé pour suggérer le liquide",()=>{
 const short:KqRootNitrogen={...after,surfaceTaken:2,taken:4,shortStreak:1,status:"short"};
 const choices:KqNutritionNext[]=[];
 const renderActions=(next:KqNutritionNext)=>{choices.push(next);return null;};
 renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{n:short},renderActions}));
 renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,
   readings:{n:{...short,surfaceTaken:undefined,taken:2}},renderActions}));
 renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,
   readings:{n:{...short,surfaceTaken:undefined,taken:2,shortStreak:2,status:"deficient",deficiencyActive:true}},renderActions}));
 expect(choices).toEqual(["surface",null,"liquid"]);
});
