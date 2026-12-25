import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {KqBedWaterPanel} from '@/components/placard/KqBedWaterPanel';
import {KqBedLifeMenu} from '@/components/placard/KqBedLifeMenu';
import {KqBedAirPanel} from '@/components/placard/KqBedAirPanel';
import {KqBedNutritionPanel} from '@/components/placard/KqBedNutritionPanel';
import mobile from '@/components/placard/KqMobileLayout.module.css';
import retro from '@/components/contest/ArenaRetro.module.css';
import '@/components/placard/kq-estran.css';
import '@/components/placard/kq-typography.css';
const bed={area:1,volumeMl:250000,revision:1,cycles:1,covered:true,worms:true,springtails:true,residueUnits:2,reserve:1,careDue:false,feedReadyAt:null,colonies:{habitat:{active:true,water:55,airIndex:61,structure:62,pressure:'none',samples:4},worms:{points:4,capacity:4,status:'steady'},springtails:{points:3,capacity:4,status:'steady'},woodlice:{points:2,capacity:4,status:'steady'}}};
const living={beds:{fixture:bed},requiredZoneIds:['fixture'],mlPerM2:250000,wormPriceCents:750,springtailPriceCents:500,compostFree:1};
const view={zones:[{id:'fixture',name:'Bac fictif',area:1,running:true}],cashCents:20000,inventory:{},rules:{ingredients:{}},livingSoil:living};
const click=()=>{window.__actions=(window.__actions??0)+1;};
const demo=<p>État fictif de recette · détails disponibles.</p>;
function Trial(){const [section,setSection]=useState('water');return <main data-kq-skin="estran" className={mobile.scope} style={{width:'100%',height:'100dvh',display:'grid',gridTemplateRows:'auto minmax(0,1fr)',background:'#fff3d3',color:'#103b32',padding:'8px',boxSizing:'border-box'}}><nav style={{display:'flex',flexWrap:'wrap',gap:4}}>{['water','air','life','nutrition'].map(s=><button key={s} onClick={()=>setSection(s)} data-fixture-view={s} aria-pressed={section===s} className={retro.sectionSign} style={{minHeight:44}}>{({water:"Eau",air:"Aération",life:"Habitants",nutrition:"Nutrition"})[s]}</button>)}</nav><div data-panel-root style={{overflow:'auto',minWidth:0,minHeight:0,background:'#fff3d3'}}>{section==='water'?<KqBedWaterPanel bed={bed} view={view} zoneId="fixture" running disabled={false} onWater={click} onLiquid={click} onOllas={click} onFill={click}/>:section==='air'?<KqBedAirPanel bed={bed} onBack={click} onMix={click} onWorms={click}/>:section==='life'?<KqBedLifeMenu bed={bed} locked={false} fauna={demo} microbes={demo} companions={demo} auxiliaries={demo} extras={null}/>:<KqBedNutritionPanel bed={bed} living={living} zoneId="fixture" cash={20000} running={false} readings={{}} links={{air:click,examine:click,liquid:click}} openMulch={click} blocked={false} choose={click} confirmation={null} reserveActions={null} savedReserve={false}/>}</div></main>}
createRoot(document.getElementById('root')).render(<Trial/>);
