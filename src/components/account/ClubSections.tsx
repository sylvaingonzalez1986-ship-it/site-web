"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "@/components/navigation/NavigationLink";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { ChanvrierPlayerCard } from "@/components/contest/ChanvrierPlayerCard";
import { ClubPlantPreview } from "./ClubPlantPreview";
import { clubCultureHref, clubTab, type ClubGameSnapshot } from "@/lib/account-club";
import type { LoyaltySummary } from "@/types/loyalty";
import type { CmsOrder } from "@/types/store";
import type { ChanvrierShowcase } from "@/lib/chanvrier-progress";
import styles from "./ProfilePanel.module.css";

type Tab = NonNullable<ReturnType<typeof clubTab>>;
type Art = "parcel" | "album" | "carnet" | "quests" | "offers" | "referral" | "draw" | "identity" | "address" | "player" | "duel" | "help";
const positions: Record<Art, string> = { parcel:"0 0", album:"33.333% 0", carnet:"66.667% 0", quests:"100% 0", offers:"0 50%", referral:"33.333% 50%", draw:"66.667% 50%", identity:"100% 50%", address:"0 100%", player:"33.333% 100%", duel:"66.667% 100%", help:"100% 100%" };
export function ClubArt({ name }: { name: Art }) { return <span aria-hidden="true" className={styles.clubArt} style={{ backgroundPosition: positions[name] }} />; }
export function ClubNavArt({ tab }: { tab: Tab }) {
  const pos = tab === "accueil" ? "0 0" : tab==="fidelite" ? "50% 0" : tab==="commandes" ? "100% 0" : tab==="jeu" ? "0 100%" : "50% 100%";
  const atlas=tab==="fidelite"||tab==="infos" ? "navigation-member-profile" : "navigation-imagegen";
  return <span aria-hidden="true" className={styles.clubNavArt} style={{ backgroundImage: `url(/account/mon-club/${atlas}.webp)`, backgroundPosition:pos }} />;
}
const statusLabel = {new:"Nouvelle",pending_payment:"Paiement en attente",paid:"Payée",processing:"En préparation",shipped:"Expédiée",cancelled:"Annulée"} as const;
const gameHref = "/arene/placard";
const albumHref = "/profil/collection";
const notebookHref = "/arene/carnet";
function Action({ href, children, gold=false }: { href: string; children: React.ReactNode; gold?: boolean }) {
  return <Link href={href} data-ui-account={gold?"gold":"green"} data-ui-shape="control" className={gold?styles.secondaryAction:styles.primaryAction}>{children} →</Link>;
}
export function ClubOrderProgress({ order }: {order:CmsOrder}) {
  const step = order.status==="shipped" ? 3 : order.status==="processing" ? 2 : order.status==="paid" ? 1 : 0;
  if (order.status==="cancelled") return <p>Commande annulée</p>;
  return <ol className={styles.clubSteps} aria-label="État de la commande">
    {["Commande passée","Payée","Préparation","Expédiée"].map((label,i)=><li data-done={i<=step} aria-current={i===step?"step":undefined} key={label}><span>{i<step?"✓":i+1}</span>{label}</li>)}
  </ol>;
}
function GameCard({ game, loading }: { game: ClubGameSnapshot|null; loading:boolean }) {
  if (loading) return <p role="status">Chargement de ton espace jeu…</p>;
  if (!game) return <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><p>Aperçu du jeu momentanément indisponible.</p><Action href={gameHref}>Ouvrir Kanab Quest</Action></section>;
  if (!game.player) return <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><h3>Découvrir Kanab Quest</h3><p>Un jeu facultatif, indépendant de tes achats.</p><Action href="/arene">Découvrir le jeu</Action></section>;
  return <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}>
    <h3>Mon bac</h3>
    {game.culture ? <div className={styles.clubGameRow}><ClubPlantPreview culture={game.culture} /><div><strong>{game.culture.variety}</strong><p>{game.culture.label} · {game.culture.stage}</p><small>Relevé enregistré le {new Date(game.culture.updatedAt).toLocaleString("fr-FR")}</small><Action href={clubCultureHref(game.culture)}>Reprendre mon bac</Action></div></div> : <><p>Aucune culture active affichable.</p><Action href={gameHref+"?view=workshop"}>Mon exploitation</Action></>}
  </section>;
}
export function ClubPassport({game,onShowcaseSaved}: {game:ClubGameSnapshot|null;onShowcaseSaved?:(showcase:ChanvrierShowcase)=>void}) {
  const router = useRouter();
  if (!game?.player || !game.profile) return null;
  const pinned=game.badges.filter(b=>game.pinned?.includes(b.id));
  return <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}>
    <div className={styles.clubRow}><ClubArt name="player"/><div><h3>Mes titres et badges</h3><strong>{game.title ?? game.profile.nickname}</strong><div className={styles.clubBadgeList}>{pinned.map(b=><span key={b.id}>{b.label}</span>)}</div></div></div>
    <ChanvrierPlayerCard profile={game.profile} inline onEdit={()=>router.push(gameHref)} onShowcaseSaved={onShowcaseSaved} />
  </section>;
}
export function ClubGame({ game, loading, onShowcaseSaved }: {game:ClubGameSnapshot|null;loading:boolean;onShowcaseSaved?:(showcase:ChanvrierShowcase)=>void}) {
  return <div className={styles.clubStack}>
    <h3 className={styles.clubSection}>1. Simulation</h3>
    <GameCard game={game} loading={loading}/>
    <h3 className={styles.clubSection}>2. L’Arène</h3>
    <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><div className={styles.clubRow}><ClubArt name="duel"/><div><h3>Mes duels</h3><p>Partie du jour et classement</p></div></div><div className={styles.clubActions}><Action href={gameHref+"?view=competition"} gold>Jouer</Action><Action href={"/kanab-quest/arene-v9/index.html?vue=classement"}>Classement</Action></div></section>
    <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><div className={styles.clubRow}><ClubArt name="album"/><div><h3>Mon album</h3>{game?.album && <p>{game.album.count} Buddies différents</p>}</div></div>{game?.album?.cards.length ? <div className={styles.clubCards}>{game.album.cards.filter(c=>c.imageUrl).map((c,i)=><Image key={c.name+i} src={c.imageUrl} alt={c.name} width={90} height={125} unoptimized />)}</div> : null}<Action href={albumHref}>Ouvrir mon album</Action></section>
    <h3 className={styles.clubSection}>3. Dégustation</h3>
    <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><div className={styles.clubRow}><ClubArt name="carnet"/><div><h3>Mon carnet</h3>{game?.notes != null && <p>{game.notes} fiches enregistrées</p>}</div></div><Action href={notebookHref}>Ouvrir mon carnet</Action></section>
    <ClubPassport game={game} onShowcaseSaved={onShowcaseSaved}/><small>Les scores du jeu restent distincts des points fidélité.</small>
  </div>;
}
export function ClubHome({loyalty,latestOrder,orders,game,loading,onTab,onOrder,onShowcaseSaved}: {loyalty:LoyaltySummary;latestOrder:CmsOrder|undefined;orders:CmsOrder[];game:ClubGameSnapshot|null;loading:boolean;onTab:(t:Tab)=>void;onOrder:(id:string)=>void;onShowcaseSaved?:(showcase:ChanvrierShowcase)=>void}) {
  const [filter,setFilter]=useState<"all"|"shop"|"game">("all");
  const journal = [
    ...orders.slice(0,5).map(o=>({kind:"shop" as const,date:o.createdAt,title:"Commande "+o.id,description:"État actuel : "+statusLabel[o.status],id:o.id,icon:"parcel" as const})),
    ...(game?.badges ?? []).flatMap(b=>b.awardedAt?[{kind:"game" as const,date:b.awardedAt,title:b.label,description:"Badge obtenu",id:b.id,icon:"player" as const}]:[]),
    ...(game?.culture?[{kind:"game" as const,date:game.culture.updatedAt,title:game.culture.label,description:"Dernier état : "+game.culture.stage,id:game.culture.runId,icon:"duel" as const}]:[]),
  ].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,12);
  return <div className={styles.clubStack}>
    <section data-ui-account="progress-panel" data-ui-shape="panel" className={styles.clubPanel}><div className={styles.clubSpread}><div><p className={styles.clubEyebrow}>Fidélité · Boutique</p><strong className={styles.clubPoints}>{loyalty.points} pts</strong><p>{loyalty.spendablePoints} points disponibles</p></div>{loyalty.nextBadge && <p><b>Vers {loyalty.nextBadge.label}</b><br/>{loyalty.pointsToNextBadge} pts restants</p>}</div>
      {loyalty.nextBadge && <div className={styles.progressTrack} role="progressbar" aria-label="Progression du palier" aria-valuenow={loyalty.progressToNextBadge} aria-valuemin={0} aria-valuemax={100}><span style={{width:loyalty.progressToNextBadge+"%"}}/></div>}
      <button data-ui-account="green" data-ui-shape="control" type="button" className={styles.primaryAction} onClick={()=>onTab("fidelite")}>Mes avantages →</button></section>
    <h3 className={styles.clubSection}>Ma boutique</h3>
    <section data-ui-account="paper" data-ui-shape="panel" className={styles.clubPanel}><div className={styles.clubRow}><ClubArt name="parcel"/><div><h3>{latestOrder ? "Dernière commande" : "Mes commandes"}</h3><p>{latestOrder ? statusLabel[latestOrder.status] : "Aucune commande enregistrée"}</p></div></div>{latestOrder&&<ClubOrderProgress order={latestOrder}/>}<button type="button" data-ui-account="green" data-ui-shape="control" className={styles.primaryAction} onClick={()=>onTab("commandes")}>Voir mes commandes →</button></section>
    <h3 className={styles.clubSection}>Mon Kanab Quest</h3>
    <GameCard game={game} loading={loading}/>
    {game?.player&&<><div className={styles.clubActions}><Action href={albumHref}>Mon album{game.album ? " · "+game.album.count : ""}</Action><Action href={notebookHref}>Mon carnet</Action></div><ClubPassport game={game} onShowcaseSaved={onShowcaseSaved}/></>}
    <section className={styles.clubJournal}><div className={styles.clubSpread}><h3 className={styles.clubSection}>Mon journal</h3><span>Privé</span></div><nav className={styles.clubSubnav} aria-label="Filtrer le journal">{([["all","Tout"],["shop","Boutique"],["game","Jeu"]] as const).filter(([id])=>game?.player||id!=="game").map(([id,label])=><button type="button" key={id} aria-pressed={id===filter} data-ui-account={id===filter?"green":"paper"} data-ui-shape="control" onClick={()=>setFilter(id)}>{label}</button>)}</nav>
      {journal.filter(e=>filter==="all"||e.kind===filter).length===0&&<p>Aucune activité enregistrée pour cette rubrique.</p>}
      <ol className={styles.clubEntries}>{journal.filter(e=>filter==="all"||e.kind===filter).map(e=><li key={e.kind+e.id}><ClubArt name={e.icon}/><div><small>{new Date(e.date).toLocaleDateString("fr-FR")} · {e.kind==="shop"?"Boutique":"Jeu"}</small><strong>{e.title}</strong><p>{e.description}</p><button type="button" className={styles.clubTextLink} onClick={()=>e.kind==="shop"?onOrder(e.id):onTab("jeu")}>Voir →</button></div></li>)}</ol>
    </section>
  </div>;
}
