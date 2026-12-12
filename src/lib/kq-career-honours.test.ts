import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "./chanvrier-progress";
import { CHANVRIER_CAREER_LEVEL_XP, createChanvrierCareerSnapshot } from "./chanvrier-career";
import { KQ_MISSION_DEFINITIONS, type KqMission } from "./kanab-quest-missions";
import { careerMemories, careerStep, kqGradeName, promotionCheck, validCareer } from "./kq-career-honours";
import { getKqWarehouseShopTarget } from "./kanab-quest-warehouse-shop-target";

describe("souvenirs et grades du Quartier", () => {
  it.each([...CHANVRIER_CAREER_LEVEL_XP])("conserve le seuil métier %i et une destination existante", xp => {
    const career = createChanvrierCareerSnapshot({xp});
    const { level } = career;
    expect(validCareer(career)).toBe(true);
    expect(validCareer({...career, level: level+1})).toBe(false);
    expect(kqGradeName(level)).not.toBe("Grade inconnu");
    if (level > 1) expect(createChanvrierCareerSnapshot({xp: xp-1}).level).toBe(level-1);
    const {code} = careerStep(career);
    if (code) expect(getKqWarehouseShopTarget(code)).toEqual({kind:"workshop",code});
  });
  it("n’invente ni grade ni droit à une machine", () => {
    expect(kqGradeName(1,"female")).toBe("Héritière de la grange");
    expect(kqGradeName(6,"female")).toBe("Cheffe d’atelier");
    expect(careerStep(createChanvrierCareerSnapshot({xp:1800})).detail).toContain("0/3");
    expect(careerStep(createChanvrierCareerSnapshot({xp:1800,processingPractice:{washing:3}})).detail).toContain("Achat sous conditions");
    expect(careerStep(createChanvrierCareerSnapshot({xp:3700})).detail).toContain("enseigne");
  });
  it("ne rejoue pas la carrière au chargement, en retard ou après une restauration", () => {
    expect(promotionCheck(null,8).announce).toBe(false);
    expect(promotionCheck("invalid",8).announce).toBe(false);
    expect(promotionCheck("8",6)).toEqual({announce:false,record:"8"});
    expect(promotionCheck("8",8).announce).toBe(false);
    expect(promotionCheck("8",10)).toEqual({announce:true,record:"10"});
  });
  it("ne déduit rien de preuves absentes ou invalides", () => {
    expect(careerMemories({missions:[],metrics:{"natural-defense":-1}}).every(item=>!item.earned && item.value===null)).toBe(true);
  });
  it("n’ajoute aucune famille ni récompense", () => {
    const missions: KqMission[] = KQ_MISSION_DEFINITIONS.map(m=>({...m,progress: m.code==="five-curings"?2:1,claimed:false,unlocked:false,claimable:false,cardCount:0,entitlementId:null,packAvailable:null,rewardAvailable:true}));
    const data = {metrics:{"natural-defense":1},career:createChanvrierCareerSnapshot({completedCultures:2}),missions};
    const original = structuredClone(data);
    expect(careerMemories(data).filter(item=>item.earned)).toHaveLength(5);
    expect(data).toEqual(original);
    expect(KQ_MISSION_DEFINITIONS).toHaveLength(72);
    expect(ACHIEVEMENTS).toHaveLength(8);
    expect(ACHIEVEMENTS.flatMap(item=>item.thresholds)).toHaveLength(22);
  });
});
