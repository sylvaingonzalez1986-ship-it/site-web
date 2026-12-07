import type { BeforeSend } from "@vercel/analytics/next";

export const protectVercelAnalyticsUrls: BeforeSend = (event) => {
  try {
    const url = new URL(event.url);
    if (url.pathname === "/newsletter" || url.pathname.startsWith("/newsletter/")) return null;
    if (/^\/arene\/placard\/?$/.test(url.pathname)) {
      url.search = "";
      url.hash = "";
      return { ...event, url: url.href };
    }
    if (!url.searchParams.has("resume")) return event;

    url.searchParams.delete("resume");
    return { ...event, url: url.href };
  } catch {
    return null;
  }
};
