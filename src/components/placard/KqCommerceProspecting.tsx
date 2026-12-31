"use client";

import { useEffect, useRef, useState, type RefCallback } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { ChanvrierAvatar } from "../contest/ChanvrierAvatar";
import { groupKqTours } from "@/lib/kanab-quest-tour-map";
import { kqVisualTourVisits } from "@/lib/kq-tour-visual";
import { getKqProspectedShops } from "@/lib/kanab-quest-prospected-shops";
import { KqStaffPortrait } from "./KqStaffPortrait";
import { KqStaffProspectingMap } from "./KqStaffProspectingMap";
import { KqStaffOperationsConfirmation, KqStaffOperationsStatus, KqStaffTaskList, useKqStaffOperations } from "./KqStaffOperations";
import { useKqSocialPlayer } from "./useKqSocialPlayer";
import { KqTourVisualReceipt } from "./KqTourVisualReceipt";
import { KqTourMapTracker } from "./KqTourMapTracker";
import retro from "../contest/ArenaRetro.module.css";
import { KqContactArt } from "./KqCommercialProgress";
import { KqGestureArt } from "./KqGestureArt";
import staff from "./KqStaffDesk.module.css";
import styles from "./KqCommerceProspecting.module.css";

// Match "st malo"/"saint malo", accented names and apostrophes with a mobile keyboard.
function searchTerms(text: string) {
  return text.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte");
}

