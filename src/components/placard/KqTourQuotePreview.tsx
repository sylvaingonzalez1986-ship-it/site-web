"use client";

import { useId, useState } from "react";
import { CalendarCheck, Car, ChevronRight, Hotel, Moon, RotateCcw, Utensils } from "lucide-react";
import { KQ_TOUR_HOTELS, KQ_TOUR_RULES, kqTourStepsWithBreak, quoteKqTour, type KqTourHotel } from "@/lib/kanab-quest-tour-quote";
import { getKqTourBudgetAlternative, limitKqTourEnvelope, type KqTourSelection } from "@/lib/kanab-quest-tour-budget";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { planKqStaffTour, type KqStaffSnapshot } from "@/lib/kanab-quest-staff";
import { KQ_STAFF_CITIES } from "@/lib/kanab-quest-prospecting";
import type { KqStaffConfirmationDraft } from "./KqStaffOperations";
import styles from "./KqTourPlanner.module.css";

const hotels = Object.keys(KQ_TOUR_HOTELS) as KqTourHotel[];
const time = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
const date = (value: string) => new Date(value).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const stepStyles = {
  outbound: { Icon: Car, name: "Aller" },
  return: { Icon: RotateCcw, name: "Retour" },
  meal: { Icon: Utensils, name: "Repas" },
  appointment: { Icon: CalendarCheck, name: "RDV" },
} as const;

