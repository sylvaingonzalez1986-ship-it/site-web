import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { KqNotebookLearning } from "@/components/contest/KqNotebookLearning";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { isContestNotebookEnabledServer } from "@/lib/contest-notebook-access";
import { KQ_NOTEBOOK_LEARNING_ROUTE } from "@/lib/kq-notebook-learning";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Apprendre avec le Carnet — Kanab Quest",
  description: "Des exercices fictifs pour découvrir le vocabulaire du Carnet.",
  robots: { index: false, follow: false },
};

export default async function NotebookLearningPage() {
  const identity = await getCurrentCustomerSessionByBackend("identity");
  if (!identity) redirect(`/compte/connexion?next=${encodeURIComponent(KQ_NOTEBOOK_LEARNING_ROUTE)}`);
  if (!await isKqPlayerIdentityEnabled(identity)) notFound();
  return <KqNotebookLearning key={identity.customerId} ownerId={identity.customerId} practiceAvailable={isContestNotebookEnabledServer()}/>;
}
