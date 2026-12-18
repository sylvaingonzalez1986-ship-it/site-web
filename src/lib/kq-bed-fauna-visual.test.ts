import {describe, expect, it} from "vitest";
import {kqBedFaunaSize, kqBedReleaseOrigin, kqBedReleasePose} from "./kq-bed-fauna-visual";

describe("taille et point de départ des habitants de la coupe",()=>{
 it.each([["epigeic",16],["endogeic",20],["anecic",24],["springtails",8],["woodlice",16]] as const)(
  "%s grandit jusqu’à l’âge adulte sans imposer de taille aux anciens relevés inconnus",(group,mature)=>{
   const sizes=Array.from({length:mature+1},(_,i)=>kqBedFaunaSize(group,i));
   expect(sizes[0]).toBeLessThan(.6);
   expect(sizes.every((x,i)=>i===0||x>sizes[i-1])).toBe(true);
   expect(sizes.at(-1)).toBe(1);
   expect(kqBedFaunaSize(group,mature+99)).toBe(1);
   expect(kqBedFaunaSize(group,undefined)).toBe(1);
  }
 );
 it("part du point exact, avance avec l'horloge de dessin et n'altère ni l'origine ni la cible",()=>{
  const origin=kqBedReleaseOrigin({x:810,y:435,layer:1,introducedAt:"2026-12-16T15:00:00Z"});
  const destination={x:720,y:259};
  expect(kqBedReleasePose(origin,destination,origin.seconds,8)).toEqual({x:810,y:296.825});
  expect(kqBedReleasePose(origin,destination,origin.seconds+4,8)).toEqual({x:765,y:277.9125});
  expect(kqBedReleasePose(origin,destination,origin.seconds+8,8)).toEqual(destination);
  expect(kqBedReleasePose(undefined,destination,0,8)).toEqual(destination);
  expect(origin.x).toBe(810);
 });
});
