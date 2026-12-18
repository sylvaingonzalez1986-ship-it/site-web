import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/site-url";

const BASE_URL = getSiteUrl();

export const metadata: Metadata = {
  title: "Journal du CBD : guides et producteurs",
  description:
    "Origine, analyses, prix et culture du chanvre : les guides et actualités des Chanvriers Bretons et de leurs producteurs partenaires.",
  alternates: {
    canonical: `${BASE_URL}/blog`,
  },
};

export default function BlogLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
