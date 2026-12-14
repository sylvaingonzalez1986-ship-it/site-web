import { describe, expect, it } from "vitest";
import { coachAction, coachIntersects, COACH_HAND_SIZE, placeCoachHand } from "./kq-tutorial-coaching";
import { getSylvainGuide, readSylvainState, updateSylvainGuide } from "./kanab-quest-sylvain-guide";
describe("guidage du tutoriel", () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
  it.each([[667,375],[844,390],[320,640],[390,844],[1440,900]])("ne couvre ni la cible ni le coût à %s × %s", (w,h) => {
    const target = box(w - 118, h - 78, w - 5, h - 32);
    const cost = box(0, h - 81, w - 118, h - 32);
    const place = placeCoachHand(target, box(4,4,w-4,h-4), [cost]);
    expect(place).not.toBeNull();
    if (!place) return;
    const rect = box(place.left,place.top,place.left+COACH_HAND_SIZE,place.top+COACH_HAND_SIZE);
    expect(coachIntersects(rect, target)).toBe(false);
    expect(coachIntersects(rect, cost)).toBe(false);
  });
  it("laisse le contour seul plutôt que de couvrir la fiche", () => {
    expect(placeCoachHand(box(0,0,320,375),box(4,4,316,371))).toBeNull();
  });
  it("relie le geste au bouton visible sans choisir une variété pour le joueur", () => {
    expect(coachAction("prepare-semis",["prepare-choice","prepare-semis"])).toMatch(/Semis/);
    expect(coachAction("identification-soin",["identification-soin"])).toBeUndefined();
  });
  it("reconnaît un compte avec une culture déjà lancée sans imposer l’introduction", () => {
    const fresh=readSylvainState(null,"test");
    const advanced=updateSylvainGuide(fresh,{type:"restore",achieved:["install","prepare","launch","harvest"]});
    expect(advanced).toMatchObject({mode:"off",completed:["install","prepare","launch","harvest"]});
    expect(getSylvainGuide(advanced).current).toBeNull();
    expect(updateSylvainGuide(fresh,{type:"restore",achieved:[]})).toBe(fresh);
  });
});
