import type {KqBedNitrogen} from "./kq-medium-recipes";

export function getKqBedNitrogenReading(value:KqBedNitrogen|null|undefined) {
 if(!value||![value.released,value.available,value.absorbed,value.threshold].every(
   n=>Number.isSafeInteger(n)&&n>=0)||value.threshold<1||
   value.available+value.absorbed!==value.released)return null;
 return {...value,remaining:Math.max(0,value.threshold-value.available)};
}
