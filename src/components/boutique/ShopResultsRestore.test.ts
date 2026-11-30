import { afterEach, describe, expect, it, vi } from "vitest";
import { parseShopOrigin, shopCardId, shopProductHref, shopResultsHref, type ShopOrigin } from "@/lib/shop-origin";
import { saveShopResults, ShopResultsRestore } from "./ShopResultsRestore";

vi.mock("react", () => ({ useEffect: (effect: () => void) => effect() }));
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const site = "https://shop.invalid";
const fixture = { entry: "fleur-a" };
const comparison = { source: "/cbd-pas-cher", origin: { surface: "comparison", selection: "by-price", ...fixture } } as const;
const nativeCases = [
  { source: "/boutique", origin: { surface: "market", selection: "all", ...fixture } },
  { source: "/boutique?culture=greenhouse", origin: { surface: "market", selection: "products", culture: "greenhouse", ...fixture } },
  { source: "/", origin: { surface: "home", selection: "featured", ...fixture } },
] satisfies ReadonlyArray<{ source: string; origin: ShopOrigin }>;

function mockNavigation(source: string, origin: ShopOrigin, readyState = "complete") {
  let controlTop = 280;
  let rowPresent = true;
  const scrollTable = { scrollLeft: 160, scrollTo: vi.fn() };
  const fallback = { closest: () => null, getBoundingClientRect: () => ({ top: 160 }), focus: vi.fn() };
  const events = new EventTarget();
  const format = {
    closest: (selector: string) => origin.surface === "comparison" && selector === "[data-shop-horizontal-scroll]" ? scrollTable : null,
    getBoundingClientRect: () => ({ top: controlTop }),
    getClientRects: () => [{}],
    focus: vi.fn(),
  };
  const title = { ...format, focus: vi.fn() };
  const controlName = origin.surface === "comparison" ? "title" : "format";
  const control = controlName === "title" ? title : format;
  const card = { querySelector: (selector: string) => selector === '[data-shop-product-control="format"]' ? format : title };
  const page = {
    location: new URL(source, site),
    history: {
      state: null as unknown,
      replaceState(state: unknown, _title: string, href: string) {
        page.history.state = state;
        page.location = new URL(href);
      },
    },
    scrollY: 100,
    innerHeight: 844,
    scrollBy: vi.fn(),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  const storage = new Map<string, string>();
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => setTimeout(callback, 1));
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  vi.stubGlobal("window", page);
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  const doc = {
    readyState,
    body: {},
    activeElement: control,
    getElementById: (id: string) => id === "prix-fleurs-title" ? fallback : rowPresent && id === shopCardId(origin) ? card : null,
    querySelector: () => null,
  };
  vi.stubGlobal("document", doc);

  const resume = saveShopResults(control as unknown as HTMLAnchorElement, origin, controlName);
  const productHref = shopProductHref("/boutique/fleurs-cbd/fleur-a", { ...origin, resume });
  const detailOrigin = parseShopOrigin(new URL(productHref, site).searchParams);
  const returnUrl = new URL(shopResultsHref(detailOrigin!), site);
  expect(returnUrl.searchParams.get("resume")).toBeTruthy();

  return {
    format, title, page, storage, returnUrl, events, scrollTable, fallback,
    removeRow() { rowPresent = false; },
    restore(fallbackHeadingId?: string) {
      controlTop = 480;
      ShopResultsRestore({ fallbackHeadingId });
      vi.runAllTimers();
    },
    finishLoading() {
      doc.readyState = "complete";
      events.dispatchEvent(new Event("pageshow"));
      // The browser can apply native scrolling after the event has fired.
      controlTop = 939;
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("shop return snapshots", () => {
  it.each(nativeCases)("restores the original control and offset after Back from $source", ({ source, origin }) => {
    const navigation = mockNavigation(source, origin);
    navigation.restore();
    expect(navigation.page.location.href).toBe(new URL(source, site).href);
    expect(navigation.format.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(navigation.page.scrollBy).toHaveBeenCalledWith({ top: 200, behavior: "instant" });
  });

  it.each(nativeCases)("restores the same snapshot on the explicit return from $source", ({ source, origin }) => {
    const navigation = mockNavigation(source, origin);
    navigation.page.location = navigation.returnUrl;
    navigation.page.history.state = null;
    navigation.restore();
    expect(navigation.format.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(navigation.page.scrollBy).toHaveBeenCalledWith({ top: 200, behavior: "instant" });
  });

  it("falls back to the title when another tab lacks the snapshot", () => {
    const navigation = mockNavigation("/", { surface: "home", selection: "featured", ...fixture });
    navigation.page.location = navigation.returnUrl;
    navigation.page.history.state = null;
    navigation.storage.clear();
    navigation.restore();
    expect(navigation.title.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(navigation.format.focus).not.toHaveBeenCalled();
  });

  it.each(["Back", "explicit return"])("restores the comparison horizontal offset with %s", method => {
    const navigation = mockNavigation(comparison.source, comparison.origin);
    if (method === "explicit return") {
      navigation.page.location = navigation.returnUrl;
      navigation.page.history.state = null;
    }
    navigation.scrollTable.scrollLeft = 0;
    navigation.restore("prix-fleurs-title");
    expect(navigation.scrollTable.scrollTo).toHaveBeenCalledExactlyOnceWith({ left: 160, behavior: "instant" });
    expect(navigation.page.scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 200, behavior: "instant" });
    expect(navigation.title.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("focuses the named flower in a shared comparison link without using a saved horizontal offset", () => {
    const navigation = mockNavigation(comparison.source, comparison.origin);
    navigation.page.location = navigation.returnUrl;
    navigation.page.history.state = null;
    navigation.storage.clear();
    navigation.restore("prix-fleurs-title");
    expect(navigation.title.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(navigation.scrollTable.scrollTo).not.toHaveBeenCalled();
  });

  it("focuses the comparison title when the original row is unavailable", () => {
    const navigation = mockNavigation(comparison.source, comparison.origin);
    navigation.page.location = navigation.returnUrl;
    navigation.page.history.state = null;
    navigation.removeRow();
    navigation.restore("prix-fleurs-title");
    expect(navigation.fallback.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(navigation.scrollTable.scrollTo).not.toHaveBeenCalled();
  });

  it("corrects the delayed browser scroll at the end of the initial document load", () => {
    const navigation = mockNavigation("/", { surface: "home", selection: "featured", ...fixture }, "interactive");
    navigation.restore();
    navigation.page.scrollBy.mockClear();
    navigation.finishLoading();
    vi.runAllTimers();

    expect(navigation.page.scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 659, behavior: "instant" });
  });

  it.each(["pointerdown", "wheel"])("cancels the delayed correction on %s", interaction => {
    const navigation = mockNavigation("/", { surface: "home", selection: "featured", ...fixture }, "interactive");
    navigation.restore();
    navigation.page.scrollBy.mockClear();
    if (interaction === "pointerdown") navigation.events.dispatchEvent(new Event(interaction));
    navigation.finishLoading();
    if (interaction === "wheel") navigation.events.dispatchEvent(new Event(interaction));
    vi.runAllTimers();

    expect(navigation.page.scrollBy).not.toHaveBeenCalled();
  });

  it("leaves scrolling alone when the document was already fully loaded", () => {
    const navigation = mockNavigation("/", { surface: "home", selection: "featured", ...fixture });
    navigation.restore();
    navigation.page.scrollBy.mockClear();
    navigation.finishLoading();
    vi.runAllTimers();

    expect(navigation.page.scrollBy).not.toHaveBeenCalled();
  });
});
