import Image from "next/image";
import type { CSSProperties } from "react";
import { Clock3, Droplets, FlaskConical, Sprout, TriangleAlert } from "lucide-react";
import { KQ_STAGES } from "@/lib/kanab-quest-game";
import { isKqWarehouseZoneOperational, type KqWarehouseState, type KqWarehouseZone } from "@/lib/kanab-quest-warehouse";
import type { KqWarehouseCareMission, KqWarehouseCareNeed, KqWarehouseCareSnapshot, KqWarehouseIrrigationNetwork } from "@/lib/kanab-quest-warehouse-care";
import { getKqWarehouseProductArtwork } from "@/lib/kanab-quest-warehouse-product-artwork";
import styles from "./KqIrrigationInstallation.module.css";

export type IrrigationSelection = { kind: "station" | "zone" | "link"; id: string };

type Tank = KqWarehouseIrrigationNetwork["stations"][number];
type Link = KqWarehouseIrrigationNetwork["zones"][number];
type Run = { zoneId: string | null; stageIndex: number; buddieCode?: string | null };
type Props = {
  plan: KqWarehouseState;
  state: KqWarehouseCareSnapshot | null;
  selection: IrrigationSelection | null;
  onSelect: (selection: IrrigationSelection) => void;
  preview?: { stationId: string; zoneId: string } | null;
  runs?: readonly Run[];
};

const waterLabels = { care: "À arroser", watch: "À surveiller", good: "Adaptée", excess: "Excès" } as const;
const nutritionLabels = { recent: "Apport récent", due: "Apport disponible", unavailable: "Apport indisponible" } as const;
const tankLabels = { empty: "Vide", ready: "Prête", cleaning: "À rincer", unpowered: "Hors tension", broken: "En panne" } as const;
const percent = (value: number) => Math.min(100, Math.max(0, value));
const litres = (value: number) => `${value.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} L`;

const artDirectory = "/placard/irrigation-v1";
const genericSupport = "/placard/equipment-sylvain-v1/scene-pots.webp";
const stationOutlet = "M83 95H96V101H6.3V104";

function cropImage(stage?: number) {
  if (stage === undefined || stage < 0 || stage >= KQ_STAGES.length - 1) return null;
  if (stage <= 1) return "semis";
  return stage === 2 ? "croissance" : "floraison";
}

// Positions of the planting points in each original catalogue illustration, expressed in percentages.
const supportPoints = {
  "SIM-SUBSTRATE-01": [[30, 30], [71, 30], [30, 67], [71, 67]],
  "SIM-SUBSTRATE-02": [[41, 22], [63, 26], [32, 32], [65, 36]],
  "SIM-SUBSTRATE-03": [[50, 26]],
} as const;

function StationArt({ tank, installed }: { tank?: Tank; installed: boolean }) {
  const remaining = tank && tank.capacityLitres > 0 ? percent(100 * tank.remainingLitres / tank.capacityLitres) : 0;
  return <span className={styles.stationArt} data-installed={installed || undefined} aria-hidden="true">
    <Image src={`${artDirectory}/centrale.webp`} alt="" fill sizes="(max-width: 640px) 140px, 210px" unoptimized />
    {remaining > 0 && <span className={styles.glass}>
      <span className={styles.liquid} data-recipe={tank?.recipe} style={{ height: `${remaining}%` }} />
    </span>}
    {installed && <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.outletArt} focusable="false">
      <path d={stationOutlet} className={styles.mobileOutlet} vectorEffect="non-scaling-stroke" />
      <path d={stationOutlet} className={styles.mobileOutletEdge} vectorEffect="non-scaling-stroke" />
    </svg>}
  </span>;
}

