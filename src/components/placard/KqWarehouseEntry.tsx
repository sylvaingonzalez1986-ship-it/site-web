"use client";

import type { KqHarvestMarketSection } from "@/lib/kanab-quest-harvests";

import { useCallback, useEffect, useMemo, useState, type ReactNode, type ComponentProps } from "react";
import { getKqEquipmentBuildingNumber, getKqEquipmentDefinition } from "@/lib/kanab-quest-equipment";
import { KqEquipmentInventoryModal } from "./KqEquipmentInventoryModal";
import { KQ_ROOM_LIFE_PATH, isRoomLifeReport, isRoomLifeReplacementReceipt, RoomLifeDefinitiveError, type RoomLifeAdapter } from "@/lib/kq-room-life-contract";
import { KqWarehouse } from "./KqWarehouse";
import { useKqSelectTent, useKqTentSelection, type KqTentOverview, type KqSharedEquipmentOverview, type KqBuildingEquipmentOverview } from "./KqTentSelector";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import type { KqProductionSnapshot } from "./KqProductionCapacity";
import type { KqMachineCondition } from "@/lib/kanab-quest-maintenance";
import type { KqCultureEquipmentCondition } from "@/lib/kanab-quest-culture-wear";
import type { ChanvrierCareerSnapshot } from "@/lib/chanvrier-career";
import type { ChanvrierProfile } from "@/lib/arena-chanvrier";

type Snapshot={chanvrierProfile?:ChanvrierProfile|null;equipmentScopeVersion?:2|3;career?:ChanvrierCareerSnapshot;storageCapacity?:{freeUnits:number;totalUnits:number}|null;expansionEnergyCents?:number;tentNumber?:number;tents?:KqTentOverview[];buildings?:KqBuildingEquipmentOverview[];sharedEquipment?:KqSharedEquipmentOverview;ownedCodes:string[];purchasedCodes:string[];equippedCodes:string[];levels:Record<string,number>;cashCents:number;productionUnits?:number;production?:KqProductionSnapshot;maintenance?:Record<string,KqMachineCondition>;cultureWear?:Record<string,KqCultureEquipmentCondition>;activeRun?:boolean};
const EMPTY:Snapshot={ownedCodes:[],purchasedCodes:[],equippedCodes:[],levels:{},cashCents:0};
type WarehouseEntryProps = Pick<ComponentProps<typeof KqWarehouse>, "renderZoneCulture" | "initialCultureOpen" | "initialCultureRunId" | "initialCultureCare" | "onCloseCulture" | "onOpenPostHarvest" | "roomEquipmentTrial" | "capacityForDryingLot"> & {workspaceNavigation?:boolean;draftOwnerId?:string;embedded?:boolean;workshopOnly?:boolean;showWorkshopHeading?:boolean;initialZoneId?:string|null;initialCareOverview?:boolean;initialFlowerId?:string;initialEmployeeId?:string;initialShopOpen?:boolean;initialStorageEquipmentOpen?:boolean;initialEquipmentCode?:string|null;initialSection?:"equipment"|"storage"|"processing"|"irrigation"|"drying";initialWorkshopTab?:"trim"|"machines";onClose:()=>void;onReturnToVillage?:()=>void;onOpenShop?:(code?:string)=>void;onOpenTransform?:()=>void;onOpenCulture?:(href:string)=>void;onOpenMarket?: (flowerId?: string, section?: KqHarvestMarketSection) => void;onOpenHarvests?:(flowerId?:string)=>void;onOpenStaff?:()=>void;onBusyChange?:(busy:boolean)=>void;contextNavigation?:ReactNode;onGuideTools?:(node:HTMLSpanElement|null)=>void;onOpenWarehouse?:()=>void};

/** Existing teaching sessions keep their isolated equipment fixture and never migrate an account. */
export function KqWarehouseEntry(props: WarehouseEntryProps) {
  const api = useKqTutorialApi();
  const roomLife = useMemo<RoomLifeAdapter | undefined>(() => {
    if (api.isTutorial || !props.roomEquipmentTrial || (process.env.NEXT_PUBLIC_KQ_ROOM_LIFE_SANDBOX !== "1" && process.env.NEXT_PUBLIC_KQ_ROOM_LIFE_ADMIN_ROLLOUT !== "1")) return undefined;
    async function readReport(assetId: string, request?: RequestInit) {
      const response = await api.request(request ? KQ_ROOM_LIFE_PATH : KQ_ROOM_LIFE_PATH + "?" + new URLSearchParams({ asset: assetId }), { cache: "no-store", ...request });
      const value: unknown = await response.json();
      if (!response.ok && response.status <500) {
        const message = value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : "Réparation refusée.";
        throw new RoomLifeDefinitiveError(response.status,message);
      }
      if (!response.ok || !isRoomLifeReport(value, assetId)) throw new Error("État non confirmé.");
      return value;
    }
    return {
      read: async asset => {
        const report = await readReport(asset);
        if (report.paidCents !== undefined || report.replacedAssetId !== undefined) throw new Error("Un relevé ne peut pas valider un paiement.");
        return report;
      },
      replace: async command => {
        const response = await api.request(KQ_ROOM_LIFE_PATH, { method: "POST", cache: "no-store",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) });
        const receipt: unknown = await response.json();
        if (!response.ok && response.status < 500) {
          const message = receipt && typeof receipt === "object" && "error" in receipt && typeof receipt.error === "string"
            ? receipt.error : "Remplacement refusé.";
          throw new RoomLifeDefinitiveError(response.status, message);
        }
        if (!response.ok || !isRoomLifeReplacementReceipt(receipt, command)) throw new Error("Achat non confirmé.");
        api.notify("kq:equipment-updated");
        return receipt;
      },
      repair: async command => {
        const report = await readReport(command.assetId, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) });
        api.notify("kq:equipment-updated");
        return report;
      },
    };
  },[api,props.roomEquipmentTrial]);
  return (api.isTutorial && !api.nativeWarehouse) || props.workshopOnly ? <LegacyKqWarehouseEntry {...props} /> : <KqWarehouse key={props.draftOwnerId ?? "local"} {...props} roomLife={roomLife} draftStore={api.warehouseDraftStore} onOpenCulture={props.onOpenCulture ?? api.onOpenCulture} />;
}

