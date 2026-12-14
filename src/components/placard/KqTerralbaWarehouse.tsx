"use client";

import { KqGameLoading } from "./KqGameLoading";
import { useEffect, useRef, useState } from "react";
import { getKqCuratedTerralbaCareOffers } from "@/lib/kq-terralba-selection";
import { type KqWarehouseInputCode } from "@/lib/kanab-quest-warehouse-preparations";
import { KqTerralbaCatalog, type KqTerralbaEntry } from "./KqTerralbaCatalog";
import { KqWarehouseInputPurchase } from "./KqWarehouseInputCatalog";
import { type useWarehousePreparations } from "./useWarehousePreparations";
import catalog from "@/lib/kq-terralba-shop.json";

export function KqTerralbaWarehouse({ register, locked = false }: { register?: ReturnType<typeof useWarehousePreparations>; locked?: boolean }) {
  const [quoted, setQuoted] = useState<KqWarehouseInputCode | null>(null);
  const quote = useRef<HTMLDivElement>(null);

  const offers = getKqCuratedTerralbaCareOffers(register?.state?.items ?? []);
  const entries = offers.flatMap((offer): KqTerralbaEntry[] => {
    const entry = catalog.entries.find(candidate => candidate.id === offer.entryId);
    const variant = entry?.variants.find(candidate => candidate.id === offer.variantId);
    if (!entry || !variant) return [];
    return [{
      ...entry, name: offer.name, category: offer.category, use: offer.use,
      variants: [{...variant, priceBasis: variant.priceBasis === "selected" ? "selected" : "listing",
        integration: "available", gamePriceCents: offer.priceCents,
        integrationNote: "description" in offer ? offer.description : undefined }],
    }];
  });
  const activeQuote = quoted && offers.some(offer => offer.code === quoted) ? quoted : null;
  useEffect(() => {
    if (!activeQuote) return;
    quote.current?.focus({ preventScroll: true });
    quote.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [activeQuote]);
  if (!register?.state) return register?.error ? <p role="status">{register.error}</p> : <KqGameLoading>Chargement des offres du rayon…</KqGameLoading>;
  return <>
    <KqTerralbaCatalog entries={entries} purchasePending={locked || register?.busy || register?.uncertain}
      onPurchase={(id, variant) => { if (!locked) setQuoted(offers.find(offer => offer.entryId === id && offer.variantId === variant)?.code ?? null); }} />
    {activeQuote && register && <div ref={quote} tabIndex={-1} aria-label="Devis virtuel Terralba">
      <h3>Devis virtuel</h3>
      <KqWarehouseInputPurchase key={activeQuote} register={register} code={activeQuote} />
      <button type="button" onClick={() => setQuoted(null)}>Fermer le devis</button>
    </div>}
  </>;
}
