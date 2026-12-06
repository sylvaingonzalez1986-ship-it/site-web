import { createSattleAdapter } from "../sattle-adapter.mjs";
import { pilotAccess,relayAllowed,lightningMetadataAllowed } from "../preview-guard.mjs";
import { WebSocket } from "ws";
import { probeDigest,probeUntil } from "../browser-probe-config.mjs";

// Sattle's documented defaults. Any other configured host fails closed.
const defaultRelayHosts="relay.nostr.net,nostr.oxtr.dev,relay.coinos.io,nostr.nostrfeed.com,no.str.cr";

/** Separate application only. Read-only merchant check; no invoice endpoints. */
export default async function merchantProbe(req,res) {
  const reply=(status,body)=>res.status(status)
    .setHeader("Cache-Control","private, no-store").json(body);
  const access=pilotAccess(req,process.env,{digest:probeDigest,until:probeUntil});
  if (access!==200) return reply(access,{ok:false});
  const key=process.env.SATTLEME_INTEGRATION_KEY;
  const allowed=(process.env.SATTLE_PILOT_RELAY_HOSTS??defaultRelayHosts).split(",").map(s=>s.trim()).filter(Boolean);
  if (!key || !allowed.length) return reply(503,{ok:false,code:"configuration_incomplete"});
  class RelaySocket extends WebSocket {
    constructor(url) {
      if (!relayAllowed(url,allowed)) throw new Error("relay_not_allowed");
      super(url,{followRedirects:false,maxPayload:1024*1024,handshakeTimeout:3500});
    }
  }
  try {
    // Only signed relay state and Lightning address metadata. Never an invoice callback.
    const networkFetch=async (url,init)=>{
      if(!lightningMetadataAllowed(url,init)) throw new Error("outbound_http_blocked");
      return fetch(url,{...init,redirect:"error",cache:"no-store"});
    };
    const merchant = await createSattleAdapter({key,RelaySocket,networkFetch}).merchant();
    if (merchant.onchainAddresses !== 0) return reply(409,{ok:false,code:'onchain_configured'});
    return reply(200,{ok:true,code:"merchant_connected"});
  } catch {
    // No merchant metadata, key, addresses, balances or upstream details go to the client or logs.
    return reply(502,{ok:false,code:"merchant_unreachable"});
  }
}
