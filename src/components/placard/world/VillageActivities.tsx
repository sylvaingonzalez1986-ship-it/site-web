"use client";

import { KQ_BANK_INVOICES_HREF } from "@/lib/kanab-quest-bank-navigation";
import Link from "next/link";
import Image from "next/image";
import { buildingRoomHref, isIsometricBuilding } from "@/lib/kanab-quest-world-mode";
import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { ArrowLeft, ArrowRight, Wind, MapPin, Bitcoin, Boxes, ChartCandlestick, DoorOpen, Landmark, Megaphone, PackageCheck, PiggyBank, ShoppingBag, Sprout, Store, Target, UsersRound, Wallet, Warehouse, X, type LucideIcon } from "lucide-react";
import { useKqLanguage } from "../KqLanguage";
import { KqPrintedArt } from "../KqPrintedArt";
import { villageRoomHref, type VillageEvolution } from "@/lib/kq-village-evolution";
import type { VillageBuildingKind } from "./village-buildings";
import { villageBuildingStatus, type VillageSnapshot } from "./useVillageActivity";
import type { ArenaDaily } from "@/lib/kq-arena-daily";
import { PORT_ART, portCalls, portName } from "./village-port";
import type { KqPrintedArtKind } from "../KqPrintedArt";
import styles from "./VillageVisit.module.css";

type Activity = { label: string; detail: string; href: string; Icon: LucideIcon };

// Same activities and section parameters as KqPlacardMap / PlacardPlayerShell.
// Unknown player state keeps neutral wording until the shared snapshot arrives.
const ACTIVITIES: Record<VillageBuildingKind, readonly Activity[]> = {
  warehouse: [
    { label: "Aménager mon entrepôt", detail: "", href: "/arene/placard?view=workshop", Icon: Warehouse },
    { label: "Ma culture", detail: "Cultiver et récolter", href: "/arene/placard?view=game", Icon: Sprout },
    { label: "Ouvrir l’Atelier", detail: "Trim et machines", href: "/arene/placard?view=workshop&section=processing", Icon: Warehouse },
    { label: "Mes récoltes", detail: "Retrouver les lots et le jury", href: "/arene/placard?view=harvests", Icon: PackageCheck },
  ],
  market: [
    { label: "Préparer mes ventes", detail: "Formats, prix et débouchés", href: "/arene/placard?view=market&section=sales", Icon: Store },
    { label: "Stock en vente", detail: "Paquets, annonces et commandes", href: "/arene/placard?view=market&section=dashboard", Icon: PackageCheck },
    { label: "Gérer ma boutique", detail: "Boutique en ligne, marque et audience", href: "/arene/placard?view=market&section=management", Icon: Target },
    { label: "Communiquer", detail: "Réseaux sociaux et partenariats", href: "/arene/placard?view=social", Icon: Megaphone },
  ],
  bank: [
    { label: "Mes factures", detail: "Factures et solde disponible", href: KQ_BANK_INVOICES_HREF, Icon: Wallet },
    { label: "Prêts", detail: "", href: "/arene/placard?view=treasury&pole=bank&section=loans", Icon: Landmark },
    { label: "Épargne", detail: "", href: "/arene/placard?view=treasury&pole=bank&section=savings", Icon: PiggyBank },
    { label: "Bourse", detail: "", href: "/arene/placard?view=treasury&pole=bank&section=stocks", Icon: ChartCandlestick },
    { label: "Crypto", detail: "", href: "/arene/placard?view=treasury&pole=bank&section=crypto", Icon: Bitcoin },
  ],
  office: [
    { label: "Gérer mon équipe", detail: "Ma journée, personnel et recrutements", href: "/arene/placard?view=staff", Icon: UsersRound },
    { label: "Ma comptabilité", detail: "Factures et comptes", href: "/arene/placard?view=staff&section=accounting", Icon: Wallet },
  ],
  shop: [
    { label: "Ma collection", detail: "Parcourir mes cartes et albums", href: "/arene/placard?view=shop&tab=collection&fromRoom=shop", Icon: Boxes },
    { label: "Packs Botte du Chanvrier", detail: "Cartes de soutien", href: "/arene/placard?view=shop&fromRoom=shop", Icon: ShoppingBag },
    { label: "Packs Buddies", detail: "Cartes Buddies", href: "/arene/placard?view=shop&section=buddies&fromRoom=shop", Icon: ShoppingBag },
  ],
  arena: [],
  missions: [{ label: "Mes missions", detail: "Défis et récompenses", href: "/arene/placard?view=missions", Icon: Target }],
  collection: [{ label: "Entrer dans l’Arène", detail: "Joue les six étapes avec ton buddy, tes cartes et les dés.", href: "/arene/placard?view=competition", Icon: DoorOpen }],
};

