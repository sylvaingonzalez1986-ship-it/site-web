import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MonthlyDrawDemo } from "./MonthlyDrawDemo";

export const metadata: Metadata = {
  title: "Démonstration locale du tirage mensuel",
  robots: { index: false, follow: false },
};

export default function MonthlyDrawDemoPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MonthlyDrawDemo />;
}
