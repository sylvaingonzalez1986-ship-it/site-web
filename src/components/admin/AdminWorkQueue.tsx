"use client";

import { CreditCard, Package, Truck } from "lucide-react";
import { ADMIN_ORDER_QUEUES, type AdminOrderQueue } from "@/lib/admin-order-queue";
import styles from "./AdminWorkspace.module.css";

const icons = { prepare: Package, ship: Truck, "payment-review": CreditCard };

export function AdminWorkQueue({ counts, loading, unavailable, onOpen, onOrders, onRetry }: {
  counts: Record<AdminOrderQueue, number>;
  loading: boolean;
  unavailable: boolean;
  onOpen: (queue: AdminOrderQueue) => void;
  onOrders: () => void;
  onRetry: () => void;
}) {
  const hasWork = Object.values(counts).some((count) => count > 0);
  return (
    <section className="cartoon-border bg-cream p-6 md:p-8" aria-labelledby="admin-work-title" aria-busy={loading}>
      <div className={styles.panelHeader}>
        <div>
          <h2 id="admin-work-title" className="font-display text-3xl">À traiter</h2>
          <p>Les commandes qui demandent ton attention.</p>
        </div>
        <button type="button" className="btn-cartoon btn-secondary" onClick={onOrders}>
          Toutes les commandes
        </button>
      </div>
      {loading ? <p className="mt-4" role="status">Lecture des commandes…</p>
        : unavailable ? (
          <div className="mt-4">
            <p role="status">Impossible de vérifier les commandes pour le moment.</p>
            <button type="button" className="btn-cartoon btn-secondary mt-2" onClick={onRetry}>Réessayer</button>
          </div>
        ) : (
          <>
            {!hasWork && <p className="mt-4" role="status">Aucune commande ne demande d’action pour le moment.</p>}
            <ul className={styles.workQueues}>
              {ADMIN_ORDER_QUEUES.map(({ id, label, hint }) => {
                const Icon = icons[id];
                return (
                  <li key={id} className={styles.workQueue}>
                    <h3><Icon size={20} aria-hidden="true" /> {label}</h3>
                    <p className={styles.workCount}>{counts[id]}</p>
                    <p>{hint}</p>
                    {counts[id] > 0 && (
                      <button type="button" className="btn-cartoon btn-secondary" onClick={() => onOpen(id)}
                        aria-label={`Voir : ${label}`}>Voir les commandes</button>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
    </section>
  );
}
