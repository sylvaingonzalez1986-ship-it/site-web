"use client";

import { useRef, type ComponentProps } from "react";
import Link from "@/components/navigation/NavigationLink";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { shopProductHref, type ShopOrigin } from "@/lib/shop-origin";
import { saveShopResults, type ShopProductControl } from "./ShopResultsRestore";

type ShopProductLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate" | "ref"> & {
  href: string;
  origin?: ShopOrigin;
  control?: ShopProductControl;
};

export function ShopProductLink({ href, origin, control, ...props }: ShopProductLinkProps) {
  const ref = useRef<HTMLAnchorElement>(null);
  const router = useRouter();

  return <Link {...props} ref={ref} href={href} data-shop-product-control={control}
    onNavigate={event => {
      if (!origin || !ref.current) return;
      // Keep the indexable anchor clean; only actual client navigation carries return state.
      const resume = control ? saveShopResults(ref.current, origin, control) : undefined;
      event.preventDefault();
      router.push(shopProductHref(href, { ...origin, ...(resume ? { resume } : {}) }));
    }} />;
}