export function KqCommerceProspecting({ headingRef, onOpenContact, initialTourId }: {
  initialTourId?: string;
  headingRef?: RefCallback<HTMLHeadingElement>; onOpenContact?: (id: string) => void;
}) {
  const [cityId, setCityId] = useState("rennes");
  const [actorId, setActorId] = useState("player");
  const [selection, setSelection] = useState<{ requested?: string; pane?: "prepare" | "follow" | "contacts" }>({ requested: initialTourId });
  const [bookedFrom, setBookedFrom] = useState<string>();
  const requestedTourId = bookedFrom === initialTourId ? undefined : initialTourId;
  const controller = useKqStaffOperations("Prospection", command => {
    if (command.action !== "book-tour") return;
    // A confirmed booking supersedes the older receipt that led to this page.
    setBookedFrom(initialTourId);
    setSelection({ requested: initialTourId, pane: "follow" });
  }, { refreshTeamDay: true });
  const player = useKqSocialPlayer();
  const { snapshot, snapshotReceivedAt, prepare } = controller;
  const disabled = controller.loading || controller.busy || !!(controller.error || controller.pending || controller.recovery || controller.recoveryError || controller.authProblem);
  const employees = snapshot?.state.employees.filter(person => person.status === "active") ?? [];
  const selected = employees.find(person => person.id === actorId);
  const tours = snapshot?.state.tasks.filter(task => task.kind === "sales" || task.kind === "countryside") ?? [];
  const groups = groupKqTours(tours);
  const active = groups.filter(group => group.legs.some(task => task.status === "running"));
  const inProgress = tours.some(tour => tour.status === "running");
  // Keep the map's chooser when several people are out. Use the same recency window as the map.
  const recent = snapshot && groups.filter(group => group.legs.every(task => task.status === "completed")
    && group.legs[group.legs.length - 1].day >= snapshot.calendar.day - 1)
    .sort((a, b) => Date.parse(b.legs[b.legs.length - 1].completesAt) - Date.parse(a.legs[a.legs.length - 1].completesAt))[0];
  const featured = requestedTourId ? groups.find(group => group.id === requestedTourId)
    : inProgress ? active.length === 1 ? active[0] : undefined : recent;
  const selectedTour = featured?.legs ?? [];
  const following = selectedTour.some(task => task.status === "running");
  const history = featured ? tours.filter(task => task.tour?.id !== featured.id) : tours;
  const selectedTourHeading = useRef<HTMLHeadingElement>(null);
  const focusedTour = useRef<string | null>(null);
  const hasSelectedTour = selectedTour.length > 0;
  const pane = (selection.requested === initialTourId ? selection.pane : undefined) ?? (requestedTourId || inProgress || recent ? "follow" : "prepare");
  const selectPane = (next: typeof pane) => setSelection({ requested: initialTourId, pane: next });
  useEffect(() => {
    if (!requestedTourId || following || !hasSelectedTour || pane !== "follow" || focusedTour.current === requestedTourId) return;
    const heading = selectedTourHeading.current;
    if (!heading) return;
    focusedTour.current = requestedTourId;
    heading.focus();
  }, [requestedTourId, following, hasSelectedTour, pane]);
  // The commerce desk checks the exact eligibility and quota for each contact.
  const contacts = getKqProspectedShops(snapshot?.state.prospecting ?? {}, []);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const words = contacts.length > 1 ? searchTerms(search).split(" ").filter(Boolean) : [];
  const newIds = new Set(kqVisualTourVisits(selectedTour).map(visit => visit.shopId).filter(Boolean));
  const arrivals = contacts.filter(shop => newIds.has(shop.id));
  const shown = [...arrivals, ...contacts.filter(shop => !newIds.has(shop.id))].filter(shop => {
    if (!words.length) return true;
    const label = searchTerms(`${shop.name} ${shop.city}`);
    return words.every(word => label.includes(word));
  });
  const grouped = contacts.length > 1;
  const action = grouped ? styles.openRow : `${retro.sectionSign} ${styles.openLot}`;
  const checkLots = grouped
    ? <span className={`${retro.sectionSign} ${styles.shortcut}`}><span>Mes lots</span><ArrowRight size={17} aria-hidden="true" /></span>
    : <><KqGestureArt kind="recolte" size={34} />Vérifier mes lots<ArrowRight size={16} aria-hidden="true" /></>;
  const statusFirst = !snapshot || controller.error || controller.recovery || controller.recoveryError || controller.authProblem || controller.notice;
  const status = <div className={`${staff.desk} ${staff.overviewStatus}`}>
    <KqStaffOperationsStatus controller={controller} label="Prospection" disabled={!!controller.pending} />
  </div>;
  const tracker = snapshot ? <KqTourMapTracker snapshot={snapshot} receivedAt={snapshotReceivedAt} inactive={!!controller.pending} initialTourId={featured?.id ?? requestedTourId} showReceipt renderActor={id => {
        if (id === "player") return player.profile ? <ChanvrierAvatar profile={player.profile} view="portrait" /> : null;
        const employee = snapshot.state.employees.find(person => person.id === id);
        return employee ? <KqStaffPortrait person={employee} /> : null;
      }} /> : null;
  return <section className={styles.page} data-commerce-prospecting>
    <h2 className="sr-only" ref={headingRef} tabIndex={-1} data-prospecting-heading>Prospection</h2>
    {statusFirst ? status : null}
    {snapshot ? <>
      <nav className={styles.panes} data-kq-palette="choices" aria-label="Organiser la prospection">
        <button type="button" className={retro.sectionSign} aria-current={pane === "prepare" ? "page" : undefined} onClick={() => selectPane("prepare")}>Préparer</button>
        <button type="button" className={retro.sectionSign} aria-current={pane === "follow" ? "page" : undefined} onClick={() => selectPane("follow")}>{inProgress ? "En cours" : "Suivre"}</button>
        <button type="button" className={retro.sectionSign} aria-current={pane === "contacts" ? "page" : undefined} onClick={() => {
          if (arrivals.length && pane === "follow") setSearch("");
          selectPane("contacts");
        }}>Contacts · {contacts.length}</button>
      </nav>
      {pane === "follow" ? <>
        {following || !featured ? tracker : null}
        {featured ? <section className={styles.register} aria-labelledby="selected-tour-heading" data-selected-tour={featured.id}>
          <h3 id="selected-tour-heading" className="sr-only" ref={selectedTourHeading} tabIndex={-1}>Bilan de ta tournée</h3>
          <KqTourVisualReceipt legs={selectedTour} tourId={featured.id} />
          <details><summary>Journal de cette tournée</summary><KqStaffTaskList snapshot={snapshot} tasks={selectedTour} title="Rendez-vous et résultats" /></details>
        </section> : requestedTourId ? <p role="status">Ce bilan n’est plus dans les sorties récentes.</p> : null}
        {featured && !following ? tracker : null}
        {history.length ? <details className={styles.register}><summary>{featured ? "Autres sorties" : "Journal des sorties"}</summary><KqStaffTaskList snapshot={snapshot} tasks={history} title="Rendez-vous et résultats" /></details> : null}
        {!tours.length && <p className={styles.empty}>Aucune tournée enregistrée.</p>}
      </> : null}
      {pane === "prepare" ? <section aria-label="Nouvelle tournée" className={styles.booking}>
        <h3 className="sr-only">Préparer une tournée</h3>
        <label className={styles.field}>Qui part ?
          <select value={selected?.id ?? "player"} onChange={event => setActorId(event.target.value)} disabled={disabled}>
            <option value="player">Moi-même</option>
            {employees.map(person => <option value={person.id} key={person.id}>{person.name}</option>)}
          </select>
        </label>
        {snapshot.context.tourBookingVersion === 1 ? <KqStaffProspectingMap bookingOnly cityId={cityId} onCityChange={setCityId}
          disabled={disabled} prospecting={snapshot.state.prospecting} networkPartners={snapshot.context.shopPartners}
          tourPreview={{ baseChance: 0, cashCents: snapshot.cashCents, booking: { snapshot, employeeId: selected?.id ?? null, prepare, disabled } }} />
          : <p role="status">La réservation de tournées est temporairement indisponible.</p>}
      </section> : null}
      {pane === "contacts" ? <section className={styles.register} aria-label="Contacts obtenus">
        <h3 className={grouped ? styles.choose : "sr-only"}>{grouped ? "Choisis une boutique" : "Contacts obtenus"}</h3>
        {contacts.length ? <>
          {grouped ? <>
            <label className={styles.search}>
              <Search size={19} aria-hidden="true" />
              <span className="sr-only">Rechercher une ville ou une boutique</span>
              <input ref={inputRef} type="search" autoComplete="off" placeholder="Ville ou boutique" value={search}
                onChange={event => setSearch(event.target.value)} />
            </label>
            <div role="status" className={shown.length ? "sr-only" : styles.empty}>
              {shown.length ? `${shown.length} boutique${shown.length > 1 ? "s" : ""}` : "Aucune boutique trouvée."}
            </div>
            {!shown.length && <button className={styles.clear} type="button" onClick={() => {
              setSearch("");
              inputRef.current?.focus();
            }}>Effacer la recherche</button>}
          </> : <p className={styles.order}>Commande du jour à vérifier avec un lot.</p>}
          <ul className={grouped ? styles.multiple : undefined}>{shown.map(shop => {
            const label = `Vérifier mes lots pour ${shop.name} à ${shop.city}`;
            return <li key={shop.id} data-prospecting-contact={shop.id}>
              <KqContactArt shopId={shop.id}>
                <strong>{shop.name}</strong>
                <small>{shop.city}{newIds.has(shop.id) && <span className={styles.arrival}> · Cette tournée</span>}</small>
                <dl className={styles.requirements}>
                  <div><dt>Qualité min.</dt><dd><b>{shop.minimumQuality.toLocaleString("fr-FR")}</b>/10</dd></div>
                  <div><dt>Capacité max.</dt><dd><b>{shop.capacityUnits / 10} g</b> par cycle</dd></div>
                </dl>
              </KqContactArt>
              {onOpenContact ? <button type="button" className={action} aria-label={label} disabled={disabled} onClick={() => onOpenContact(shop.id)}>{checkLots}</button>
                : <Link className={action} aria-label={label} prefetch={false} href={`/arene/placard?view=market&section=sales&contact=${encodeURIComponent(shop.id)}`}>{checkLots}</Link>}
            </li>;
          })}</ul>
        </> : <p className={styles.empty}>Prépare une tournée. Un rendez-vous réussi peut te donner un premier contact.</p>}
      </section> : null}
    </> : null}
    {!statusFirst ? status : null}
    <KqStaffOperationsConfirmation controller={controller} />
  </section>;
}
