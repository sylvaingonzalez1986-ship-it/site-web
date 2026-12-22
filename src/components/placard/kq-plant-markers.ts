import {probes, type exposure} from "./kq-four-study";
import { branchCode } from "./kq-plant-art";
import { kqFlowerVisualPhase,kqFlowerVisualPhases } from "./kq-plant-spikes";

type LightSite = Pick<ReturnType<typeof exposure>["nodes"][number],"p"|"direct"|"stops"|"mask"|"field"> & {scale?:number};
type Marker = { x: number; y: number; side: number; light: number; id: string };
type Slot = { x: number; y: number };
export type LightMarkerHit = Slot & {id: string; radius: number};

export function plantLightSites(e: ReturnType<typeof exposure>,flowering=false,late=false) {
  const phase=(amount:number,induction:number)=>flowering?kqFlowerVisualPhases[kqFlowerVisualPhase(amount,induction,late)]:null;
  return [
    ...e.nodes.filter(n => n.status !== "removed").map(n => ({...n, id:"n:"+n.id, side:n.side, label:"Bourgeon "+branchCode(n.childKey), phase:n.floralSite?phase(n.floret,n.floretInduction):null})),
    ...e.tips.map(t => ({...t,id:"t:"+t.key,side:0,label:"Pointe "+branchCode(t.key),phase:phase(t.bloom,t.induction)})),
    ...e.forks.map(f => ({...f,id:"f:"+f.key,side:0,label:"Départ "+branchCode(f.key),phase:null})),
    ...e.joins.map(j => ({...j,id:"j:"+j.key,side:0,label:"Attache "+(j.key==="trunk"?"du tronc":branchCode(j.key)),phase:null})),
  ].filter(site => !("scale" in site) || (site.scale ?? 1) > 0) as (LightSite & {id: string; side: number; label: string; phase:string|null})[];
}

// Name the first physical obstacle on each ray, even when two successive
// actions change that obstacle without changing the amount of direct light.
export function shadeSources(site:LightSite|undefined){
  const counts=new Map<string,number>();
  if(site?.field)for(const hit of site.stops){
    if(hit)counts.set(hit.id,(counts.get(hit.id)??0)+1);
  }
  return [...counts].map(([id,count])=>({id,count})).sort((a,b)=>b.count-a.count);
}

export function lightChanges(before:LightSiteWithId[],after:LightSiteWithId[]){
  const current=new Map(after.map(site=>[site.id,site.direct]));
  let brighter=0,darker=0,removed=0;
  for(const site of before){
    const direct=current.get(site.id);
    if(direct===undefined)removed++;
    else if(direct>site.direct)brighter++;
    else if(direct<site.direct)darker++;
  }
  return {brighter,darker,removed};
}
type LightSiteWithId=LightSite & {id:string};

// Draw in the plant frame, before the CSS-space collision layout. Each ray
// ends at exactly the hit used by the simulation, never at the shifted ring.
function drawLightPath(c:CanvasRenderingContext2D,site:LightSite,k:number,ceiling:number){
  if(!site.field)return;
  const [x,y]=site.p;
  c.save();
  c.lineCap="round";
  c.lineWidth=Math.min(1.45,1.6/k);
  probes.forEach((dx,i)=>{
    const hit=site.stops[i],end=hit?.y??y;
    c.beginPath();c.moveTo(x+dx,Math.min(ceiling,end));c.lineTo(x+dx,end);
    c.strokeStyle=hit?"#ffe297":"#fff7a2";c.stroke();
    if(hit){
      c.beginPath();c.moveTo(x+dx,hit.y);c.lineTo(x+dx,y);
      c.strokeStyle="#102d26dd";c.setLineDash([2.5/k,2.5/k]);c.stroke();c.setLineDash([]);
      c.fillStyle="#ff9750";c.beginPath();c.arc(x+dx,hit.y,Math.min(1.45,1.65/k),0,2*Math.PI);c.fill();
    }
  });
  c.restore();
}

