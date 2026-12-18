import "/src/components/placard/kq-estran.css";
import "/src/components/placard/kq-typography.css";
import { startKqGame } from "/src/lib/kanab-quest-game";

const snapshot = window.__snapshot;
const zone = { ...snapshot.state.zones[0], name: "Culture 1", height: 1 };
snapshot.state.zones = [zone];
snapshot.activeRuns = snapshot.activeRuns.slice(0, 1);
const loss = { yieldLoss: 32, qualityLoss: 0, cbdLoss: 0, terpeneLoss: 0 };
const signs = [
  "Des plages claires se dessinent sur les feuilles du bas.",
  "Les nervures restent vertes sur le feuillage ancien.",
  "Le réseau de nervures contraste de plus en plus avec les zones claires.",
];
const observation = {
  id: "local-a", sector: {zoneId: zone.id, x: 1, y: 0}, appearedDay: 1,
  stage: "lasting", trend: "stable", permanent: loss, recoverableStress: 7,
  observedDay: 8, symptoms: signs,
};
const game = {
  ...startKqGame(1, {careInvestigations: true, varietyCode: "HH2026-002"}),
  incidentVersion: 1,
  warehouse: {version: 2, zoneId: zone.id, activeAreaM2: 2, preparationVersion: 2, zones: [zone], sourceState: snapshot.state},
  incidentView: {
    observations: [observation], day: 107, pendingSectors: [],
    catchup: {days: 28, newObservations: 0},
    impact: {...loss, recoverableStress: 7},
    recent: [{day: 79, status: "unmatched", sector: observation.sector}],
  },
};
const view = game.incidentView;
const scenario = query.get("scenario");
if (scenario === "multi") {
  observation.observedDay = undefined;
  observation.symptoms = signs.slice(0, 1);
  view.observations.push({...observation, id: "local-b", sector: {...observation.sector, x: 0}, symptoms: ["Un signe inédit apparaît."]});
}
if (scenario === "pending") {
  Object.assign(observation, {awaitingEffect: true, effectDueDay: 110});
  view.pendingSectors.push(observation.sector);
  view.recent.unshift({day: 107, dueDay: 110, status: "pending", sector: observation.sector});
}
if (scenario === "controlled") Object.assign(observation, {trend: "controlled", stage: "controlled"});
if (scenario === "readonly") game.phase = "complete";

window.actions = [];
const otherRequests = window.fetch;
window.fetch = async (url, init = {}) => {
  const path = new URL(url, location.href).pathname;
  if (path.endsWith("/runs")) {
    const activeRun = {...snapshot.activeRuns[0], state: game};
    return Response.json({activeRun, activeRuns: [activeRun]});
  }
  if (path.endsWith("/incidents") && init.method === "POST") {
    const body = JSON.parse(init.body);
    window.actions.push(body);
    const entry = view.observations.find(item => item.id === body.id);
    if (!entry) throw Error("Foyer inconnu");
    if (body.action === "inspect") {
      await new Promise(resolve => { window.releaseInspection = resolve; });
      if (body.id === "local-b") view.observations = [observation];
      else Object.assign(entry, {observedDay: view.day, symptoms: signs.slice(0, 2)});
    } else if (body.action === "isolate") entry.isolationUntil = view.day + 4;
    else throw Error("Action inconnue");
    return Response.json({state: game});
  }
  if (init.method && init.method !== "GET") throw Error("Écriture inattendue");
  if (path.endsWith("/care")) return Response.json({
    cashCents: 50000, catalog: [], inventory: [{productCode:"CARE-TERRALBA-FRASS-N",quantity:10}],
  });
  if (path.endsWith("/care-orders")) return Response.json({
    serverNow: new Date().toISOString(), needs: [], missions: [], programs: [],
    network: {stations: [], zones: [], cycles: [], history: [], nutritionStock: {}, nutritionReserved: {}},
  });
  return otherRequests(url, init);
};
