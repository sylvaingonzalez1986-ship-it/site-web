"use client";

import { useEffect, useRef, useState, type RefCallback } from "react";
import Link from "next/link";
import { ChanvrierAvatar } from "../contest/ChanvrierAvatar";
import { MapPin, Route, Users } from "lucide-react";
import { getKqProspectedShops } from "@/lib/kanab-quest-prospected-shops";
import { KqStaffPortrait } from "./KqStaffPortrait";
import { KqStaffProspectingMap } from "./KqStaffProspectingMap";
import { KqStaffOperationsConfirmation, KqStaffOperationsStatus, KqStaffTaskList, useKqStaffOperations } from "./KqStaffOperations";
import { useKqSocialPlayer } from "./useKqSocialPlayer";
import { KqTourVisualReceipt } from "./KqTourVisualReceipt";
import { KqTourMapTracker } from "./KqTourMapTracker";
import retro from "../contest/ArenaRetro.module.css";
import { KqContactArt } from "./KqCommercialProgress";
import styles from "./KqCommerceProspecting.module.css";

export function KqCommerceProspecting({ headingRef, onOpenContact, initialTourId }: {
  initialTourId?: string;
  headingRef?: RefCallback<HTMLHeadingElement>; onOpenContact?: (id: string) => void;
}) {
  const [cityId, setCityId] = useState("rennes");
  const [actorId, setActorId] = useState("player");
  const [selection, setSelection] = useState<{ requested?: string; pane?: "prepare" | "follow" | "contacts" }>({ requested: initialTourId });
  const controller = useKqStaffOperations("Prospection", undefined, { refreshTeamDay: true });
  const player = useKqSocialPlayer();
  const { snapshot, snapshotReceivedAt, prepare } = controller;
  const disabled = controller.loading || controller.busy || !!(controller.error || controller.pending || controller.recovery || controller.recoveryError || controller.authProblem);
  const employees = snapshot?.state.employees.filter(person => person.status === "active") ?? [];
  const selected = employees.find(person => person.id === actorId);
  const tours = snapshot?.state.tasks.filter(task => task.kind === "sales" || task.kind === "countryside") ?? [];
  const selectedTour = initialTourId ? tours.filter(task => task.tour?.id === initialTourId) : [];
  const selectedTourHeading = useRef<HTMLHeadingElement>(null);
  const focusedTour = useRef<string | null>(null);
  const hasSelectedTour = selectedTour.length > 0;
  const inProgress = tours.some(tour => tour.status === "running");
  const pane = (selection.requested === initialTourId ? selection.pane : undefined) ?? (initialTourId || inProgress ? "follow" : "prepare");
  const selectPane = (next: typeof pane) => setSelection({ requested: initialTourId, pane: next });
  const prepareTab = useRef<HTMLButtonElement>(null);
  const prepareFromEmpty = () => { prepareTab.current?.focus(); selectPane("prepare"); };
  useEffect(() => {
    if (!initialTourId || !hasSelectedTour || pane !== "follow" || focusedTour.current === initialTourId) return;
    const heading = selectedTourHeading.current;
    if (!heading) return;
    focusedTour.current = initialTourId;
    heading.focus();
  }, [initialTourId, hasSelectedTour, pane]);
  // The commerce desk checks the exact eligibility and quota for each contact.
  const contacts = getKqProspectedShops(snapshot?.state.prospecting ?? {}, []);
  const [cityFilter, setCityFilter] = useState("");
  const cities = [...new Set(contacts.map(shop => shop.city))].sort((a, b) => a.localeCompare(b, "fr"));
  const shown = contacts.filter(shop => !cityFilter || shop.city === cityFilter);
  const tracker = snapshot ? <KqTourMapTracker snapshot={snapshot} receivedAt={snapshotReceivedAt} inactive={!!controller.pending} initialTourId={initialTourId} showReceipt renderActor={id => {
        if (id === "player") return player.profile ? <ChanvrierAvatar profile={player.profile} view="portrait" /> : null;
        const employee = snapshot.state.employees.find(person => person.id === id);
        return employee ? <KqStaffPortrait person={employee} /> : null;
      }} /> : null;
  return <section className={styles.page} data-commerce-prospecting>
    <header><h2 ref={headingRef} tabIndex={-1} data-prospecting-heading>Prospection</h2>

    </header>
    <KqStaffOperationsStatus controller={controller} label="Prospection" disabled={!!controller.pending} />
    {snapshot ? <>
      <nav className={styles.panes} data-kq-palette="choices" aria-label="Organiser la prospection">
        <button ref={prepareTab} type="button" className={retro.sectionSign} aria-current={pane === "prepare" ? "page" : undefined} onClick={() => selectPane("prepare")}><MapPin size={18} aria-hidden="true"/>Préparer</button>
        <button type="button" className={retro.sectionSign} aria-current={pane === "follow" ? "page" : undefined} onClick={() => selectPane("follow")}><Route size={18} aria-hidden="true"/>{inProgress ? "Suivre · en cours" : "Suivre"}</button>
        <button type="button" className={retro.sectionSign} aria-current={pane === "contacts" ? "page" : undefined} onClick={() => selectPane("contacts")}><Users size={18} aria-hidden="true"/>Contacts · {contacts.length}</button>
      </nav>
      {pane === "follow" ? <>
      {selectedTour.some(task=>task.status==="running") ? tracker : null}
      {hasSelectedTour ? <section className={styles.register} aria-labelledby="selected-tour-heading" data-selected-tour={initialTourId}>
        <h3 id="selected-tour-heading" ref={selectedTourHeading} tabIndex={-1}>Bilan de ta tournée</h3>
        <KqTourVisualReceipt legs={selectedTour} tourId={initialTourId!} />
        <details><summary>Journal détaillé de cette tournée</summary><KqStaffTaskList snapshot={snapshot} tasks={selectedTour} title="Rendez-vous et résultats" /></details>
      </section> : initialTourId ? <p role="status">Ce bilan n’est plus dans les sorties récentes.</p> : null}
      {!selectedTour.some(task=>task.status==="running") ? tracker : null}
      {tours.length ? <details className={styles.register}><summary>Journal des sorties · {tours.length}</summary><KqStaffTaskList snapshot={snapshot} tasks={tours} title="Rendez-vous et résultats" /></details> : <div className={styles.emptyContacts}><p>Aucune tournée enregistrée.</p><button type="button" className={retro.sectionSign} disabled={disabled} onClick={prepareFromEmpty}>Préparer une tournée</button></div>}
      </> : null}
      {pane === "prepare" ? <section aria-label="Nouvelle tournée" className={styles.booking}>
        <h3>Préparer une tournée</h3>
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
        <h3>Contacts obtenus · {contacts.length}</h3>
        {contacts.length ? <>
          {cities.length > 1 ? <label className={styles.field}>Ville<select value={cityFilter} onChange={event => setCityFilter(event.target.value)}>
            <option value="">Toutes les villes</option>{cities.map(city => <option key={city}>{city}</option>)}
          </select></label> : null}
          <ul>{shown.map(shop => <li key={shop.id}><KqContactArt><strong>{shop.name}</strong><small>{shop.city} · jusqu’à {shop.capacityUnits / 10} g</small></KqContactArt>
            {onOpenContact ? <button className={retro.sectionSign} disabled={disabled} onClick={() => onOpenContact(shop.id)}>Proposer un lot</button>
              : <Link className={retro.sectionSign} prefetch={false} href={`/arene/placard?view=market&section=sales&contact=${encodeURIComponent(shop.id)}`}>Proposer un lot</Link>}
          </li>)}</ul>
        </> : <div className={styles.emptyContacts}><p>Pas encore de contact. Un rendez-vous réussi peut ouvrir ta première boutique.</p><button type="button" className={retro.sectionSign} disabled={disabled} onClick={prepareFromEmpty}>Préparer une tournée</button></div>}
      </section> : null}
    </> : null}
    <KqStaffOperationsConfirmation controller={controller} />
  </section>;
}