const translated: Record<string, [string, string]> = {
  "Mes factures": ["My invoices", "Invoices and balance"],
  "Prêts": ["Loans", ""], "Épargne": ["Savings", ""], "Bourse": ["Stocks", ""], "Crypto": ["Crypto", ""],
  "Gérer mon équipe": ["Manage my team", "Schedule and hiring"],
  "Ma comptabilité": ["Accounts", "Invoices and accounts"],
  "Packs Botte du Chanvrier": ["Botte du Chanvrier packs", "Support cards"], "Packs Buddies": ["Buddies packs", "Buddies cards"], "Ma collection": ["My collection", "Browse my cards and albums"],
  "Mes missions": ["My missions", "Challenges and rewards"],
  "Entrer dans l’Arène": ["Enter the arena", "Play six rounds with your buddy, cards and dice."],
  "Aménager mon entrepôt": ["Set up warehouse", ""],
  "Ma culture": ["My crop", "Grow and harvest"],
  "Ouvrir l’Atelier": ["Workshop", "Trim and equipment"],
  "Mes récoltes": ["My harvests", "Lots and judging"],
  "Préparer mes ventes": ["Prepare sales", "Formats, prices and channels"],
  "Stock en vente": ["Listed stock", "Packs, listings and orders"],
  "Gérer ma boutique": ["Manage shop", "Store, brand and audience"],
  "Communiquer": ["Promote", "Social media and partners"],
};

