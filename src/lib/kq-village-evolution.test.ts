import {describe,expect,it} from "vitest";
import {advanceVillageEvidence,villageEvolution,villageEvolutionLabel,villageRoomHref,villageSignDetail} from "./kq-village-evolution";
import {readKqWorldLife} from "./kq-world-life";
const shop={id:"one",name:"Boutique témoin",city:"Rennes"};
const read=(sequence:number,revision:number,clients:number,shops:typeof shop[],scope="owner:a")=>readKqWorldLife({scope,sequence,commerce:{revision,clients,prospectedShops:shops}});
describe("village evolution on accepted real snapshots",()=>{
 it("keeps absent state unknown; explicit zeros are distinguishable",()=>{expect(villageEvolution(null).contacts).toBeNull(); const state=villageEvolution(read(1,1,0,[]));expect(state.clients).toBe(0);expect(state.contacts).toEqual([]);expect(villageEvolutionLabel("market",state,"fr")).toBe("0 contacts · 0 clients");});
 it("first read displays real progression but never celebrates it",()=>{const result=advanceVillageEvidence(null,read(1,1,2,[shop]),true);expect(result.marketChanged).toBe(false);expect(villageEvolution(result.baseline).contacts).toEqual([shop]);});
 it("reacts to a verified new shop and client aggregate",()=>{const result=advanceVillageEvidence(read(1,1,0,[]),read(2,2,2,[shop]),true);expect(result.marketChanged).toBe(true);expect(villageEvolutionLabel("market",villageEvolution(result.baseline),"fr")).toBe("1 contact · 2 clients");});
 it("never replays after source error, reload or account change",()=>{const before=read(1,1,0,[]), after=read(2,2,2,[shop]);const unavailable=readKqWorldLife({scope:before.scope,sequence:2,commerce:null});const reset=advanceVillageEvidence(before,unavailable,true);expect(villageEvolution(reset.baseline).contacts).toBeNull();expect(advanceVillageEvidence(reset.baseline,read(3,2,2,[shop]),true).marketChanged).toBe(false);expect(advanceVillageEvidence(null,after,true).marketChanged).toBe(false);expect(advanceVillageEvidence(before,read(2,2,2,[shop],"owner:b"),true).marketChanged).toBe(false);});
 it("rejects malformed, duplicate rows and revision rollback",()=>{const before=read(1,2,2,[shop]);const malformed=read(2,3,3,[shop,shop]);expect(villageEvolution(malformed).contacts).toBeNull();const lower=advanceVillageEvidence(before,read(2,1,0,[]),true);expect(lower.marketChanged).toBe(false);expect(villageEvolution(lower.baseline).clients).toBeNull();});
 it("suppresses effects while overlay or document is not visible",()=>{expect(advanceVillageEvidence(read(1,1,0,[]),read(2,2,5,[shop]),false).marketChanged).toBe(false);});
 it("does not count missing storage data or assume ready dates",()=>{expect(villageEvolution(read(1,1,0,[])).drying).toBeNull();});
});

describe("village shortcuts", () => {
  const transfers = (count: number) => villageEvolution(readKqWorldLife({
    scope: "a", sequence: 1, storage: {
      serverNow: "2026-03-10T00:00:00Z",
      lots: [{ flowerId:"lot?&3", varietyName:"C", flowerStatus:"available", projection: { stage:"ready", readyAt:"2026-03-09T00:00:00Z" } }],
      dryingTransfers: Array.from({length:count}, (_, index) => ({
        flowerId: "dry/" + index, varietyName: "A", units: 1, readyAt: "2026-03-08T00:00:00Z"
      }))
    }
  }));
  it("keeps ready sales visible whatever the customer count", () => {
    const value = villageEvolution(read(1,1,123,[shop]));
    expect(villageSignDetail("market",value,"1 lot à vendre","fr",1)).toBe("1 lot à vendre");
    expect(villageSignDetail("market",value,"Aucun lot prêt","fr",0)).toBe("1 contact");
    expect(villageEvolutionLabel("market",value,"fr")).toBe("1 contact · 123 clients");
  });
  it("prioritises a transfer and leaves the other room accessible", () => {
    expect(villageSignDetail("warehouse",transfers(1),"En culture","fr")).toBe("1 lot à transférer");
    expect(villageSignDetail("warehouse",transfers(0),"Growing","en")).toBe("1 mature lot");
  });
  it("opens an unambiguous ready lot by its own encoded identity", () => {
    const one = transfers(1);
    expect(villageRoomHref("drying",one.dryingTarget)).toBe("/arene/placard?view=workshop&section=drying&flower=dry%2F0");
    expect(villageRoomHref("storage",one.storageTarget)).toBe("/arene/placard?view=workshop&section=storage&flower=lot%3F%263");
  });
  it("never silently chooses among lots or invents a target", () => {
    for (const data of [transfers(2), transfers(0), villageEvolution(null)]) {
      expect(data.dryingTarget).toBeNull();
      expect(villageRoomHref("drying", data.dryingTarget)).toBe("/arene/placard?view=workshop&section=drying");
    }
  });
});
