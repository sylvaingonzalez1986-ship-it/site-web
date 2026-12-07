import { ADMIN_ORDER_QUEUES, type AdminOrderQueue } from "@/lib/admin-order-queue";

export const ADMIN_TABS = [
  "a-traiter", "commandes", "ventes", "soutiens", "clients", "parrainage", "missions",
  "promos", "loterie", "newsletter", "printful", "concours", "jeu", "produits",
  "copains", "blog", "blog_comments", "pages", "textes",
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];
export type AdminView = { tab: AdminTab; queue: AdminOrderQueue | null };

const defaultView: AdminView = { tab: "a-traiter", queue: null };

export function resolveAdminView(
  tabValue: unknown,
  queueValue: unknown,
  showContest: boolean,
): AdminView {
  const tab = ADMIN_TABS.find((value) => value === tabValue);
  if (!tab || (!showContest && (tab === "concours" || tab === "jeu"))) return defaultView;
  const queue = tab === "commandes" ? ADMIN_ORDER_QUEUES.find(({ id }) => id === queueValue)?.id ?? null : null;
  return { tab, queue };
}

export function readAdminView(search: string, showContest: boolean): AdminView {
  const params = new URLSearchParams(search);
  const tabs = params.getAll("rubrique");
  const queues = params.getAll("file");
  return resolveAdminView(tabs.length === 1 ? tabs[0] : null, queues.length === 1 ? queues[0] : null, showContest);
}

export function writeAdminViewQuery({ tab, queue }: AdminView): string {
  const params = new URLSearchParams();
  if (tab !== "a-traiter") params.set("rubrique", tab);
  if (tab === "commandes" && queue) params.set("file", queue);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function isAdminContestVisible(): boolean {
  const enabled = (raw: string | undefined) => ["1", "true", "on", "yes"].includes(raw?.trim().toLowerCase() ?? "");
  return enabled(process.env.NEXT_PUBLIC_CONTEST_FEATURE_ENABLED)
    && (process.env.NODE_ENV !== "production" || enabled(process.env.NEXT_PUBLIC_CONTEST_FEATURE_ALLOW_PRODUCTION));
}
