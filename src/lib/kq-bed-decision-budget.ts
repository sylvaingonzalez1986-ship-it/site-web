import type {KqMediumCommand} from "./kq-medium-recipes";
/** Read-only projection of an existing game quote. It never authorizes or
 * computes a server debit. Keep missing and insufficient balances distinct. */
export type KqDecisionBalance={before:number;used:number;after:number|null;insufficient:boolean};
const valid=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function getKqDecisionBalance(before:number|undefined|null,used:number|undefined|null):KqDecisionBalance|null{
 if(!valid(before)||!valid(used))return null;
 return {before,used,after:before>=used?before-used:null,insufficient:before<used};
}
export function getKqBedDecisionQuote(cmd:KqMediumCommand){
 // Only the operations whose current contract quotes BOTH these resources.
 switch(cmd.action){
  case "bed-mulch":case "bed-mulch-store":case "bed-mulch-mix":case "bed-mulch-topup":case "bed-topdress":case "bed-mulch-remove":
   return {cents:cmd.expectedCents,minutes:cmd.expectedMinutes};
  default:return null;
 }
}
/** Exact whole-unit and fractional reserve accounting of the current quote.
 * Null means unknown/insufficient, not zero. Values are game coverage units. */
export function getKqDecisionStockAfter(before:number|null|undefined,used:number,added:number){
 if(!valid(before)||!valid(used)||!valid(added)||before<used)return null;
 return Math.round((before-used+added)*100)/100;
}
