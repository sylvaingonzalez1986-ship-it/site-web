import { describe, expect, it } from "vitest";
import { getKqStorageLotIdentities } from "./kq-storage-lot-identity";
import { createKqOperationsLesson, getKqOperationsStorage } from "./kanab-quest-operations-lesson";

const sample = getKqOperationsStorage(createKqOperationsLesson("warehouse")).lots[0];
function lot(flowerId: string, harvestedAt: string, varietyName = "Suver Haze") {
  return {...sample, flowerId, varietyName, projection:{...sample.projection, harvestedAt}};
}

describe("repères de récoltes homonymes", () => {
  it("n’ajoute aucun repère quand les noms diffèrent", () => {
    expect(getKqStorageLotIdentities([lot("one","2026-12-08"),lot("two","2026-12-08","Strawnana OG")]).size).toBe(0);
  });
  it("sépare les dates, et les suffixes quand la minute imprimée est identique", () => {
    const a=lot("a1234567","2026-12-08T11:00:01Z");
    const b=lot("b1234567","2026-12-08T11:00:39Z","suver haze");
    const c=lot("c8866886","2026-12-09T11:00:01Z");
    const map=getKqStorageLotIdentities([a,b,c]);
    expect(map.get(a.flowerId)?.dateLabel).toBe(map.get(b.flowerId)?.dateLabel);
    expect(map.get(a.flowerId)?.reference).toBe(a.flowerId);
    expect(map.get(b.flowerId)?.reference).toBe(b.flowerId);
    expect(map.get(c.flowerId)?.reference).toBeUndefined();
  });
  it("affiche les données manquantes sans inventer de date", () => {
    const map=getKqStorageLotIdentities([lot("a1234",""),lot("b4321","date inconnue")]);
    expect(map.get("a1234")).toEqual({harvestedAt:null,dateLabel:"Date de récolte inconnue",reference:"1234"});
    expect(map.get("b4321")?.reference).toBe("4321");
  });
});
