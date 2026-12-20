import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import BoutiqueLayout from "./layout";
import CategoryLoading from "./[category]/loading";
import ProductLoading from "./[category]/[slug]/loading";

vi.mock("@/components/navigation/NavigationFeedback", () => ({
  NavigationPending: () => null,
}));

function render(child: ReactNode) {
  return renderToStaticMarkup(createElement(BoutiqueLayout, null, child));
}

describe("shared storefront loading frame", () => {
  it.each([CategoryLoading, ProductLoading])("keeps the same shell around loading and real content", Loading => {
    const loading = render(createElement(Loading));
    const loaded = render(createElement("h1", null, "Fleurs"));
    expect(loading.split(">")[0]).toBe(loaded.split(">")[0]);
    expect(loading).toContain("data-storefront-frame");
    expect(loaded).toContain("<h1>Fleurs</h1>");
    expect(loading).not.toContain("<h1");
  });

  it("uses the same mobile grid and photo proportions as the loaded pages", () => {
    expect(render(createElement(CategoryLoading))).toContain("grid-cols-2");
    expect(render(createElement(ProductLoading))).toContain("aspect-[4/3]");
  });
});
