function previewAgeSecret(): string | undefined {
  if (process.env.VERCEL_ENV !== "preview") return undefined;
  const secret = process.env.LCB_STOREFRONT_PREVIEW_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : undefined;
}

export function isReadOnlyStorefrontPreview(): boolean {
  return Boolean(previewAgeSecret());
}

export function getAgeGateSecret(): string {
  const secret = previewAgeSecret() ?? process.env.ADMIN_SESSION_SECRET?.trim();
  if (!secret) throw new Error("Secret de vérification d’âge manquant.");
  return secret;
}
