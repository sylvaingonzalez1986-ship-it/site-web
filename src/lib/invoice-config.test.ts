import { describe, expect, it } from "vitest";
import { INVOICE_CUSTOMER_THANK_YOU } from "@/lib/invoice-config";

describe("invoice customer thank-you", () => {
  it("thanks the customer and highlights the small producers behind the order", () => {
    expect(INVOICE_CUSTOMER_THANK_YOU.title).toBe("MERCI DE SOUTENIR NOS PRODUCTEURS");
    expect(INVOICE_CUSTOMER_THANK_YOU.body).toContain("petits producteurs passionnés");
    expect(INVOICE_CUSTOMER_THANK_YOU.body).toContain("savoir-faire");
    expect(INVOICE_CUSTOMER_THANK_YOU.body).toContain("aventure humaine");
    expect(INVOICE_CUSTOMER_THANK_YOU.body).not.toContain("humaine et locale");
  });
});
