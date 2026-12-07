import type { CmsOrder } from "@/types/store";

export type AdminOrderEdit = Partial<Pick<CmsOrder, "status" | "trackingNumber">>;

export function getAdminOrderPatch(
  saved: Pick<CmsOrder, "status" | "trackingNumber">,
  edit: AdminOrderEdit,
): AdminOrderEdit {
  const patch: AdminOrderEdit = {};
  if (edit.status !== undefined && edit.status !== saved.status) patch.status = edit.status;
  if (edit.trackingNumber !== undefined && edit.trackingNumber.trim() !== (saved.trackingNumber ?? "")) {
    patch.trackingNumber = edit.trackingNumber.trim();
  }
  return patch;
}
