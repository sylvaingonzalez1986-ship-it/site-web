import type { AdminStoreRevision } from "@/types/store";

export const ADMIN_STORE_STALE_MESSAGE =
  "Le catalogue ou le stock a changé depuis l’ouverture de cet écran. Rien n’a été enregistré et tes modifications restent à l’écran. Reprends les données à jour avant de les reporter.";

function isVersion(value: unknown): value is string {
  return typeof value === "string" && value.length < 48 &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value));
}

export function isAdminStoreRevision(input: unknown): input is AdminStoreRevision {
  if (!input || typeof input !== "object") return false;
  const { store, products } = input as Partial<AdminStoreRevision>;
  if (!isVersion(store) || !products || typeof products !== "object" || Array.isArray(products)) return false;
  return Object.values(products).every(isVersion);
}
