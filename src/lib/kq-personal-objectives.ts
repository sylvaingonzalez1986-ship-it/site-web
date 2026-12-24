import { KQ_MISSION_DEFINITIONS, type KqMission, type KqMissionCode, type KqMissionTrack } from "./kanab-quest-missions";
import { getKqMissionOverview } from "./kanab-quest-mission-overview";
import { KQ_NOTEBOOK_PRACTICE_PROOF } from "./kq-notebook-practice";

const simulationTracks = new Set<KqMissionTrack>(["culture", "quality", "preparation", "online", "shops", "trim", "staff", "social", "finance", "prospecting"]);
type SimulationObjective = { kind: "ready" | "active"; mission: KqMission; reason: "reward" | "pinned" | "started" | "discover" } | { kind: "complete" | "unavailable" };
const definitions = new Map<string, (typeof KQ_MISSION_DEFINITIONS)[number]>(KQ_MISSION_DEFINITIONS.map(d => [d.code, d]));

const simulationFamilies: Record<string, {label: string; guidance: string}> = {
  culture: {label:"Culture",guidance:"Termine l’étape en cours et enregistre son bilan."},
  quality: {label:"Qualité",guidance:"Consulte le résultat enregistré de ton lot."},
  preparation: {label:"Préparation",guidance:"Suis ton lot jusqu’à la fin de son opération."},
  online: {label:"Vente en ligne",guidance:"Une commande encaissée compte, pas une annonce."},
  shops: {label:"Partenaires",guidance:"Retrouve tes livraisons et tes partenaires actifs."},
  trim: {label:"Manucure",guidance:"Termine un lot de matière, sans compter deux fois le même lot."},
  staff: {label:"Personnel",guidance:"Vérifie la fin de la tâche confiée à ton équipe."},
  social: {label:"Réseaux fictifs",guidance:"Lis les conséquences d’un choix déjà validé."},
  finance: {label:"Finances",guidance:"Vérifie tes factures avant de les régler."},
  prospecting: {label:"Prospection",guidance:"Termine une tournée ; un rendez-vous ne vaut pas un partenariat."},
};
/** Parse the existing authoritative mission snapshot exactly once. */
function readSimulation(raw: unknown): ReturnType<typeof getKqMissionOverview> | null {
  if (!raw || typeof raw !== "object") return null;
  const entry = raw as { missions?: unknown; collectionActive?: unknown };
  if (!Array.isArray(entry.missions) || typeof entry.collectionActive !== "boolean") return null;
  const seen = new Set<string>();
  const missions: KqMission[] = [];
  for (const value of entry.missions) {
    if (!value || typeof value !== "object") return null;
    const m = value as KqMission;
    const d = definitions.get(m.code);
    // An unknown future mission is not interpreted by an older client.
    if (!d || seen.has(m.code) || d.track !== m.track || d.step !== m.step || !Number.isFinite(m.progress) ||
      m.progress < 0 || !Number.isFinite(m.target) || m.target <= 0 ||
      typeof m.claimed !== "boolean" || typeof m.unlocked !== "boolean" || typeof m.claimable !== "boolean" || (m.claimable && m.progress < m.target) ||
      (m.rewardAvailable !== undefined && typeof m.rewardAvailable !== "boolean")) return null;
    seen.add(m.code); missions.push(m);
  }
  // Missing first or preceding steps must not be interpreted as unlocked later ones.
  const relevant = missions.filter(m => simulationTracks.has(m.track));
  const completeCatalogue = KQ_MISSION_DEFINITIONS.filter(d => simulationTracks.has(d.track)).every(d => seen.has(d.code));
  if (!completeCatalogue) return null;
  return getKqMissionOverview({ missions: relevant, collectionActive: entry.collectionActive });
}

export function getKqSimulationFamilies(raw: unknown) {
  const overview = readSimulation(raw);
  if (!overview) return null;
  return overview.tracks.map(track=>({...track,...simulationFamilies[track.track],
    claimed:track.missions.filter(m=>m.claimed).length, total:track.missions.length}));
}

