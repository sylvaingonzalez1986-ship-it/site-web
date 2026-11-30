"use client";

import type { ShopCardOrigin } from "@/components/ProductCard";
import { ProducerCarousel } from "@/components/boutique/ProducerCarousel";
import { ProducerTcgCard } from "@/components/boutique/ProducerTcgCard";
import { ProducerTcgModal } from "@/components/boutique/ProducerTcgModal";
import type { Product } from "@/data/products";
import type { PublicContestProductTastingSummary } from "@/lib/contest-public-api";
import type { Producer } from "@/types/store";

type ProducerTcgShowcaseProps = {
  producers: Producer[];
  productsByProducerId: Map<string, Product[]>;
  addButtonLabel: string;
  lowStockThresholdGrams: number;
  producerPartnerLabel: string;
  producerWebsiteLabel: string;
  tastingSummariesByProductId?: Record<string, PublicContestProductTastingSummary>;
  className?: string;
  origin: ShopCardOrigin;
  selectedProducerId: string | null;
  onSelectProducer: (producerId: string | null) => void;
};

export function ProducerTcgShowcase({
  producers,
  productsByProducerId,
  addButtonLabel,
  lowStockThresholdGrams,
  producerPartnerLabel,
  producerWebsiteLabel,
  tastingSummariesByProductId = {},
  className = "",
  origin,
  selectedProducerId,
  onSelectProducer,
}: ProducerTcgShowcaseProps) {

  if (producers.length === 0) {
    return null;
  }

  return (
    <div className={className}>
      <ProducerCarousel itemCount={producers.length}>
        {producers.map((producer) => (
          <ProducerTcgCard
            key={producer.id}
            producer={producer}
            isSelected={selectedProducerId === producer.id}
            onClick={() => onSelectProducer(producer.id)}
          />
        ))}
      </ProducerCarousel>

      <ProducerTcgModal
        origin={origin.surface === "region" ? origin : { ...origin, surface: "producer" }}
        open={selectedProducerId !== null}
        producers={producers}
        selectedProducerId={selectedProducerId}
        productsByProducerId={productsByProducerId}
        addButtonLabel={addButtonLabel}
        lowStockThresholdGrams={lowStockThresholdGrams}
        producerPartnerLabel={producerPartnerLabel}
        producerWebsiteLabel={producerWebsiteLabel}
        tastingSummariesByProductId={tastingSummariesByProductId}
        onClose={() => onSelectProducer(null)}
        onSelectProducer={onSelectProducer}
      />
    </div>
  );
}
