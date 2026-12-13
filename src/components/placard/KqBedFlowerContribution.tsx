import type { KqBedFlowerProfile } from "@/lib/kq-bed-flower-profile";

/** Only render a measured, server-attributed contribution. Missing isn't zero. */
export function KqBedFlowerContribution({ profile }: { profile?: KqBedFlowerProfile }) {
  if (!profile) return null;
  const gains = [
    profile.terpenes > 0 && `+${profile.terpenes} pts de terpènes`,
    profile.cannabinoids > 0 && `+${profile.cannabinoids} pts de cannabinoïdes`,
  ].filter(Boolean).join(" · ");
  return <p data-kq-bed-flower-contribution>
    <strong>Apport du bac</strong> · {gains ? <>{gains}<br /><small>Indices de jeu avant séchage</small></> : "Aucun bonus sur ce lot."}
  </p>;
}