/** Read-only navigation aid. Neither a client counter nor an inferred reward can claim a mission. */
export function getKqPersonalSimulationObjective(raw: unknown, pinned: KqMissionCode | null): SimulationObjective {
  const overview=readSimulation(raw);
  if (!overview) return {kind:"unavailable"};
  const candidates=overview.tracks;
  const ready = candidates.filter(t => t.state === "ready" && t.current);
  const earned = ready.find(t => t.current?.code === pinned) ?? ready[0];
  if (earned?.current) return { kind: "ready", mission: earned.current, reason: "reward" };
  const active = candidates.filter(t => t.state === "active" && t.current);
  const preferred = active.find(t => t.current?.code === pinned)?.current;
  if (preferred) return { kind: "active", mission: preferred, reason: "pinned" };
  // Only rank within already-started missions; percentage is a display metric,
  // not a promise of time, cost, or effort remaining.
  const started = active.filter(t => t.current!.progress > 0).sort((a,b) =>
    Math.min(1,b.current!.progress / b.current!.target) - Math.min(1,a.current!.progress / a.current!.target))[0]?.current;
  if (started) return { kind: "active", mission: started, reason: "started" };
  const next = active[0]?.current;
  if (next) return { kind: "active", mission: next, reason: "discover" };
  return { kind: candidates.length && candidates.every(t => t.state === "complete") ? "complete" : "unavailable" };
}

/** The pulse API intentionally exposes no unpublished result or opponent data. */
export function parseKqPersonalArenaObjective(raw: unknown): "complete" | "open" | "unavailable" {
  if (!raw || typeof raw !== "object") return "unavailable";
  const data = raw as { day?: unknown; now?: unknown; total?: unknown };
  if (typeof data.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.day) || typeof data.now !== "number" || !Number.isFinite(data.now)) return "unavailable";
  if (data.total === null) return "open";
  return typeof data.total === "number" && Number.isSafeInteger(data.total) && data.total >= 0 ? "complete" : "unavailable";
}

export function parseKqPersonalNotebookObjective(proof: string | null | undefined): "complete" | "practice" | "unavailable" {
  if (proof === undefined) return "unavailable";
  return proof === KQ_NOTEBOOK_PRACTICE_PROOF ? "complete" : "practice";
}

/** Separate from today's pulse; no speculative completions or local wins. */
export type KqArenaGoals = {days:number; buddies:number; wins:number; powers:number; podium:boolean|null};
export function parseKqArenaGoals(raw: unknown): KqArenaGoals | null {
  if (!raw || typeof raw!=="object") return null;
  const r=raw as Record<string,unknown>;
  const count=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
  if (!count(r.days)||!count(r.buddies)||!count(r.wins)||!count(r.powers)||
    r.buddies>Math.min(r.days,52)||r.wins>r.days||r.powers>r.wins||
    (r.podium!==null&&typeof r.podium!=="boolean")) return null;
  return {days:r.days,buddies:r.buddies,wins:r.wins,powers:r.powers,podium:r.podium};
}
export function getKqArenaGoalRows(raw: unknown) {
  const r=parseKqArenaGoals(raw);
  if (!r) return null;
  return [
    {id:"win",title:"Première victoire",current:Math.min(r.wins,1),target:1,emblem:"Première victoire"},
    {id:"buddies",title:"L’équipe des cinq",current:Math.min(r.buddies,5),target:5,emblem:"Diversité"},
    {id:"powers",title:"Trois pouvoirs, trois victoires",current:Math.min(r.powers,3),target:3,emblem:"Tacticien"},
    {id:"days",title:"Le rendez-vous du champion",current:Math.min(r.days,10),target:10,emblem:"Assidu"},
    {id:"podium",title:"Le podium",current:r.podium===null?null:Number(r.podium),target:1,emblem:"Podium"},
  ];
}
