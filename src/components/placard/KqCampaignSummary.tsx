"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronDown, Package, Wind } from "lucide-react";
import { useEffect, useState } from "react";
import { getBuddieArtwork } from "@/lib/buddie-artwork";
import { getKqCampaignMemberState, getKqCampaignTotals, type KqCampaignParticipant, type KqCampaignMember } from "@/lib/kanab-quest-campaign";
import { KQ_BUDDIES, getKqRunProjection, isKqCultureDead, type KqGameState } from "@/lib/kanab-quest-game";
import { getKqCannabinoidReport, getKqTerpeneReport } from "@/lib/kanab-quest-care";
import { KqCannabinoidReport } from "./KqCannabinoidReport";
import { KqHarvestTierProgress } from "./KqHarvestTierProgress";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { readKqResponse, type KqOfficialFlower } from "@/lib/kanab-quest-api";
import { getKqCampaignLotFollowUp, type KqCampaignLotSnapshot } from "@/lib/kq-campaign-lot-follow-up";
import { getKqHarvestMoment } from "@/lib/kanab-quest-harvest-moment";
import { KqHarvestCompositionSummary } from "./KqHarvestCompositionSummary";
import styles from "./KqCampaignSummary.module.css";

const archetypes = { yield: "Rendement", balanced: "Équilibre", expression: "Expression" };
const percent = (value: number) => `${value.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
const number = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

function CompletedCampaignSummary({ state, flowers, request }: {
  state: KqGameState; flowers: KqOfficialFlower[]; request?: typeof fetch;
}) {
  const members = state.campaign?.members ?? [];
  const harvest = getKqHarvestMoment(state, flowers);
  const dead = harvest?.outcome === "dead";
  const campaignId = state.campaign?.id;
  const canReadLots = !dead && flowers.some(flower => flower.status === "available" && members.some(member => member.runId === flower.runId));
  const [delivery, setDelivery] = useState<{ campaignId: string; snapshot?: KqCampaignLotSnapshot }>();
  useEffect(() => {
    if (!request || !campaignId || !canReadLots) return;
    const controller = new AbortController();
    async function read() {
      try {
        const response = await request!("/api/arena/placard/storage", { cache: "no-store", signal: controller.signal });
        const snapshot = await readKqResponse<KqCampaignLotSnapshot>(response);
        if (!Array.isArray(snapshot.lots) || !Number.isFinite(Date.parse(snapshot.serverNow))) throw new Error("Stockage indisponible");
        if (!controller.signal.aborted) setDelivery({ campaignId: campaignId!, snapshot });
      } catch {
        if (!controller.signal.aborted) setDelivery({ campaignId: campaignId! });
      }
    }
    void read();
    return () => controller.abort();
  }, [request, campaignId, canReadLots]);
  const snapshot = delivery?.campaignId === campaignId ? delivery?.snapshot : undefined;
  const loadingLots = !!request && canReadLots && delivery?.campaignId !== campaignId;
  return <section className={`${styles.summary} ${styles.complete}`} data-campaign-summary data-campaign-phase="complete" aria-label="Récoltes de la campagne">
    <header>
      <div><h2>Tes récoltes</h2><p>{members.length} Buddie{members.length > 1 ? "s" : ""} · {number(getKqCampaignTotals(members).areaM2)} m²</p></div>
      <strong data-campaign-harvest-total>{harvest?.totalGrams == null ? <>—<small>Quantité indisponible</small></> : <>{number(harvest.totalGrams)} g<small>récoltés</small></>}</strong>
    </header>
    <div className={styles.rows}>{members.map(member => {
      const result = harvest?.rows.find(row => row.runId === member.runId);
      const firstAdjustment = result?.adjustments[0];
      const buddie = KQ_BUDDIES.find(item => item.code === member.buddieCode);
      const artwork = getBuddieArtwork(member.buddieCode);
      const zoneIdentity = getKqZoneIdentity(member.warehouse.sourceState, member.zoneId);
      const flower = result?.flowerId ? flowers.find(item => item.id === result.flowerId) : undefined;
      const followUp = flower ? getKqCampaignLotFollowUp(flower, snapshot) : undefined;
      const checking = loadingLots && followUp?.kind === "unknown";
      const Icon = followUp?.kind === "drying" ? Wind : followUp?.kind === "storage" ? Package : undefined;
      let own: KqGameState | null = null;
      if (!dead) {
        try { own = getKqCampaignMemberState(state, member); } catch { /* Keep incomplete historical results readable. */ }
      }
      const projection = own ? getKqRunProjection(own) : null;
      const report = own ? getKqCannabinoidReport(own) : null;
      const cannabinoid = report ? Object.entries(report.totals).sort((a, b) => b[1] - a[1])[0] : undefined;
      const terpenes = own ? getKqTerpeneReport(own) : null;
      return <article key={member.zoneId} className={styles.member} data-campaign-member={member.zoneId} data-campaign-buddie={member.buddieCode}>
        <div className={styles.identity}>
          {artwork ? <Image src={artwork} width={72} height={72} alt="" /> : null}
          <span><strong>{result?.varietyName ?? buddie?.name ?? member.buddieCode}</strong><small className={styles.zoneIdentity}>
            <b className={styles.zoneNumber} style={{ backgroundColor: zoneIdentity?.color }} aria-label={zoneIdentity?.label ?? "Zone"} data-zone-number={zoneIdentity?.number}>{zoneIdentity?.number ?? "Zone"}</b>
            <span>{number(member.warehouse.activeAreaM2)} m²</span>
          </small></span>
        </div>
        <dl className={styles.harvestMetrics}>
          <div><dt>Récolté</dt><dd><span data-campaign-harvest-grams>{result?.grams == null ? "—" : `${number(result.grams)} g`}</span>{result?.grams == null ? <small>Quantité indisponible</small> : null}</dd></div>
          <div><dt>Qualité de culture</dt><dd><span data-campaign-harvest-quality>{result?.quality == null ? "—" : `${number(result.quality)} pts`}</span>{result?.quality == null && !dead ? <small>Qualité indisponible</small> : null}</dd></div>
        </dl>
        {!dead && result?.potentialGrams != null && <p className={styles.notes}>Potentiel matériel · {number(result.potentialGrams)} g</p>}
        {firstAdjustment && <p className={styles.notes}>{firstAdjustment.label} · {firstAdjustment.grams > 0 ? "+" : ""}{number(firstAdjustment.grams)} g</p>}
        {dead ? <p className={styles.harvestStatus}>Aucun lot récolté.</p> : null}
        {followUp && <div className={styles.followUp} data-campaign-lot-location={checking ? "checking" : followUp.kind}>
          {checking ? <span>Recherche du lot…</span> : <>
            {followUp.status && <span>{Icon && <Icon size={16} aria-hidden="true" />}{followUp.status}</span>}
            <Link className={styles.link} href={followUp.href} aria-label={`${followUp.action} : ${result?.varietyName ?? flower!.varietyName}`}>{followUp.action}</Link>
          </>}
        </div>}
        {!dead && !flower && (result?.grams ?? 0) > 0 && <p className={styles.harvestStatus}>Suivi du lot à confirmer.</p>}
        {!dead && <KqHarvestCompositionSummary grams={result?.grams}
          cannabinoids={flower?.cannabinoidReport ? { ...flower.cannabinoidReport, basis: "unspecified" } : null}
          terpenes={flower?.terpeneReport ? { report: flower.terpeneReport, basis: "unspecified" } : null} />}
        {!dead ? <details className={styles.harvestProfile} data-campaign-harvest-profile>
          <summary><span>Profil et détail du rendement</span><ChevronDown aria-hidden="true" /></summary>
          {own ? <>
            {result && result.adjustments.length > 1 && <ul className={styles.notes}>{result.adjustments.map(adjustment => <li key={adjustment.label}>{adjustment.label} · {adjustment.grams > 0 ? "+" : ""}{number(adjustment.grams)} g</li>)}</ul>}
            <p className={styles.notes}>{archetypes[member.cultivationProfile.archetype]} · {member.cultivationProfile.terpeneNotes.join(" · ")}</p>
            <dl className={styles.profileMetrics}>
              <div><dt>{cannabinoid?.[0].toUpperCase() ?? "Cannabinoïde dominant"} simulé</dt><dd>{cannabinoid ? percent(cannabinoid[1]) : "—"}</dd></div>
              <div><dt>Terpènes simulés</dt><dd>{terpenes ? percent(terpenes.totalPercent) : "—"}</dd></div>
            </dl>
            {projection ? <div className={styles.tier}><p><strong>{flower?.tier ?? projection.tier}</strong></p><p><KqHarvestTierProgress projection={projection} /></p></div> : null}
            {report ? <KqCannabinoidReport report={report} /> : null}
            <p className={styles.notes}>Les taux sont simulés pour le jeu.</p>
          </> : <p className={styles.notes}>Le profil de cette ancienne culture est indisponible.</p>}
        </details> : null}
      </article>;
    })}</div>
  </section>;
}

export function KqCampaignSummary({ participants = [], state, flowers = [], request }: {
  participants?: readonly KqCampaignParticipant[]; state?: KqGameState; flowers?: KqOfficialFlower[]; request?: typeof fetch;
}) {
  if (state?.phase === "complete" && state.campaign) return <CompletedCampaignSummary state={state} flowers={flowers} request={request} />;
  const members = state?.campaign?.members ?? participants;
  const complete = state?.phase === "complete";
  const dead = !!state && isKqCultureDead(state);
  const rows = members.map(member => {
    const own = state && "runId" in member && typeof member.runId === "string" ? getKqCampaignMemberState(state, member as KqCampaignMember) : null;
    const projection = own ? getKqRunProjection(own) : null;
    const report = own ? getKqCannabinoidReport(own) : null;
    const flower = "runId" in member ? flowers.find(item => item.runId === member.runId) : undefined;
    const cannabinoid = Object.entries(report?.totals ?? member.cultivationProfile.cannabinoidTargets).sort((a, b) => b[1] - a[1])[0];
    return { member, own, projection, report, flower, cannabinoid, terpenes: own ? getKqTerpeneReport(own) : undefined,
      grams: own && complete ? own.harvestGrams ?? 0 : projection?.harvestGrams ?? getKqCampaignTotals([member]).estimatedHarvestGrams };
  });
  const total = rows.reduce((sum, row) => sum + row.grams, 0);
  return <section className={styles.summary} data-campaign-summary data-campaign-phase={state?.phase ?? "preparation"} aria-label={complete ? "Récoltes de la campagne" : "Buddies de la campagne"}>
    <header><div><h2>{complete ? "Tes récoltes" : "Tes cultures réunies"}</h2><p>{members.length} Buddie{members.length > 1 ? "s" : ""} · {getKqCampaignTotals(members).areaM2} m²</p></div><strong>{total.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g<small>{complete ? "récoltés" : "estimés"}</small></strong></header>
    <div className={styles.rows}>{rows.map(({ member, own, projection, report, flower, cannabinoid, grams, terpenes }) => {
      const buddie = KQ_BUDDIES.find(item => item.code === member.buddieCode);
      const profile = member.cultivationProfile;
      const zoneIdentity = getKqZoneIdentity(member.warehouse.sourceState, member.zoneId);
      return <article key={member.zoneId} className={styles.member} data-campaign-member={member.zoneId} data-campaign-buddie={member.buddieCode}>
        <div className={styles.identity}><Image src={getBuddieArtwork(member.buddieCode)} width={72} height={72} alt="" /><span><strong>{buddie?.name ?? member.buddieCode}</strong><small className={styles.zoneIdentity}><b className={styles.zoneNumber} style={{ backgroundColor: zoneIdentity?.color }} aria-label={zoneIdentity?.label ?? "Zone"} data-zone-number={zoneIdentity?.number}>{zoneIdentity?.number ?? "Zone"}</b><span>{member.warehouse.activeAreaM2} m² · {archetypes[profile.archetype]}</span></small></span></div>
        <dl><div><dt>{complete ? "Récolte" : "Rendement estimé"}</dt><dd>{grams.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} g</dd></div><div><dt>{cannabinoid?.[0].toUpperCase()} {own ? "simulé" : "potentiel"}</dt><dd>{dead ? "—" : percent(cannabinoid?.[1] ?? 0)}</dd></div><div><dt>Terpènes {own ? "simulés" : "potentiels"}</dt><dd>{dead ? "—" : percent(terpenes?.totalPercent ?? profile.terpenePotentialPercent)}</dd></div></dl>
        <p className={styles.notes}>{dead ? "Aucun lot récolté" : profile.terpeneNotes.join(" · ")}{complete && own && !dead ? ` · Qualité ${own.quality}` : ""}</p>
        {projection && !dead ? <details><summary>{flower?.tier ?? projection.tier}</summary><p className={styles.notes}><KqHarvestTierProgress projection={projection} /></p></details> : null}
        {report && !dead && <KqCannabinoidReport report={report} provisional={!complete} />}
        {complete && flower && <Link className={styles.link} href={`/arene/placard?view=${flower.status === "available" && flower.storage?.stage !== "ready" ? "workshop&section=storage" : "arena"}&flower=${encodeURIComponent(flower.id)}`}>{flower.status === "available" && flower.storage?.stage !== "ready" ? "Ranger et suivre l’affinage" : "Voir cette Fleur"}</Link>}
      </article>;
    })}</div>
    <small className={styles.caption}>{state ? "Même parcours, résultats propres à chaque Buddie et à son équipement." : "Un seul parcours, un deck commun. Les zones et leurs équipements seront figés au lancement."} Valeurs de simulation.</small>
  </section>;
}
