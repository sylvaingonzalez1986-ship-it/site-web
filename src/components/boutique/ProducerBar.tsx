"use client";

import { useMemo } from "react";
import type { ShopCardOrigin } from "@/components/ProductCard";
import { ProducerTcgShowcase } from "@/components/boutique/ProducerTcgShowcase";
import type { Product } from "@/data/products";
import type { PublicContestProductTastingSummary } from "@/lib/contest-public-api";
import { isPrintfulProduct } from "@/lib/boutique-helpers";
import { isOwnProduct } from "@/lib/own-producer";
import { rotateProductsForDay } from "@/lib/product-rotation";
import type { Producer } from "@/types/store";

type ProducerBarProps = {
  producers: Producer[];
  products: Product[];
  rotationDay: number;
  addButtonLabel: string;
  lowStockThresholdGrams: number;
  producerPartnerLabel: string;
  producerWebsiteLabel: string;
  tastingSummariesByProductId: Record<string, PublicContestProductTastingSummary>;
  ownProducer: Producer;
  ownProducerLabel: string;
  origin: ShopCardOrigin;
  selectedProducerId: string | null;
  onSelectProducer: (producerId: string | null) => void;
};

export function ProducerBar({
  producers,
  products,
  rotationDay,
  addButtonLabel,
  lowStockThresholdGrams,
  producerPartnerLabel,
  producerWebsiteLabel,
  tastingSummariesByProductId,
  ownProducer,
  ownProducerLabel,
  origin,
  selectedProducerId,
  onSelectProducer,
}: ProducerBarProps) {
  const groups = useMemo(() => {
    const grouped = new Map<string, Product[]>();
    for (const product of products) {
      if (isPrintfulProduct(product)) continue;
      const id = isOwnProduct(product) ? ownProducer.id : product.producerId;
      if (!id) continue;
      const list = grouped.get(id) ?? [];
      list.push(product);
      grouped.set(id, list);
    }
    if (!origin.priceSort) {
      for (const [id, list] of grouped) {
        grouped.set(id, rotateProductsForDay(list, rotationDay, `producer:${id}`));
      }
    }
    return grouped;
  }, [ownProducer.id, products, rotationDay, origin.priceSort]);
  const producersWithProducts = [ownProducer, ...producers.filter(producer => producer.id !== ownProducer.id)]
    .filter(producer => groups.has(producer.id));

  if (producersWithProducts.length === 0) {
    return null;
  }

  return (
    <div id="producteurs" className="mt-8 scroll-mt-28">
      <ProducerTcgShowcase
        origin={origin}
        selectedProducerId={selectedProducerId}
        onSelectProducer={onSelectProducer}
        producers={producersWithProducts}
        productsByProducerId={groups}
        addButtonLabel={addButtonLabel}
        lowStockThresholdGrams={lowStockThresholdGrams}
        producerPartnerLabel={selectedProducerId === ownProducer.id ? ownProducerLabel : producerPartnerLabel}
        producerWebsiteLabel={producerWebsiteLabel}
        tastingSummariesByProductId={tastingSummariesByProductId}
      />
    </div>
  );
}
