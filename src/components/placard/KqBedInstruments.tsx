import type {ReactNode} from "react";
import sheet from "./KqLivingBedControls.module.css";
import {KQ_BED_WORM_GUILDS,type KqBedColonies} from "@/lib/kq-medium-recipes";
import { KQ_DIAL_MINERALS, KQ_DIAL_STATUS, getKqDialSoilStock, type KqDialReadings } from "@/lib/kq-bed-nutrient-dial";
import {getKqDashboardNutritionNotice} from "@/lib/kq-bed-dashboard-status";
import type {KqBedResources} from "@/lib/kq-bed-resources";
import styles from "./KqBedInstruments.module.css";

export function KqBedHabitatInstruments({ water, air, waterAlert, airAlert, controls }: {
  water?: number | null; air?: number | null; waterAlert?: boolean; airAlert?: boolean; controls?:Partial<Record<"water"|"air", KqBedDialControl>>;
}) {
  return <>
    {([{key:"water",name:"Eau",value:water,alert:waterAlert},
       {key:"air",name:"Aération",value:air,alert:airAlert}]).map(({key,name,value,alert})=>{
      const amount=typeof value==="number"&&Number.isFinite(value)?Math.min(100,Math.max(0,value)):null;
      const control=controls?.[key as "water"|"air"];
      const Tag=control?"button":"div";
      return <Tag key={key} {...(control?{...dialProps(control),className:styles.gauge+" "+sheet.gaugeControl}:{className:styles.gauge})} data-bed-instrument={key} data-warning={alert||undefined}>
        <div className={styles.gaugeFace}>
          <svg viewBox="0 0 56 56" aria-hidden="true">
            <circle className={styles.graduations} pathLength="48" cx="28" cy="28" r="26"/>
            <circle className={styles.track} cx="28" cy="28" r="21"/>
            {amount!==null&&<circle className={styles.amount} pathLength="100" cx="28" cy="28" r="21" strokeDasharray={`${amount} 100`}/>}
          </svg>
          <strong aria-label={amount===null?"Non relevé":undefined}>{amount===null?"—":key==="water"?`${Math.round(amount)} %`:`${Math.round(amount)}/100`}</strong>
        </div>
        <span>{name}{alert?<b aria-label="À surveiller"> !</b>:null}</span>
      </Tag>;
    })}
  </>;
}

export function KqBedMiniNutrition({ readings, resources }: { readings:KqDialReadings; resources?:KqBedResources }) {
  const soil=getKqDialSoilStock(readings,resources);
  const label=soil
    ? `${soil.projected?"Stock du sol disponible":"Stock du sol au dernier relevé"} · ${KQ_DIAL_MINERALS.map(item=>`${item.name} : ${soil.available[item.id]} points de jeu`).join(" ; ")}`
    : KQ_DIAL_MINERALS.map(item=>`${item.name} : ${KQ_DIAL_STATUS[readings[item.id]?.status??"unknown"]}`).join(" ; ");
  return <svg className={styles.miniDial} viewBox="0 0 80 80" role="img"
    aria-label={label} data-stock-mode={soil ? "soil" : undefined}>
    <circle className={styles.miniScale} pathLength="32" cx="40" cy="40" r="37"/>
    {KQ_DIAL_MINERALS.map(({id,symbol,angle},index)=>{
      const state=soil ? (soil.available[id]===0?"soil-empty":"soil-present") : readings[id]?.status??"unknown";
      return <g key={id} data-mini-nutrient={id} data-state={state}>
        <path key={state} className={styles.miniArc} transform={`rotate(${angle} 40 40)`} d="M 46 8 A 33 33 0 0 1 72 34"/>
        <text x={index===0||index===3?27:53} y={index<2?32:53}>{symbol}</text>
      </g>;
    })}
  </svg>;
}

const populationLabels = {
  steady:"En équilibre",low:"Population faible",excess:"Surpopulation",
  absent:"Absente",extinct:"Éteinte",vacated:"Déplacée hors du bac",introduced:"Installée, en attente de relevé",unknown:"Non relevée",
} as const;

