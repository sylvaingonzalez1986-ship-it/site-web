import Link from "next/link";
import type { KqCommerceReceipt } from "@/lib/kanab-quest-commerce";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import styles from "./KqCommerceDesk.module.css";

// The recent journal is not a lifetime count. Keep the choice available even
// on the first sale, without labelling a replay or an old account as new.
export function KqSaleOutlook({ receipt }: { receipt: KqCommerceReceipt }) {
  if (receipt.action !== "sell" || !Number.isSafeInteger(receipt.netPayoutCents)
    || !Number.isSafeInteger(receipt.cashAfterCents) || !receipt.stockId
    || !Number.isSafeInteger(receipt.units) || Number(receipt.units) <= 0) return null;
  const returnToSales = "&from=market&fromSection=sales";
  const owing = receipt.remainingInvoiceCents;
  return <details className={styles.nextHarvest} data-commerce-outlook>
    <summary>Préparer la prochaine récolte</summary>
    {typeof owing === "number" && Number.isSafeInteger(owing) && owing > 0 && <p>Au moment de la vente, il restait {formatKqCash(owing)} de factures. Vérifie ton solde avant tout achat.</p>}
    <nav aria-label="Choisir la suite après la vente">
      <Link prefetch={false} href={"/arene/placard?view=workshop&catalog=equipment" + returnToSales}>
        <strong>Équiper la ferme</strong>
        <span>Compare les prix du matériel avant d’investir.</span>
      </Link>
      <Link prefetch={false} href={"/arene/placard?view=workshop&section=drying" + returnToSales}>
        <strong>Vérifier le Séchoir</strong>
        <span>As-tu assez de place sur les claies et les filets pour le prochain lot ?</span>
      </Link>
      <Link prefetch={false} href={"/arene/placard?view=arena" + returnToSales}>
        <strong>Viser le Jury</strong>
        <span>Vérifie les fleurs disponibles : il faut un trim validé et un affinage terminé.</span>
      </Link>
    </nav>
  </details>;
}