// Use CSS pixels so both the loupe and high-DPI screens preserve the gap
// between the two axils, even when their atlas positions nearly coincide.
export function drawPlantMarkers(c: CanvasRenderingContext2D, e: ReturnType<typeof exposure>, k: number, selected?: string, ceiling=27, options: { overview?: boolean; showRays?: boolean } = {}): LightMarkerHit[] {
  if (!(k > 0) || !c.canvas.width || !c.canvas.height) return [];
  const view = c.getTransform(), ratio = view.a / k;
  const w = c.canvas.width / ratio, h = c.canvas.height / ratio;
  if (options.overview === false) {
    const site = plantLightSites(e).find(entry => entry.id === selected);
    if (!site || !site.p) return [];
    const x = site.p[0] * k + view.e / ratio, y = site.p[1] * k + view.f / ratio;
    if (x < 0 || x > w || y < 0 || y > h) return [];
    if (options.showRays) drawLightPath(c, site, k, ceiling);
    c.save();
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.beginPath();
    c.arc(x, y, 5, 0, Math.PI * 2);
    c.fillStyle = site.direct > 0 ? "#ffca42" : "#102d26";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = "#fff8d7";
    c.stroke();
    c.restore();
    return [{ x, y, id: site.id, radius: 5 }];
  }
  const marks: Marker[] = [];
  for (const site of plantLightSites(e)) {
    const x = site.p[0] * k + view.e / ratio, y = site.p[1] * k + view.f / ratio;
    // The simulation already reserves a zero-length tip while an axil wakes.
    if (x < 0 || x > w || y < 0 || y > h) continue;
    if(site.id===selected&&options.showRays!==false)drawLightPath(c,site,k,ceiling);
    // Direct light only. The simulation also includes diffuse light in site.light.
    marks.push({ x, y, side: site.side, light: site.direct, id: site.id });
  }
  if (!marks.length) return [];

  // Reserve one separate space per reading, with left/right slots for paired
  // axils. Keep even a dense family within the visible part of the canvas.
  const cols = Math.ceil(Math.sqrt(marks.length * w / h));
  const rows = Math.ceil(marks.length / cols);
  const preferred = Math.max(12, Math.sqrt(w * h / (8 * marks.length)));
  const pitch = Math.min(k > 1 ? 20 : 16, preferred, w / cols, h / rows);
  const nx = Math.max(cols, Math.floor(w / pitch)), ny = Math.max(rows, Math.floor(h / pitch));
  const free: Slot[] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    free.push({ x: (i + .5) * w / nx, y: (j + .5) * h / ny });
  }
  const targets = marks.map(m => ({ x: m.x + m.side * pitch * .68, y: m.y }));
  const slots = targets.map(t => {
    let best = 0, distance = Infinity;
    for (let i = 0; i < free.length; i++) {
      const d = (t.x - free[i].x) ** 2 + (t.y - free[i].y) ** 2;
      if (d < distance) { best = i; distance = d; }
    }
    return free.splice(best, 1)[0];
  });

  // Pull the discs back towards their anchors wherever there is space.
  const r = pitch * .38;
  for (const f of [1, .5, .25]) slots.forEach((s, i) => {
    const x = s.x + (targets[i].x - s.x) * f, y = s.y + (targets[i].y - s.y) * f;
    if (x < r + 1 || x > w - r - 1 || y < r + 1 || y > h - r - 1) return;
    if (slots.some(p => p !== s && (p.x - x) ** 2 + (p.y - y) ** 2 < (pitch * .94) ** 2)) return;
    s.x = x; s.y = y;
  });

  // Reduce the sum of squared leader lengths to limit crossings in dense areas.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < slots.length; i++) for (let j = 0; j < i; j++) {
      const a = marks[i], b = marks[j], u = slots[i], v = slots[j];
      if ((a.x - b.x) * (u.x - v.x) + (a.y - b.y) * (u.y - v.y) < 0) {
        slots[i] = v; slots[j] = u;
      }
    }
  }

  c.save();
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.lineCap = "round";
  c.beginPath();
  marks.forEach((m, i) => {
    const s = slots[i];
    if (Math.hypot(s.x - m.x, s.y - m.y) > r) {
      c.moveTo(m.x, m.y); c.lineTo(s.x, s.y);
    }
  });
  const ink = "#102d26", cream = "#fff8d7";
  c.strokeStyle = ink; c.lineWidth = 2.6; c.stroke();
  c.strokeStyle = cream; c.lineWidth = 1; c.stroke();

  const index=marks.findIndex(m=>m.id===selected);
  if(index>=0){
    const m=marks[index],s=slots[index];
    c.beginPath();c.moveTo(m.x,m.y);c.lineTo(s.x,s.y);
    c.lineWidth=4;c.strokeStyle=ink;c.stroke();
    c.lineWidth=2;c.strokeStyle="#ffca42";c.stroke();
    c.beginPath();c.arc(m.x,m.y,2.4,0,2*Math.PI);
    c.fillStyle="#fff6a0";c.fill();c.strokeStyle=ink;c.lineWidth=1;c.stroke();
  }

  const top = -Math.PI / 2, turn = 2 * Math.PI;
  c.lineWidth = pitch * .09;
  slots.forEach(({ x, y }, i) => {
    c.fillStyle = ink;
    c.strokeStyle = marks[i].id === selected ? "#ffca42" : cream;
    c.lineWidth = marks[i].id === selected ? 2 : pitch * .09;
    c.beginPath(); c.arc(x, y, r, 0, turn); c.fill(); c.stroke();
    if (marks[i].light > 0) {
      c.fillStyle = "#ffca42";
      c.beginPath(); c.moveTo(x, y);
      c.arc(x, y, r * .8, top, top + turn * marks[i].light);
      c.fill();
    }
  });
  c.beginPath();
  c.restore();
  return slots.map((slot,i)=>({...slot,id:marks[i].id,radius:r}));
}