export function KqBedLifeDial({ colonies }: { colonies?:KqBedColonies }) {
  const observations=colonies?.observation;
  const wormStates=KQ_BED_WORM_GUILDS.map(guild=>observations?.[guild]);
  const wormReading:typeof wormStates[number]=wormStates.includes("tracked")?"tracked":wormStates.includes("introduced")?"introduced":
    wormStates.includes("unknown")?"unknown":wormStates.includes("extinct")?"extinct":wormStates.includes("vacated")?"vacated":wormStates.every(state=>state==="absent")?"absent":undefined;
  const readings=[
    {label:"Vers",colony:colonies?.worms,reading:wormReading},
    {label:"Collemboles",colony:colonies?.springtails,reading:observations?.springtails},
    {label:"Cloportes",colony:colonies?.woodlice,reading:observations?.woodlice},
  ].map(item=>({...item,state:item.reading&&item.reading!=="tracked"?item.reading:item.colony?.status??"unknown"}));
  return <svg className={styles.lifeDial} viewBox="0 0 80 80" role="img"
    aria-label={readings.map(item=>`${item.label} : ${populationLabels[item.state]}`).join(" ; ")} data-bed-life-dial>
    <circle className={styles.miniScale} pathLength="32" cx="40" cy="40" r="37"/>
    <circle className={styles.lifeInner} cx="40" cy="40" r="24"/>
    {readings.map(({label,state},index)=><g key={label} data-family={label} data-state={state}>
      <circle key={state} className={styles.lifeArc} cx="40" cy="40" r="31" pathLength="100"
        strokeDasharray="27 100" transform={`rotate(${-137+index*120} 40 40)`}/>
      <circle className={styles.lifeSample} cx={30+index*10} cy="40" r="2.8"/>
    </g>)}
  </svg>;
}

type KqBedDialControl={onClick:()=>void;disabled?:boolean;expanded?:boolean;controls?:string;dialog?:boolean;tutorial?:string};
type DialKey="water"|"air"|"life"|"reserve";
const dialProps=(control:KqBedDialControl)=>({type:"button" as const,onClick:control.onClick,disabled:control.disabled,
 "aria-expanded":control.expanded,"aria-controls":control.controls,"aria-haspopup":control.dialog?"dialog" as const:undefined,"data-sylvain-target":control.tutorial});
export function KqBedDashboard({water,air,waterAlert,airAlert,lifeAlert,nutritionAlert,notice,reserveLabel,colonies,readings,resources,controls,heading,children}:{
 water?:number|null;air?:number|null;waterAlert?:boolean;airAlert?:boolean;lifeAlert?:boolean;nutritionAlert?:boolean;notice?:string;reserveLabel?:string;
 colonies?:KqBedColonies;readings:KqDialReadings;resources?:KqBedResources;controls:Partial<Record<DialKey,KqBedDialControl>>;heading?:ReactNode;children?:ReactNode;
}) {
 const life=controls.life, nutrition=controls.reserve;
 const nutrientNotice=getKqDashboardNutritionNotice(readings,notice);
 return <section aria-label="Tableau du bac" className={sheet.dashboard} data-bed-dashboard>
  {heading}
  <div className={sheet.gaugeLine} data-bed-gauge-line>
   <KqBedHabitatInstruments water={water} air={air} waterAlert={waterAlert} airAlert={airAlert} controls={controls}/>
   {life&&<button {...dialProps(life)} className={sheet.gaugeControl} data-bed-panel="life" data-warning={lifeAlert||undefined}>
    <KqBedLifeDial colonies={colonies}/><span>Habitants{lifeAlert&&<b className={styles.warningMark} aria-label="À surveiller"> !</b>}</span>
   </button>}
   {nutrition&&<button {...dialProps(nutrition)} className={sheet.gaugeControl} data-bed-panel="reserve" data-warning={nutritionAlert||undefined}>
    <KqBedMiniNutrition readings={readings} resources={resources}/><span>Nutrition{nutritionAlert&&<b className={styles.warningMark} aria-label="À surveiller"> !</b>}</span>{reserveLabel&&<span className="sr-only">{reserveLabel}</span>}
   </button>}
  </div>
  {nutrientNotice&&<p className={sheet.dashboardNotice} data-bed-dashboard-notice>{nutrientNotice}</p>}
  {children}
 </section>;
}
