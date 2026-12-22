export function normalizeAnalysisUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith("/")) {
      const origin = "https://analysis.invalid";
      return new URL(trimmed, origin).origin === origin ? trimmed : null;
    }
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

// This PDF identifies an RNA sample from September 2025 but does not let the
// buyer verify a link to the current lot. Retain the source without promoting
// it as proof for the product being sold. A replacement PDF is not blocked.
const SOUR_RNA_UNRECONCILED_PDF =
  "https://eyowwwpdmfrulhkpvlnf.supabase.co/storage/v1/object/public/product-analyses/e3a728b0-c5c3-48a5-969c-7b8b3d07c40f.pdf";

export function getProductAnalysisPublication(product: { id: string; analysisPdf?: string }) {
  const url = normalizeAnalysisUrl(product.analysisPdf);
  const matchUnverified = Boolean(url && product.id === "product-1773870065552" &&
    url.split(/[?#]/, 1)[0] === SOUR_RNA_UNRECONCILED_PDF);
  return { url, matchUnverified };
}
