import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isKqMaintenanceAdminRequest } from "@/lib/kanab-quest-player-request-access";
import { KanabQuestMaintenance } from "@/components/contest/KanabQuestMaintenance";
import { isKqMaintenanceEnabled, isKqMaintenancePlayEntry } from "@/lib/kq-maintenance";
import { ContestArenaPage, type ContestArenaPageProps } from "@/components/contest/ContestArenaPage";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "L’Arène – Kanab Quest et carnet de dégustation",
  description:
    "Entre dans le Quartier de Kanab Quest, retrouve tes dégustations dans le Carnet et consulte les classements de la communauté.",
  alternates: { canonical: "/arene" },
  robots: { index: false, follow: false },
};

export default async function ArenaPage({ searchParams }: Pick<ContestArenaPageProps, "searchParams">) {
  if (isKqMaintenanceEnabled() && isKqMaintenancePlayEntry(await searchParams)) {
    if (await isKqMaintenanceAdminRequest()) redirect("/arene/placard");
    return <KanabQuestMaintenance />;
  }
  return <ContestArenaPage searchParams={searchParams} />;
}
