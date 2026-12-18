import {kqBedObservationSeconds} from "./kq-bed-observation-clock";
import type {KqBedFaunaRelease, KqBedPopulationGroup} from "./kq-medium-recipes";

// Same age unit and maturity boundaries as the two game transitions.
// The size ratios are art direction, not a biological calibration.
const maturity: Record<KqBedPopulationGroup,number>={epigeic:16,endogeic:20,anecic:24,springtails:8,woodlice:16};
const newborn: Record<KqBedPopulationGroup,number>={epigeic:.37,endogeic:.37,anecic:.37,springtails:.52,woodlice:.42};
export function kqBedFaunaSize(group:KqBedPopulationGroup,age:number|undefined) {
 if(age==null||!Number.isFinite(age))return 1;
 const fraction=Math.min(1,Math.max(0,age/maturity[group]));
 return newborn[group]+(1-newborn[group])*fraction;
}

export type KqBedReleaseOrigin={x:number;y:number;layer:number;seconds:number};
type Point={x:number;y:number};
export function kqBedReleasePoint(release:Pick<KqBedFaunaRelease,"x"|"y"|"layer">):Point{
 return {x:release.x,y:125+395*(release.y===undefined?[.12,.43,.75][release.layer]:release.y/1000)};
}
export function kqBedReleaseOrigin(release:KqBedFaunaRelease):KqBedReleaseOrigin{
 return {...kqBedReleasePoint(release),layer:release.layer,seconds:kqBedObservationSeconds(Date.parse(release.introducedAt)||0)};
}
export function kqBedReleasePose(origin:KqBedReleaseOrigin|undefined,target:Point,time:number,duration:number):Point{
 if(!origin)return target;
 const n=Math.max(0,Math.min(1,(time-origin.seconds)/duration));
 if(n===0)return {x:origin.x,y:origin.y};
 if(n===1)return target;
 const f=n*n*(3-2*n);
 return {x:origin.x+(target.x-origin.x)*f,y:origin.y+(target.y-origin.y)*f};
}
