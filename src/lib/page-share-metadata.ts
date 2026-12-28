import type { Metadata } from "next";

/** Pages without bespoke artwork still need their own preview on both networks.
 * Next replaces nested metadata objects when a route defines its own fields.
 */
export function pageShareMetadata({
  title, description, url, type = "website",
}: {
  title: string;
  description: string;
  url: string;
  type?: "website" | "article";
}): Pick<Metadata, "openGraph" | "twitter"> {
  const image = "/og-default.png";
  return {
    openGraph: {
      type,
      title,
      description,
      url,
      siteName: "Les Chanvriers Bretons",
      locale: "fr_FR",
      images: [{ url: image, width: 1200, height: 630, alt: "Les Chanvriers Bretons" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
