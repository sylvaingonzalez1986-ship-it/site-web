import { afterEach, describe, expect, it, vi } from "vitest";
import { getAgeGateSecret, isReadOnlyStorefrontPreview } from "./storefront-preview-mode";

const previewSecret = "preview-example-not-a-production-secret";
afterEach(() => vi.unstubAllEnvs());

describe("isolated storefront preview", () => {
  it.each(["production", "development", undefined])("ignores the preview secret in %s", env => {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("LCB_STOREFRONT_PREVIEW_SECRET", previewSecret);
    vi.stubEnv("ADMIN_SESSION_SECRET", "existing-signing-secret");
    expect(isReadOnlyStorefrontPreview()).toBe(false);
    expect(getAgeGateSecret()).toBe("existing-signing-secret");
  });

  it("uses the dedicated secret on an explicitly configured Vercel preview", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("LCB_STOREFRONT_PREVIEW_SECRET", previewSecret);
    vi.stubEnv("ADMIN_SESSION_SECRET", undefined);
    expect(isReadOnlyStorefrontPreview()).toBe(true);
    expect(getAgeGateSecret()).toBe(previewSecret);
  });

  it("fails closed if the preview secret is missing or too short", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("LCB_STOREFRONT_PREVIEW_SECRET", "too-short");
    vi.stubEnv("ADMIN_SESSION_SECRET", undefined);
    expect(isReadOnlyStorefrontPreview()).toBe(false);
    expect(() => getAgeGateSecret()).toThrow();
  });
});
