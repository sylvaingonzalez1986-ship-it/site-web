import { pageShareMetadata } from "@/lib/page-share-metadata";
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
  ...pageShareMetadata({
    title: homeSeoTitle,
    description: homeSeoDescription,
    url: "https://www.leschanvriersbretons.com",
  }),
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