export function VillageActivities({ id, name, nodeRef, fallback, onClose, snapshot, evolution, onNavigate,
  still, night, arenaDaily, onVisit, onReturn }: {
  still: boolean;
  night: boolean;
  arenaDaily?: ArenaDaily;
  onVisit: (place: VillageBuildingKind) => void;
  onReturn?: () => void;
  id: VillageBuildingKind;
  name: string;
  nodeRef: RefObject<HTMLElement | null>;
  fallback: boolean;
  onClose: () => void;
  snapshot: VillageSnapshot | null;
  evolution: VillageEvolution;
  onNavigate?: (href: string) => void;
}) {
  const { lang } = useKqLanguage();
  const en = lang === "en";
  const market = id === "market";
  const warehouse = id === "warehouse";
  const port = id === "shop";
  const [query, setQuery] = useState("");
  const trading = market && (evolution.contacts !== null || evolution.clients !== null);
  const harvest = warehouse && (evolution.drying !== null || evolution.storage !== null);
  const [bookOpen, setBookOpen] = useState(false);
  const contacts = market ? evolution.contacts : null;
  const inBook = bookOpen && !!contacts?.length;
  const previousBook = useRef(false);
  const status = villageBuildingStatus(id, snapshot, lang);
  const selling = market && !!snapshot?.readyLotCount;
  const title = inBook ? (en ? "Shop contacts" : "Mes contacts") : en && market ? "Trade" : en && warehouse ? "Warehouse" : name;

  // Switching to the address book replaces the action list. Keep the close
  // button visible and restore the actual opener, including on Escape.
  useEffect(() => {
    const sheet = nodeRef.current;
    if (sheet?.closest("[inert]")) return;
    const target = inBook ? "[data-contacts-back]" : previousBook.current ? "[data-contacts-open]" : "[data-priority]";
    sheet?.querySelector("[data-visit-scroll]")?.scrollTo(0, 0);
    const focus = sheet?.querySelector<HTMLElement>(target) ?? sheet?.querySelector<HTMLElement>("a");
    focus?.focus({ preventScroll: true });
    previousBook.current = inBook;
  }, [id, inBook, nodeRef, fallback]);
  if (bookOpen && !inBook) setBookOpen(false);

  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const path = event.currentTarget.getAttribute("href");
    if (path) onNavigate(path);
  };
  const entry: Activity[] = isIsometricBuilding(id)
    ? [{ label: en ? "Enter the building" : "Entrer dans le bâtiment", detail: "", href: buildingRoomHref(id), Icon: DoorOpen }]
    : [];
  const prospect: Activity = { label: en ? "Prospecting" : "Prospection", detail: "", href: "/arene/placard?view=market&section=prospecting", Icon: MapPin };
  const actions = [...entry, ...ACTIVITIES[id]];
  if (market) {
    // When a sale is possible, show the existing sales route exactly once.
    const sales = actions.findIndex(action => action.href.endsWith("section=sales"));
    if (selling && sales > 0) actions.unshift(...actions.splice(sales, 1));
    if (trading) actions.splice(1, 0, prospect);
  }
  const mainActions: Activity[] = [];
  if (warehouse) {
    for (const section of ["drying", "storage"] as const) {
      const drying = section === "drying";
      const ready = drying ? evolution.dryingReady : evolution.storageReady;
      const lot = drying ? evolution.dryingTarget : evolution.storageTarget;
      const total = drying ? evolution.drying : evolution.storage;
      if (ready === null || total === null) continue;
      // The feed covers transfers, not the entire drying room or staff queue.
      const unit = ready > 1 ? "lots" : "lot";
      const pending = total - ready;
      const count = drying ? (en ? `${ready} to transfer` : `${ready} ${unit} à transférer`)
        : (en ? `${ready} mature` : `${ready} ${unit} affiné${ready > 1 ? "s" : ""}`);
      const other = pending ? (en ? `${pending} pending` : `${pending} en attente`) : "";
      mainActions.push({
        label: drying ? (en ? "Drying room" : "Séchoir") : (en ? "Storage" : "Stockage"),
        detail: [count, lot?.name, other].filter(Boolean).join(" · "),
        href: villageRoomHref(section, lot), Icon: drying ? Wind : Boxes,
      });
    }
    if (!evolution.dryingReady && evolution.storageReady) mainActions.reverse();
    if (!evolution.dryingReady && !evolution.storageReady) {
      const current = actions.findIndex(action => action.href.endsWith("view=game"));
      if (current >= 0) mainActions.unshift(...actions.splice(current, 1));
    }
  }
  // Commands always resolve to existing rooms. A tour step changes the
  // selected building without issuing a command or writing any player state.
  const callList = port ? portCalls(snapshot, evolution, arenaDaily, en) : [];
  const room = actions.filter(a => a.href.includes("&room="));
  const other = actions.filter(a => !room.includes(a) && a !== prospect);
  const primary = market ? [actions[0]] : warehouse ? mainActions : port ? [] : other.slice(0, 1);
  const dock = [...room, ...other].filter(a => !primary.includes(a));
  const visual = (action: Activity): [KqPrintedArtKind | null, string] => {
    const { href } = action;
    if (room.includes(action)) return [PORT_ART[id], en ? "Enter" : "Entrer"];
    if (href.includes("section=sales")) return ["harvest", en ? "Sales" : "Ventes"];
    if (href.includes("section=dashboard")) return ["warehouse", "Stock"];
    if (href.includes("section=management")) return ["commerce", en ? "Shop" : "Boutique"];
    if (href.includes("view=social")) return ["social", en ? "Social" : "Réseaux"];
    if (href.includes("section=drying")) return ["harvest", en ? "Drying room" : "Séchoir"];
    if (href.includes("section=storage")) return ["warehouse", en ? "Storage" : "Stockage"];
    if (href.includes("view=game")) return ["culture-tab-play", en ? "Grow" : "Culture"];
    if (href.includes("section=processing")) return ["help-workshop", en ? "Workshop" : "Atelier"];
    if (href.includes("view=workshop")) return ["help-plan", en ? "Layout" : "Aménager"];
    if (href.includes("view=harvests")) return ["harvest", en ? "Harvests" : "Récoltes"];
    if (href.includes("tab=collection")) return ["field-guide", "Album"];
    if (href.includes("view=shop")) return ["card-shop", port ? (href.includes("section=buddies") ? (en ? "Buddies packs" : "Packs Buddies") : (en ? "Botte packs" : "Packs Botte")) : "Packs"];
    if (href.includes("section=accounting")) return ["accounts", en ? "Accounts" : "Comptes"];
    if (id === "bank" && !primary.includes(action)) return [null, en ? translated[action.label]?.[0] ?? action.label : action.label];
    return [PORT_ART[id], action.label];
  };
  const art = (kind: KqPrintedArtKind) => <KqPrintedArt className={styles.art} kind={kind} variant={kind === "help-workshop" ? undefined : "destination"} />;
  const command = (action: Activity, index: number, shortcut: boolean) => {
    const { href, label, detail, Icon } = action;
    const [caption, hint] = en && translated[label] ? translated[label] : [label, detail];
    const crop = href.endsWith("view=game") && snapshot;
    const sale = selling && href.endsWith("section=sales");
    const [kind, short] = visual(action);
    const text = crop ? snapshot.activeRun ? (en ? "Resume growing" : "Reprendre ma culture") : (en ? "Start growing" : "Commencer une culture") : caption;
    const sub = sale || (market && !shortcut && status) ? status : hint;
    return <Link key={href} prefetch={false} href={href} onClick={follow} data-priority={!shortcut && index === 0 || undefined}
      aria-label={shortcut && text !== short ? `${short} · ${text}` : undefined} title={shortcut ? text : undefined} className={shortcut ? styles.shortcut : styles.row}>
      {kind ? art(kind) : <Icon size={28} aria-hidden="true" />}
      <span>{shortcut ? short : text}{!shortcut && sub && <small>{sub}</small>}</span>
      {!shortcut && <ArrowRight size={22} aria-hidden="true" />}
    </Link>;
  };
  const back = inBook ? () => { setBookOpen(false); setQuery(""); } : onReturn;
  const search = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const canSearch = !!contacts && contacts.length > 6;
  const results = contacts?.filter(shop => !canSearch || search(shop.name + " " + shop.city).includes(search(query)));
  const titleDetail = inBook ? (en ? "Select a shop for a quote" : "Choisis une boutique pour ton devis")
    : port ? (en ? "Port calls" : "Les escales du jour")
    : market && evolution.clients !== null ? `${evolution.clients.toLocaleString(en ? "en-GB" : "fr-FR")} ${en ? (evolution.clients === 1 ? "customer" : "customers") : (evolution.clients > 1 ? "clients" : "client")}`
    : warehouse && harvest ? status
    : id === "collection" && arenaDaily?.kind === "open" ? (en ? "Daily match open" : "Partie du jour ouverte")
    : id === "collection" && arenaDaily?.kind === "deposited" ? (en ? "Match submitted" : "Partie du jour déposée")
    : null;
  return <aside ref={nodeRef} id="village-building-activities" className={styles.visit} data-village-visit-scene
    data-building={id} data-still={still || undefined} data-night={night || undefined} data-fallback={fallback || undefined}
    aria-label={title} role="dialog" aria-modal="true" onKeyDown={event => {
      if (inBook && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); back?.(); }
      if (event.key === "Tab") {
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("button, a[href], input");
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && event.target === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && event.target === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
    <div className={styles.hero} data-visit-frame>
      {fallback && <Image className={styles.fallbackView} src={`/placard/ui/escales/${id}.webp`} width={896} height={800} alt="" loading="eager" unoptimized />}
      <div className={styles.heading}>
        <span className={styles.compass} aria-hidden="true"><i /><i /><i /></span>
        <h2>{title}</h2>
        {titleDetail && <p>{titleDetail}</p>}
      </div>
    </div>
    <div className={styles.tools}>
      {back && <button type="button" className={styles.key} data-contacts-back={inBook || undefined} data-port-back={!inBook || undefined}
        aria-label={inBook ? (en ? "Back to trade" : "Retour au commerce") : (en ? "Back to harbour office" : "Retour à la capitainerie")} onClick={back}><ArrowLeft size={22} /></button>}
      <button type="button" className={styles.key} aria-label={en ? "Close building activities" : "Fermer les activités du bâtiment"} onClick={onClose}><X size={22} /></button>
    </div>
    <div className={styles.deck} data-visit-scroll key={inBook ? "book" : "actions"}>
      {inBook ? <nav className={styles.book} data-village-contact-book aria-label={title}>
        {canSearch && <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label={en ? "Search contacts" : "Rechercher un contact"} placeholder={en ? "Shop or town" : "Boutique ou ville"} />}
        {results?.map(shop => <Link className={styles.row} key={shop.id} prefetch={false}
          href={`/arene/placard?view=market&section=sales&contact=${encodeURIComponent(shop.id)}`} onClick={follow}>
          {art("commerce")}<span>{shop.name}<small>{shop.city}</small></span><ArrowRight size={20} aria-hidden="true" />
        </Link>)}
        {!results?.length && <p role="status">{en ? "No matching shops" : "Aucune boutique trouvée"}</p>}
      </nav> : <nav className={styles.actions} data-village-evolution-board={trading || harvest ? id : undefined} aria-label={name}>
        {callList.map((call, index) => <button key={call.id} type="button" className={styles.row} data-priority={index === 0 || undefined}
          data-port-call={call.id} onClick={() => onVisit(call.id)}>
          {art(PORT_ART[call.id])}<span>{portName(call.id, lang)}<small>{call.detail}</small></span><ArrowRight size={21} aria-hidden="true" />
        </button>)}
        {primary.map((a, i) => command(a, i, false))}
        {trading && <div className={styles.trade}>
          {contacts && contacts.length > 0 && <button type="button" className={styles.pair} data-contacts-open onClick={() => {setQuery(""); setBookOpen(true);}}>
            {art("field-guide")}<span>{en ? "Contacts" : "Mes contacts"} ({contacts.length})</span></button>}
          {contacts?.length === 0 && <span className={styles.empty}>{en ? "No contacts yet" : "Aucun contact"}</span>}
          <Link className={styles.pair} prefetch={false} href={prospect.href} onClick={follow}>{art("help-travel")}<span>{prospect.label}</span></Link>
        </div>}
        {dock.length > 0 && <div className={styles.dock}>{dock.map((a, i) => command(a, i, true))}</div>}
      </nav>}
    </div>
  </aside>;
}
