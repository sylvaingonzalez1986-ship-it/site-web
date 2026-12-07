import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { isAdminContestVisible, resolveAdminView, writeAdminViewQuery } from "@/lib/admin-view";
import { isCurrentRequestAdminAuthorized } from "@/lib/admin-guard";

export const metadata: Metadata = {
  title: "Admin",
  description: "Edition des textes et des produits de la boutique.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ rubrique?: string | string[]; file?: string | string[] }>;
}) {
  const [params, isAuthorized] = await Promise.all([searchParams, isCurrentRequestAdminAuthorized()]);
  const showContest = isAdminContestVisible();
  const view = resolveAdminView(params.rubrique, params.file, showContest);
  if (!isAuthorized) {
    redirect(`/admin/login?next=${encodeURIComponent("/admin" + writeAdminViewQuery(view))}`);
  }

  return <AdminPanel initialView={view} showContest={showContest} />;
}
