import { createHash,timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export function pilotAccess(req,env,browserProbe) {
  if (env.VERCEL_ENV!=="preview" || env.VERCEL_GIT_COMMIT_REF!=="leon/sattle-pilote") return 404;
  if(req.method!=="POST") return 405;
  const actual=req.headers.authorization;
  if (browserProbe && !env.SATTLE_PILOT_ACCESS_TOKEN &&
      Date.now()<Date.parse(browserProbe.until) &&
      /^lcb-sattle-pilote-[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL??"")) {
    if(typeof actual!=="string"||!/^Bearer [a-f0-9]{64}$/.test(actual)) return 401;
    const digest=createHash("sha256").update(actual.slice(7)).digest();
    return timingSafeEqual(digest,Buffer.from(browserProbe.digest,"hex"))?200:401;
  }
  const token=env.SATTLE_PILOT_ACCESS_TOKEN;
  if (typeof token!=="string"||!/^[-A-Za-z0-9_]{32,160}$/.test(token)) return 503;
  const expected=Buffer.from("Bearer "+token);
  if(typeof actual!=="string"||Buffer.byteLength(actual)!==expected.length||
      !timingSafeEqual(Buffer.from(actual),expected)) return 401;
  return 200;
}

const hostname=/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/;
export function relayAllowed(raw,list) {
  try {
    const url=new URL(raw);
    return url.protocol==="wss:"&&!url.port&&!url.username&&!url.password&&
      hostname.test(url.hostname)&&!isIP(url.hostname)&&!url.hostname.endsWith(".local")&&
      list.includes(url.hostname);
  } catch {return false;}
}

export function lightningMetadataAllowed(raw,init={}) {
  try {
    const url=new URL(raw);
    return url.origin==="https://breez.tips"&&!url.username&&!url.password&&!url.search&&!url.hash&&
      /^\/\.well-known\/lnurlp\/[a-zA-Z0-9._%-]+$/.test(url.pathname)&&
      ![".",".."].includes(url.pathname.split("/").at(-1))&&(!init.method||init.method==="GET");
  } catch {return false;}
}