function CropArt({ zone, stage, running = false, hasLines = false, compact = false }: {
  zone: KqWarehouseZone; stage?: number; running?: boolean; hasLines?: boolean; compact?: boolean;
}) {
  const supportCode = zone.optionCodes?.find(code => Object.hasOwn(supportPoints, code)) as keyof typeof supportPoints | undefined;
  const points = supportPoints[supportCode ?? "SIM-SUBSTRATE-01"];
  const supportImage = (supportCode && getKqWarehouseProductArtwork(supportCode)?.src) || genericSupport;
  const growth = cropImage(stage);
  const plantSize = growth === "semis" ? 20 : growth === "croissance" ? 43 : 48;
  const emitters = points.slice(-2).map(([x, y]) => ({ x: 6 + x * .88, y: 12 + y * .88 }));
  const pipe = `M-9 50H7L${emitters.map(({ x, y }) => `${x} ${y}`).join(" ")}`;
  return <span className={styles.cropArt} data-compact={compact || undefined} data-support={supportCode} aria-hidden="true">
    <span className={styles.bedArt}>
      <Image src={supportImage} alt="" fill sizes={compact ? "28px" : "(max-width: 640px) 130px, 190px"} unoptimized />
      {growth && points.map(([x, y]) => <span className={styles.plant} key={`${x}-${y}`}
        style={{ left: `${x}%`, top: `${y}%`, width: `${plantSize}%` }}>
        <Image src={`${artDirectory}/${growth}.webp`} alt="" fill sizes={compact ? "12px" : "(max-width: 640px) 52px, 90px"} unoptimized />
      </span>)}
    </span>
    {hasLines && <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.cropPipe} focusable="false">
      <path d={pipe} vectorEffect="non-scaling-stroke" />
      {emitters.map(({ x, y }) => <g key={x} transform={`translate(${x} ${y})`}>
        <ellipse rx="1.7" ry="2.1" />
        {running && <path className={styles.drop} d="M0 3c-.4 1.2-1.6 2.8-1.6 4a1.6 2 0 1 0 3.2 0C1.6 5.8.4 4.2 0 3Z" />}
      </g>)}
    </svg>}
  </span>;
}

function WaterGauge({ need }: { need: KqWarehouseCareNeed }) {
  // The snapshot includes the eight-point boundary in "watch" and marks 90 % as excess.
  const bandStart = Math.min(90, percent(need.targetPercent - 7));
  return <span className={styles.water} data-water-status={need.status}>
    <span className={styles.readout}><Droplets size={14} aria-hidden="true" /> <b>{need.waterPercent} %</b> {waterLabels[need.status]}</span>
    <span className={styles.waterTrack} aria-hidden="true" style={{ "--water-start": `${bandStart}%`, "--water-level": `${percent(need.waterPercent)}%` } as CSSProperties}>
      <i />
    </span>
  </span>;
}

function MissionProgress({ mission, serverNow }: { mission: KqWarehouseCareMission; serverNow: string }) {
  const start = Date.parse(mission.startsAt ?? "");
  const end = Date.parse(mission.endsAt ?? "");
  const now = Date.parse(serverNow);
  const progress = end > start && Number.isFinite(now) ? percent(100 * (now - start) / (end - start)) : null;
  return <span className={styles.mission} data-irrigation-mission={mission.status}>
    <span><Clock3 size={13} aria-hidden="true" /> {mission.kind === "water" ? "Arrosage" : "Apport"} {mission.status === "working" ? "en cours" : mission.status === "travel" ? "en route" : "en attente"}</span>
    {progress !== null && mission.status !== "queued" && <progress aria-label="Avancement de l’intervention" value={progress} max={100} />}
  </span>;
}

function linkState(link: Link | undefined, full: boolean, running: boolean, queued: boolean) {
  if (!link) return "Manuel";
  if (running) return "En cours";
  if (full) return queued || (link.programEnabled && link.reason) ? "En attente" : "Raccordée";
  if (link.status === "incomplete") return "Lignes incomplètes";
  if (link.status === "invalid") return "À revoir";
  return "Non raccordée";
}