export type KqTourPreviewProps = {
  cityId: string; baseChance: number; cashCents: number;
  onCityChange?: (cityId: string) => void;
  initiallyOpen?: boolean;
  booking?: { snapshot: KqStaffSnapshot; employeeId: string | null; prepare: (draft: KqStaffConfirmationDraft) => void; disabled?: boolean };
};
export function KqTourQuotePreview({ cityId, baseChance, cashCents, booking, onCityChange, initiallyOpen = false }: KqTourPreviewProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const [appointments, setAppointments] = useState(2);
  const [hotel, setHotel] = useState<KqTourHotel>("budget");
  const [draftEnvelope, setDraftEnvelope] = useState<number | null>(null);
  const budgetId = useId();
  const selection = { cityId, appointments, hotel };
  const enabled = booking?.snapshot.context.tourBookingVersion === 1;
  const disabled = !!booking?.disabled;
  const { maxCents, envelopeCents } = limitKqTourEnvelope(cashCents, draftEnvelope);
  const plan = enabled && booking ? planKqStaffTour(booking.snapshot, { ...selection, employeeId: booking.employeeId }) : null;
  const quote = plan?.quote ?? quoteKqTour({ ...selection, baseChance, budgetCents: maxCents });
  const firstLaterVisit = quote.schedule.slice(1).flatMap(day => day.appointments)[0];
  const missing = Math.max(0, quote.totalCents - envelopeCents);
  const remaining = Math.max(0, envelopeCents - quote.totalCents);
  const adjustment = missing && open ? getKqTourBudgetAlternative(selection, quote, envelopeCents, choice => {
    if (choice.cityId !== cityId && !onCityChange) return null;
    if (enabled && booking) {
      const offer = planKqStaffTour(booking.snapshot, { ...choice, employeeId: booking.employeeId });
      return offer.blocked ? null : offer.quote;
    }
    return quoteKqTour({ ...choice, budgetCents: maxCents, baseChance });
  }) : null;
  const suggested = adjustment?.selection;
  const suggestionParts = suggested ? [
    ...(suggested.cityId !== cityId ? [KQ_STAFF_CITIES.find(city => city.id === suggested.cityId)?.name] : []),
    ...(suggested.appointments !== appointments ? [`${suggested.appointments} RDV`] : []),
    ...(suggested.hotel !== hotel && adjustment?.quote.nights ? [`Hôtel ${KQ_TOUR_HOTELS[suggested.hotel].label.toLocaleLowerCase("fr")}`] : []),
  ].filter(Boolean) : [];
  function applySuggestion(choice: KqTourSelection) {
    if (disabled) return;
    if (choice.cityId !== cityId) onCityChange?.(choice.cityId);
    setAppointments(choice.appointments);
    setHotel(choice.hotel);
  }
  function prepareTrip() {
    if (!booking || !plan || plan.blocked || disabled || missing > 0) return;
    booking.prepare({
      title: `Confirmer la tournée à ${quote.city.name}`,
      description: "Le budget est débité une seule fois, à la réservation. Les heures de chaque jour sont réservées. Aucun contrat n’est garanti.",
      rows: [
        ["Destination", quote.city.name],
        ["Prospection assurée par", booking.employeeId === null ? "Toi" : booking.snapshot.state.employees.find(person => person.id === booking.employeeId)?.name ?? "Salarié"],
        ["Rendez-vous", String(appointments)],
        ...plan.legs.map((leg): [string, string] => [`Jour ${leg.day} · ${leg.hours.toLocaleString("fr-FR")} h réservées`, `${date(leg.startedAt)} → ${date(leg.completesAt)}`]),
        ["Transport", formatKqCash(quote.transportCents)], ["Repas", formatKqCash(quote.mealCents)],
        ...(quote.hotel ? [["Hôtel", `${KQ_TOUR_HOTELS[quote.hotel].label} · ${quote.nights} nuit(s) · ${formatKqCash(quote.hotelCents)}`] as [string, string]] : []),
        ["Total à payer", formatKqCash(quote.totalCents)],
      ],
      command: { action: "book-tour", ...selection, employeeId: booking.employeeId, expectedDay: booking.snapshot.calendar.day, expectedCostCents: quote.totalCents },
      debitCents: quote.totalCents,
      confirmLabel: "Payer et réserver la tournée",
    });
  }
  const segments = [
    { key: "transport", label: "Transport", cents: quote.transportCents, Icon: Car },
    { key: "meals", label: "Repas", cents: quote.mealCents, Icon: Utensils },
    { key: "hotel", label: "Hôtel", cents: quote.hotelCents, Icon: Hotel },
  ].filter(item => item.cents > 0);
  const scale = Math.max(1, envelopeCents, quote.totalCents);
  const baseLater = quote.schedule.flatMap(day => day.appointments)[0]?.chance ?? baseChance;
  const duration = time(quote.schedule.reduce((sum, day) => sum + day.minutes, 0));
  return <details className={styles.planner} open={open} onToggle={event => setOpen(event.currentTarget.open)} data-tour-quote>
    <summary>{enabled ? initiallyOpen ? "Rendez-vous et budget" : "Préparer une tournée avec rendez-vous" : "Simuler une tournée détaillée"}</summary>
    <div className={styles.body}>
      {!enabled ? <p className={styles.note}>Simulation sans débit. La sortie simple garde son forfait.</p> : null}
      <fieldset className={styles.choice} data-tour-meetings>
        <legend>Rendez-vous</legend>
        <div className={styles.meetings}>{[1, 2, 3].map(count => <button type="button" className={styles.plate} key={count}
          aria-label={`${count} rendez-vous`} aria-pressed={appointments === count} data-tour-choice={count} disabled={disabled}
          onClick={() => setAppointments(count)}><CalendarCheck size={16} aria-hidden="true" /><strong>{count}</strong></button>)}</div>
      </fieldset>
      {quote.nights ? <fieldset className={styles.choice} data-tour-hotels>
        <legend>Hôtel · {quote.nights} nuit{quote.nights > 1 ? "s" : ""}</legend>
        <div className={styles.hotels}>{hotels.map((key, index) => {
          const points = Math.max(0, Math.min(KQ_TOUR_RULES.maxChance, baseLater + KQ_TOUR_HOTELS[key].points) - baseLater);
          return <button className={styles.plate} type="button" key={key} aria-pressed={hotel === key} data-tour-hotel={key} disabled={disabled}
            onClick={() => setHotel(key)}>
            <span className={styles.hotelArt} style={{ backgroundPositionX: `${index * 50}%` }} aria-hidden="true" />
            <strong>{KQ_TOUR_HOTELS[key].label}</strong>
            <span>{formatKqCash(KQ_TOUR_HOTELS[key].cents)}/nuit</span>
            {firstLaterVisit ? <small>{points ? `+${points} pt${points > 1 ? "s" : ""} aux RDV après la nuit` : "Sans bonus"}</small> : null}
          </button>;
        })}</div>
        {!firstLaterVisit ? <p className={styles.note}>Il ne reste que le retour après la nuit. Payer plus n’apporte aucun bonus.</p> : null}
      </fieldset> : null}
      <section className={styles.budget} aria-label="Budget de la tournée" data-tour-budget>
        <label htmlFor={budgetId}><strong>Budget max</strong><output>{formatKqCash(envelopeCents)}</output></label>
        <input id={budgetId} type="range" min={0} max={Math.ceil(maxCents / 100)} step={1} value={Math.ceil(envelopeCents / 100)}
          disabled={disabled || maxCents <= 0} aria-valuetext={formatKqCash(envelopeCents)}
          onChange={event => setDraftEnvelope(Math.min(maxCents, Number(event.currentTarget.value) * 100))} />
        <div className={styles.allocation} aria-hidden="true">
          {segments.map(({ key, cents }) => <span key={key} data-kind={key} style={{ width: `${100 * cents / scale}%` }} />)}
          {missing ? <i style={{ left: `${100 * envelopeCents / scale}%` }} /> : null}
        </div>
        <ul className={styles.breakdown} aria-label="Répartition de la dépense">
          {segments.map(({ key, label, cents, Icon }) => <li key={key} data-kind={key}><Icon size={15} aria-hidden="true" /><span>{label}</span> <strong>{formatKqCash(cents)}</strong></li>)}
        </ul>
        <p data-tour-budget-status className={missing ? styles.overBudget : styles.note} aria-live="polite">
          {missing ? `Dépasse l’enveloppe de ${formatKqCash(missing)}.` : `${formatKqCash(remaining)} de marge sur l’enveloppe.`}
          {" "}Aucun débit avant confirmation.
        </p>
        {suggested && adjustment && suggestionParts.length ? <button className={styles.plate} type="button" data-tour-suggestion disabled={disabled}
          onClick={() => applySuggestion(suggested)}>
          {suggestionParts.join(" · ")} · {formatKqCash(adjustment.quote.totalCents)} <ChevronRight size={15} aria-hidden="true" />
        </button> : missing ? <small>Essaie une autre destination ou augmente ton enveloppe si ta caisse le permet.</small> : null}
      </section>
      <section className={styles.itinerary} aria-label="Aperçu de la tournée" data-tour-timeline>
        {quote.schedule.map((day, index) => <div key={index} className={styles.day}>
          <div className={styles.dayTitle}><strong>Jour {index + 1}</strong><span>{time(day.minutes)}</span></div>
          <ol>{kqTourStepsWithBreak(day.steps, day.breakMinutes).map(step => {
            const { Icon, name } = stepStyles[step.kind ?? "appointment"];
            const chance = day.appointments.find(visit => visit.number === step.appointment)?.chance;
            return <li key={step.label} title={`${step.label} · ${time(step.minutes)}`}>
              <Icon size={19} aria-hidden="true" />
              <span>{name}{step.appointment ? ` ${step.appointment}` : ""}</span>
              {chance !== undefined ? <strong aria-label={`${chance} % de réussite`}>{chance} %</strong> : null}
            </li>;
          })}</ol>
          {index < quote.nights ? <p className={styles.night}><Moon size={14} aria-hidden="true" />
            Nuit à l’hôtel{quote.schedule[index + 1].steps.every(step => step.kind === "return") ? " · retour seulement le lendemain" : ""}
          </p> : null}
        </div>)}
      </section>
      {plan?.blocked && !quote.missingCents ? <p className={styles.overBudget} role="status">{plan.blocked}</p> : null}
      <div className={styles.total} data-tour-total>
        <div><small>Total estimé</small><strong>{formatKqCash(quote.totalCents)}</strong><small>{quote.nights ? `${quote.schedule.length} jours · ` : ""}{duration}{quote.nights ? " hors nuit" : ""}</small></div>
        {plan ? <button className={styles.plate} type="button" disabled={disabled || !!plan.blocked || missing > 0} onClick={prepareTrip}>Vérifier et réserver</button> : null}
      </div>
      <details className={styles.details}>
        <summary>Détail des horaires et du trajet</summary>
        <p>Transport : {quote.km} km, {time(quote.driveMinutes)} de conduite. Une réservation n’assure pas de contrat.</p>
        {quote.schedule.map((day, index) => <div key={index}>
          <strong>Jour {index + 1} · {time(day.minutes)}</strong>
          <ul>{(plan?.legs[index]?.steps ?? kqTourStepsWithBreak(day.steps, day.breakMinutes)).map(step => <li key={step.label}>
            {step.label} · {time(step.minutes)}{"startedAt" in step && "completesAt" in step
              ? ` · ${date(String(step.startedAt))} → ${date(String(step.completesAt))}` : ""}
          </li>)}</ul>
        </div>)}
      </details>
    </div>
  </details>;
}
