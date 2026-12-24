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

it("explique l’accès partiel sur la période même si eau et air sont revenus à la normale",()=>{
 const n:KqRootNitrogen={...after,status:"access-limited",accessLimit:4,taken:4,surfaceTaken:2,
  access:{water:65,rawAir:50,galleryBonus:3,air:53,
   period:{samples:10,open:6,dry:2,wet:1,lowAir:1,slot:10,totals:[2,1,1]}}};
 expect(isKqRootNitrogen(n)).toBe(true);
 const html=renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{n}}));
 expect(html).toContain("Eau et air favorables sur 6 relevés sur 10");
 expect(html).toContain("2 au sec · 1 en excès d’eau · 1 avec trop peu d’air");
 expect(html).toContain("Accès limité à 4 sur 7 points");
 expect(html).toContain("50 + 3 grâce aux galeries");
 const recovered=renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{n},waterBlocked:false}));
 expect(recovered).toContain("Accès favorable maintenant");
 expect(recovered).not.toContain("Vérifie l’eau et l’air.");
 expect(isKqRootNitrogen({...n,accessLimit:2})).toBe(false);
 expect(isKqRootNitrogen({...n,access:{...n.access!,air:15}})).toBe(false);
});

it("n’incite pas à corriger la dernière mesure de maturation",()=>{
 const n:KqRootNitrogen={...after,status:"deficient",taken:0,availableBefore:0,surfaceTaken:0,shortStreak:2,deficiencyActive:true};
 let suggested:KqNutritionNext|undefined;
 const html=renderToStaticMarkup(createElement(KqBedNutritionLedger,{bed,readings:{n},finished:true,
  renderActions:(next)=>{suggested=next;return null;}}));
 expect(suggested).toBeNull();
 expect(html).not.toContain("prochain relevé");
});
