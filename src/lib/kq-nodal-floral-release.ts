const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Two explicit server-side keys must be set. No wildcard, date fallback, or
// public client flag. The marker is written only at creation of new zoned runs.
export function kqNodalFloralPilotEnabled(owner:string,allowlist?:string,release?:string){
 if(release!=="1"||!UUID.test(owner)||!allowlist)return false;
 return allowlist.split(",").map(x=>x.trim()).filter(x=>UUID.test(x)).some(x=>x.toLowerCase()===owner.toLowerCase());
}