function LegacyKqWarehouseEntry({embedded=false,workshopOnly=false,showWorkshopHeading,initialEquipmentCode,initialSection="equipment",onClose,onOpenShop=()=>{},onOpenTransform,onBusyChange}:WarehouseEntryProps){
  const api=useKqTutorialApi();
  const selectKqTent=useKqSelectTent();
  const selectedTentNumber=useKqTentSelection();
  const tentNumber=workshopOnly?1:selectedTentNumber;
  const [snapshot,setSnapshot]=useState<Snapshot>(EMPTY);
  const [snapshotKnown,setSnapshotKnown]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>{setLoading(true);setRevision(value=>value+1);},[]);
  useEffect(()=>api.subscribe(["kq:equipment-updated"],refresh),[refresh,api]);
  useEffect(()=>{
    const controller=new AbortController();let cancelled=false;
    void(async()=>{try{
      const response=await api.request("/api/arena/placard/equipment?tentNumber="+tentNumber,{cache:"no-store",signal:controller.signal});const body=await response.json();
      if(!response.ok)throw new Error(body.error||"Entrepôt indisponible.");
      if(!body||!Array.isArray(body.ownedCodes)||!Array.isArray(body.purchasedCodes)||!Array.isArray(body.equippedCodes)||!body.levels||!Number.isFinite(body.cashCents))throw new Error("Les informations de l’entrepôt sont incomplètes.");
      if(!cancelled){setSnapshot(body);setSnapshotKnown(true);setError("");if(!workshopOnly&&body.tentNumber && body.tentNumber!==tentNumber)selectKqTent(body.tentNumber);}
    }catch(reason){if(!cancelled)setError(reason instanceof Error?reason.message:"Entrepôt indisponible.");}
    finally{if(!cancelled)setLoading(false);}})();
    return()=>{cancelled=true;controller.abort();};
  },[revision,tentNumber,api,selectKqTent,workshopOnly]);
  const selectedTent=snapshot.tents?.find(tent=>tent.tentNumber===tentNumber);
  const selected=selectedTent?.ownedCodes&&selectedTent.purchasedCodes
    ? {...selectedTent,ownedCodes:selectedTent.ownedCodes,purchasedCodes:selectedTent.purchasedCodes}
    : (snapshot.tentNumber??1)===tentNumber?snapshot:null;
  const selectTent=(number:number)=>{
    if(!snapshot.tents?.some(tent=>tent.tentNumber===number))return;
    setError("");selectKqTent(number);
  };
  const shared=snapshot.sharedEquipment;
  const building=snapshot.equipmentScopeVersion===3?snapshot.buildings?.find(item=>item.buildingNumber===getKqEquipmentBuildingNumber(tentNumber)):undefined;
  return <KqEquipmentInventoryModal embedded={embedded} workshopOnly={workshopOnly} showWorkshopHeading={showWorkshopHeading} onBusyChange={onBusyChange} {...snapshot} {...(selected??EMPTY)}
    inventoryKnown={snapshotKnown&&selected!==null}
    cashCents={snapshot.cashCents}
    career={snapshot.career}
    chanvrierProfile={snapshot.chanvrierProfile}
    sharedEquipment={shared}
    buildings={snapshot.buildings}
    ownedCodes={[...new Set([...(selected?.ownedCodes??[]),...(building?.ownedCodes??[]),...(shared?.ownedCodes??[])])]}
    purchasedCodes={[...new Set([...(selected?.purchasedCodes??[]),...(building?.purchasedCodes??[]),...(shared?.purchasedCodes??[])])]}
    equippedCodes={[...new Set([...(selected?.equippedCodes??[]),...(building?.equippedCodes??[]),...(shared?.equippedCodes??[])])]}
    levels={{...selected?.levels,...building?.levels,...shared?.levels}}
    maintenance={{...selected?.maintenance,...building?.maintenance,...shared?.maintenance}} cultureWear={{...selected?.cultureWear,...building?.cultureWear}}
    tentNumber={tentNumber} tents={snapshot.tents??[]} onSelectTent={selectTent}
    loading={loading} loadError={error||(snapshotKnown&&!selected?"L’inventaire de cet emplacement n’est pas disponible.":"")} onRetry={refresh} onClose={onClose} onOpenShop={onOpenShop} onOpenTransform={onOpenTransform}
    initialSection={workshopOnly||initialSection==="processing"||initialSection==="irrigation"||initialSection==="drying"?"equipment":initialSection} initialSlot={getKqEquipmentDefinition(initialEquipmentCode??"")?.slot}/>;
}