export function KqIrrigationInstallation({ plan, state, selection, onSelect, preview, runs }: Props) {
  const network = state?.network;
  const installed = (plan.stationPlacements ?? []).filter(station => station.code === "SIM-WATER-03");
  const stationIds = installed.length ? installed.map(station => station.id) : [""];
  const zoneGroups = new Map(stationIds.map(id => [id, [] as KqWarehouseZone[]]));
  const links = new Map(network?.zones.map(link => [link.zoneId, link]));
  const needs = new Map(state?.needs.map(need => [need.zoneId, need]));
  const tanks = new Map(network?.stations.map(tank => [tank.stationId, tank]));
  const activeMissions = state?.missions.filter(mission => mission.status === "working" || mission.status === "travel" || mission.status === "queued") ?? [];

  function connected(zone: KqWarehouseZone, stationId: string) {
    const link = links.get(zone.id);
    const destination = link?.route?.at(-1);
    const tank = tanks.get(stationId);
    const placement = installed.find(item => item.id === stationId);
    return !!placement && link?.status === "connected" && link.stationId === stationId
      && (!tank || (tank.x === placement.x && tank.y === placement.y))
      && destination?.x === zone.x + zone.width / 2 && destination.y === zone.y + zone.height / 2;
  }

  function cycleFor(zoneId: string, stationId: string, status: "running" | "queued") {
    return network?.cycles.some(cycle => cycle.zoneId === zoneId && cycle.stationId === stationId && cycle.status === status && !cycle.reason) ?? false;
  }

  function distributing(zone: KqWarehouseZone, stationId: string) {
    const tank = tanks.get(stationId);
    return needs.has(zone.id) && connected(zone, stationId) && tank?.status === "ready" && tank.remainingLitres > 0
      && cycleFor(zone.id, stationId, "running");
  }

  for (const zone of plan.zones) {
    const link = links.get(zone.id);
    const stationId = link?.lineUnits && link.stationId && zoneGroups.has(link.stationId) ? link.stationId : stationIds[0];
    const group = link?.status !== "connected" && preview?.zoneId === zone.id && zoneGroups.has(preview.stationId) ? preview.stationId : stationId;
    zoneGroups.get(group)?.push(zone);
  }

  const selectedZoneId = selection?.kind === "zone" || selection?.kind === "link" ? selection.id : null;
  const focusedStation = selection?.kind === "station" && zoneGroups.has(selection.id) ? selection.id
    : stationIds.find(id => zoneGroups.get(id)?.some(zone => zone.id === selectedZoneId)) ?? stationIds[0];
  const focusedZones = zoneGroups.get(focusedStation) ?? [];
  const focusedZone = focusedZones.find(zone => zone.id === selectedZoneId)
    ?? focusedZones.find(zone => preview?.zoneId === zone.id && preview.stationId === focusedStation)
    ?? focusedZones.find(zone => distributing(zone, focusedStation))
    ?? focusedZones.find(zone => cycleFor(zone.id, focusedStation, "queued"))
    ?? focusedZones.find(zone => connected(zone, focusedStation)) ?? focusedZones[0];

  return <div className={styles.installation} data-irrigation-installation aria-label="Installation d’irrigation" role="group">
    {stationIds.map((stationId, stationIndex) => {
      const zoneGroup = zoneGroups.get(stationId) ?? [];
      const tank = tanks.get(stationId);
      const stationName = installed.length > 1 ? `Centrale ${stationIndex + 1}` : "Centrale";
      const tankLabel = stationId ? (tank ? tankLabels[tank.status] : "État indisponible") : "À installer";
      const suggested = !!preview && preview.stationId === stationId && zoneGroup.some(zone => zone.id === preview.zoneId);
      const mobileTrunk = focusedZone && connected(focusedZone, stationId) ? "installed"
        : suggested && preview?.zoneId === focusedZone?.id ? "preview" : undefined;
      const lastConnected = zoneGroup.findLastIndex(zone => connected(zone, stationId));
      const suggestedIndex = suggested ? zoneGroup.findIndex(zone => zone.id === preview?.zoneId) : -1;
      const lastBranch = Math.max(lastConnected, suggestedIndex);
      return <div className={styles.group} key={stationId} data-trunk={lastConnected >= 0 ? "installed" : suggested ? "preview" : undefined}
        data-mobile-focus={stationId === focusedStation || undefined} data-mobile-trunk={mobileTrunk}>
        <button type="button" className={`${styles.object} ${styles.station}`} data-irrigation-station={stationId}
          data-tank-status={tank?.status} data-irrigation-litres={tank?.remainingLitres} aria-pressed={selection?.kind === "station" && selection.id === stationId}
          onClick={() => onSelect({ kind: "station", id: stationId })}>
          <StationArt tank={tank} installed={!!stationId} />
          <span className={styles.stationReadout}>
            <strong>{stationName}</strong>
            <span className={styles.tankStatus}><i aria-hidden="true" />{tankLabel}</span>
            {tank && <span className={styles.volume}><b>{litres(tank.remainingLitres)}</b> <span>/ {litres(tank.capacityLitres)}</span></span>}
            {tank && tank.remainingLitres > 0 && <span>{tank.recipe === "nutrition" ? "Apport préparé" : "Eau"}</span>}
          </span>
        </button>
        {zoneGroup.length > 0 && <div className={styles.rows}>
          {zoneGroup.map((zone, index) => {
            const link = links.get(zone.id);
            const need = needs.get(zone.id);
            const run = runs?.find(item => item.zoneId === zone.id);
            const full = connected(zone, stationId);
            const proposed = !full && suggested && preview?.zoneId === zone.id;
            const laid = !!link?.lineUnits;
            const running = distributing(zone, stationId);
            const queued = cycleFor(zone.id, stationId, "queued");
            const mission = activeMissions.find(item => item.zoneId === zone.id && (!need || item.runId === need.runId));
            const zoneState = need ? null : !state ? "État à vérifier" : run ? "Hors phase de soins" : isKqWarehouseZoneOperational(zone) ? "Au repos" : "En préparation";
            const nutrition = need?.nutritionStatus ? nutritionLabels[need.nutritionStatus] : "Suivi indisponible";
            const lineLabel = linkState(link, full, running, queued);
            const accessibleLine = proposed ? `À raccorder${laid ? ` · ${lineLabel}` : ""}`
              : full && lineLabel !== "Raccordée" ? `Raccordée · ${lineLabel}` : lineLabel;
            return <div className={styles.row} key={zone.id} data-branch={index <= lastBranch || undefined} data-branch-end={index === lastBranch || index === lastConnected || undefined}
              data-preview-branch={index > lastConnected && index <= suggestedIndex || undefined} data-preview-tail={index === lastConnected && suggestedIndex > lastConnected || undefined}
              data-mobile-focus={zone.id === focusedZone?.id || undefined}>
              {(laid || proposed) && <button type="button" className={styles.link} data-irrigation-link={zone.id}
                data-irrigation-line-status={full ? "connected" : laid ? link?.status : "preview"} data-irrigation-flow-zone={running ? zone.id : undefined}
                aria-label={`Liaison ${zone.name} · ${accessibleLine}`}
                aria-pressed={selection?.kind === "link" && selection.id === zone.id} onClick={() => onSelect({ kind: "link", id: zone.id })}>
                <span className={styles.pipeDrawing} aria-hidden="true">
                  {(full || proposed) && <span className={full ? styles.connectedPipe : styles.previewPipe} data-irrigation-preview-route={proposed ? zone.id : undefined} />}
                  {laid && !full && <span className={styles.freePipe}><i /></span>}
                </span>
                <span className={styles.lineLabel}>{proposed ? "À raccorder" : lineLabel}</span>
              </button>}
              <button type="button" className={`${styles.object} ${styles.zone}`} data-irrigation-zone={zone.id}
                data-zone-state={need ? "care" : run ? "occupied" : state ? "rest" : "unknown"} aria-pressed={selection?.kind === "zone" && selection.id === zone.id}
                onClick={() => onSelect({ kind: "zone", id: zone.id })}>
                <CropArt zone={zone} stage={need?.stageIndex ?? run?.stageIndex} running={running} hasLines={laid} />
                <span className={styles.zoneReadout}>
                  <strong>{zone.name}</strong>
                  {!laid && <span className={styles.manual}>{state ? "Manuel" : "Réseau à vérifier"}</span>}
                  {need ? <>
                    <WaterGauge need={need} />
                    <span className={styles.nutrition}><FlaskConical size={14} aria-hidden="true" /> {nutrition}</span>
                  </> : <span className={styles.zoneStatus}><Sprout size={14} aria-hidden="true" /> {zoneState}</span>}
                  {mission && state && <MissionProgress mission={mission} serverNow={state.serverNow} />}
                  {!proposed && link?.status === "invalid" && <span className={styles.zoneStatus}><TriangleAlert size={14} aria-hidden="true" /> Tracé à revoir</span>}
                </span>
              </button>
            </div>;
          })}
        </div>}
        {plan.zones.length === 0 && stationIndex === 0 && <div className={styles.noZones}>
          <Image src={genericSupport} alt="" width={92} height={92} unoptimized /><strong>Aucune zone de culture</strong>
        </div>}
      </div>;
    })}
    {(plan.zones.length > 1 || installed.length > 1) && <nav className={styles.mobileObjects} aria-label="Parcourir l’installation">
      {installed.length > 1 && <div>
        {installed.map((station, index) => <button key={station.id} className={styles.object} type="button" data-irrigation-mobile-station={station.id}
          aria-pressed={station.id === focusedStation} onClick={() => onSelect({ kind: "station", id: station.id })}>
          <Droplets size={14} aria-hidden="true" /> Centrale {index + 1}
        </button>)}
      </div>}
      {plan.zones.length > 0 && <div>
        {plan.zones.map(zone => {
          const stage = needs.get(zone.id)?.stageIndex ?? runs?.find(run => run.zoneId === zone.id)?.stageIndex;
          return <button key={zone.id} className={styles.object} type="button" data-irrigation-mobile-zone={zone.id}
            aria-pressed={zone.id === focusedZone?.id} onClick={() => onSelect({ kind: "zone", id: zone.id })}>
            <CropArt zone={zone} stage={stage} compact /> {zone.name}
          </button>;
        })}
      </div>}
    </nav>}
  </div>;
}
