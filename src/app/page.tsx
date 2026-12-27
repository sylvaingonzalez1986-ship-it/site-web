import type { Metadata } from "next";
import { HomeEditorialExperience } from "@/components/home/HomeEditorialExperience";
import { readPublicStoreByBackend } from "@/lib/data-backend";
import { getCurrentProductRotationDay } from "@/lib/product-rotation-server";
import { isKqGameOpen } from "@/lib/kanab-quest-player-access";

import { hasOpenHomeRewardSeason } from "@/lib/supabase/home-reward-season";

const homeSeoTitle = "Les Chanvriers Bretons | Producteur de CBD en Bretagne";
const homeSeoDescription =
  "En Ille-et-Vilaine, Les Chanvriers Bretons cultivent du chanvre CBD et sélectionnent les fleurs de producteurs français. Commandes expédiées de Bretagne.";

export const metadata: Metadata = {
  title: { absolute: homeSeoTitle },
  description: homeSeoDescription,
  alternates: {
    canonical: "https://www.leschanvriersbretons.com",
  },
  openGraph: {
    title: homeSeoTitle,
    description: homeSeoDescription,
    url: "https://www.leschanvriersbretons.com",
  },
  twitter: {
    card: "summary_large_image",
    title: homeSeoTitle,
    description: homeSeoDescription,
    images: ["/og-default.png"],
  },
};

export default async function HomePage() {
  const [store, rotationDay, seasonPrizesOpen] = await Promise.all([
    readPublicStoreByBackend(),
    getCurrentProductRotationDay(),
    hasOpenHomeRewardSeason(),
  ]);

  return <HomeEditorialExperience initialStore={store} rotationDay={rotationDay}
    gameOpen={isKqGameOpen()} seasonPrizesOpen={seasonPrizesOpen} />;
}
