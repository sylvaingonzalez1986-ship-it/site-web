"use client";

import { useState } from "react";
import { KQ_TOUR_HOTELS, quoteKqTour, type KqTourHotel } from "@/lib/kanab-quest-tour-quote";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { planKqStaffTour, type KqStaffSnapshot } from "@/lib/kanab-quest-staff";
import type { KqStaffConfirmationDraft } from "./KqStaffOperations";
import styles from "./KqStaffProspectingMap.module.css";

const hotels = Object.keys(KQ_TOUR_HOTELS) as KqTourHotel[];
const time = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;

export type KqTourPreviewProps = {
  cityId: string; baseChance: number; cashCents: number;
  initiallyOpen?: boolean;
  booking?: { snapshot: KqStaffSnapshot; employeeId: string | null; prepare: (draft: KqStaffConfirmationDraft) => void; disabled?: boolean };
};
export function KqTourQuotePreview({ cityId, baseChance, cashCents, booking, initiallyOpen = false }: KqTourPreviewProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const [appointments, setAppointments] = useState(2);
  const [hotel, setHotel] = useState<KqTourHotel>("budget");
  const selection = { cityId, appointments, hotel };
  const enabled = booking?.snapshot.context.tourBookingVersion === 1;
  const plan = enabled && booking ? planKqStaffTour(booking.snapshot, { ...selection, employeeId: booking.employeeId }) : null;
  const quote = plan?.quote ?? quoteKqTour({ ...selection, baseChance, budgetCents: Math.max(0, cashCents) });
  const date = (value: string) => new Date(value).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  function prepareTrip() {
    if (!booking || !plan || plan.blocked || booking.disabled) return;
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

  const laterVisits = quote.schedule.slice(1).flatMap(day => day.appointments);
  const laterChance = laterVisits[0]?.chance;

  return <details className={styles.tourQuote} open={open} onToggle={event => setOpen(event.currentTarget.open)} data-tour-quote>
    <summary>{enabled ? "Préparer une tournée avec rendez-vous" : "Simuler une tournée détaillée"}</summary>
    <div className={styles.tourBody}>
      <p className={styles.tourNote}>{enabled ? "Le trajet et les rendez-vous sont réservés au départ. La nuit ne consomme pas d’heures de travail." : "Simulation : aucun départ ni débit. La mission actuelle utilise encore son forfait."}</p>
      <label className={styles.tourControl}>Rendez-vous<select value={appointments} onChange={event => setAppointments(Number(event.target.value))}>
        {[1, 2, 3].map(count => <option key={count} value={count}>{count}</option>)}
      </select></label>
      {quote.nights ? <label className={styles.tourControl}>Catégorie d’hôtel<select value={hotel} onChange={event => setHotel(event.target.value as KqTourHotel)}>
        {hotels.map(key => <option key={key} value={key}>{KQ_TOUR_HOTELS[key].label} · {formatKqCash(KQ_TOUR_HOTELS[key].cents)}/nuit</option>)}
      </select></label> : null}
      <dl className={styles.tourCosts} aria-live="polite">
        <div><dt>Total estimé</dt><dd><strong>{formatKqCash(quote.totalCents)}</strong></dd></div>
        <div><dt>Transport · {quote.km} km</dt><dd>{formatKqCash(quote.transportCents)}</dd></div>
        <div><dt>Repas</dt><dd>{formatKqCash(quote.mealCents)}</dd></div>
        {quote.nights ? <div><dt>Hôtel · {quote.nights} nuit{quote.nights > 1 ? "s" : ""}</dt><dd>{formatKqCash(quote.hotelCents)}</dd></div> : null}
      </dl>
      {quote.missingCents ? <p role="status">Il manque {formatKqCash(quote.missingCents)} pour ce scénario.</p> : null}
      {laterChance !== undefined ? <p aria-live="polite">
        Avant la nuit : <strong>{quote.schedule[0].appointments[0]?.chance ?? baseChance} %</strong>. Après la nuit : <strong>{laterChance} %</strong> par rendez-vous.
      </p> : quote.nights ? <p>Après la nuit, il ne reste que le retour : un meilleur hôtel n’améliore aucun rendez-vous.</p> : null}
      <details>
        <summary>Déroulé et chances de réussite</summary>
        <p>Conduite prévue : {time(quote.driveMinutes)}. L’hôtel ne change que les rendez-vous après la nuit, sans garantir de contrat.</p>
        <ol className={styles.tourDays}>
          {quote.schedule.map((day, index) => <li key={index}><strong>Jour {index + 1} · {time(day.minutes)}</strong>
            <ul>{day.steps.map(step => <li key={step.label}>{step.label} · {time(step.minutes)}
              {step.appointment === undefined ? null : ` · ${day.appointments.find(visit => visit.number === step.appointment)?.chance} % de réussite`}</li>)}
              {day.breakMinutes ? <li>Pause repas · {time(day.breakMinutes)}</li> : null}</ul>
          </li>)}
        </ol>
      </details>
      {plan?.blocked && !quote.missingCents ? <p role="status">{plan.blocked}</p> : null}
      {plan ? <button className={styles.tourConfirm} type="button" disabled={booking?.disabled || !!plan.blocked} onClick={prepareTrip}>Vérifier et réserver</button> : null}
    </div>
  </details>;
}
