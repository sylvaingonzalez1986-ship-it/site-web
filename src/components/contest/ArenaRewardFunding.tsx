import { formatArenaRewardGrams as grams } from "@/lib/arena-reward-presentation";
import type { ArenaCustomerRewardPool } from "./ArenaCustomerRewards";

export function ArenaRewardFunding({ pool }: { pool: ArenaCustomerRewardPool }) {
  // Earlier snapshots do not establish a guaranteed minimum.
  if (!pool.funding) return null;
  const { base, carry, sales, adjustments, supplement } = pool.funding;
  return <p>
    <strong>{grams(base)} g minimum par saison</strong> + {grams(sales)} g de contributions sur les ventes
    {pool.carryPending ? " (report précédent en attente)" : carry > 0 ? ` + ${grams(carry)} g reportés` : ""}
    {adjustments !== 0 && ` ${adjustments < 0 ? "−" : "+"} ${grams(Math.abs(adjustments))} g d’ajustements`}
    {supplement > 0 && ` + ${grams(supplement)} g pour maintenir le minimum`}
    {" = "}<strong>{grams(pool.poolGrams)} g de dotation réelle</strong>. Les stocks virtuels de la ferme ne comptent pas.
  </p>;
}
