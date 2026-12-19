"use client";
import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import type {WarehouseCareTarget} from "./KqWarehouseCareOrders";
import type {KqWarehouseNutritionCode} from "@/lib/kanab-quest-warehouse-care";

type Page="manual"|"products"|"health";
type Target=WarehouseCareTarget&{zoneId:string;section:"manual"|"products"};
export type KqBedCareRenderer=(view:{
 page:Page;target:Target;inspect:()=>void;release?:()=>void;
 back:()=>void;onBusy:(busy:boolean)=>void;
})=>ReactNode;

/** Local navigation in the existing bed dialog. Keep the camera, selected
 * animal, scroll position and nutrition choice mounted during a transaction. */
export function useKqBedCare(zoneId:string,placing:boolean,refresh? :()=>Promise<boolean>){
 const [view,setView]=useState<{target:Target;page:Page;previous?:Page}|null>(null);
 const [busy,setBusy]=useState(false);
 const heading=useRef<HTMLHeadingElement>(null);
 const origin=useRef<HTMLElement|null>(null);
 const sequence=useRef(0);
 const visible=!!view&&!placing;
 useEffect(()=>{
  if(!visible)return;
  const frame=requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  return ()=>cancelAnimationFrame(frame);
 },[view,visible]);
 const open=useCallback((page:Page,productCode?:KqWarehouseNutritionCode)=>{
  if(view||busy)return;
  origin.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setView({page,target:{zoneId,section:page==="products"?"products":"manual",kind:"water",
    key:++sequence.current,fromCutaway:true,productCode}});
 },[view,busy,zoneId]);
 function inspect(){
  if(view&&!busy&&view.page!=="health")setView({...view,previous:view.page,page:"health"});
 }
 function reset(){setView(null);setBusy(false);}
 function back(){
  if(!view||busy)return;
  if(view.previous){setView({target:view.target,page:view.previous});return;}
  reset();
  if(refresh)void refresh();
  const button=origin.current;
  origin.current=null;
  requestAnimationFrame(()=>{if(button?.isConnected)button.focus({preventScroll:true});});
 }
 return {view,visible,heading,busy,setBusy,open,inspect,reset,back};
}
