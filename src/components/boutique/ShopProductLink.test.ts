import { describe, expect, it, vi } from "vitest";
import { ShopProductLink } from "./ShopProductLink";
import type { ShopOrigin } from "@/lib/shop-origin";
const mocks = vi.hoisted(() => ({ push: vi.fn(), save: vi.fn() }));
vi.mock("react", () => ({ useRef: () => ({ current: {} }) }));
vi.mock("@/components/navigation/NavigationFeedback", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/components/navigation/NavigationLink", () => ({ default: () => null }));
vi.mock("./ShopResultsRestore", () => ({ saveShopResults: mocks.save }));
const origin: ShopOrigin = { surface: "market", selection: "products", entry: "example", culture: "indoor", filtersOpen: true };

describe("canonical storefront links", () => {
  it.each([undefined, "9e94d6b7-5be7-4a46-8890-b2f6d5bd98d3"])("keeps the canonical anchor and forwards navigation context (%s)", (resume) => {
    mocks.push.mockClear(); mocks.save.mockReturnValue(resume);
    const href = "/boutique/fleurs-cbd/example#avis-degustation";
    const link = ShopProductLink({ href, origin, control: "reviews" });
    expect(link.props.href).toBe(href);
    const preventDefault = vi.fn();
    link.props.onNavigate({ preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    const destination = new URL(mocks.push.mock.calls[0][0], "https://www.leschanvriersbretons.com");
    expect(destination.pathname).toBe("/boutique/fleurs-cbd/example");
    expect(destination.hash).toBe("#avis-degustation");
    expect(destination.searchParams.get("culture")).toBe("indoor");
    expect(destination.searchParams.get("depuis")).toBe("marche");
    expect(destination.searchParams.get("resume")).toBe(resume ?? null);
  });
  it("retains a prior resume without overwriting it when moving through sibling products", () => {
    mocks.push.mockClear(); mocks.save.mockClear();
    const resume = "9e94d6b7-5be7-4a46-8890-b2f6d5bd98d3";
    const link = ShopProductLink({ href: "/boutique/fleurs-cbd/second", origin: { ...origin, resume } });
    link.props.onNavigate({ preventDefault: vi.fn() });
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.push.mock.calls[0][0]).toContain("resume="+resume);
  });
});
