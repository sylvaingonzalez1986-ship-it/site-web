import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { KqCommerceReceipt } from "@/lib/kanab-quest-commerce";
import { KqCommerceDesk } from "./KqCommerceDesk";

describe("Lot identity on restored commerce receipts", () => {
  function render(flowerId: string | undefined, units = 100) {
    const receipt: KqCommerceReceipt = { action: "sell", flowerId, units, cashAfterCents: 50000, remainingUnits: 0 };
    return renderToStaticMarkup(createElement(KqCommerceDesk, {
      onOpenShop: vi.fn(), mode: "sales", initialFlowerId: "selected-neighbour", initialReceipt: receipt,
    }));
  }
  it.each([undefined, "", "   "])("does not attribute an incomplete receipt to the selected neighbour (%s)", flowerId => {
    expect(render(flowerId)).not.toContain('data-guide-sale-confirmed="true"');
  });
  it("identifies the sold flower independently of the current selection", () => {
    const html = render("sold-flower");
    expect(html).toContain('data-guide-sale-confirmed="true"');
    expect(html).toContain('data-guide-flower-id="sold-flower"');
  });
  it("does not announce a sale without a positive confirmed quantity", () => {
    expect(render("sold-flower", 0)).not.toContain('data-guide-sale-confirmed="true"');
  });
});
