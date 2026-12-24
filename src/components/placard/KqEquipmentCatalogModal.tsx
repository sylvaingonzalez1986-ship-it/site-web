"use client";

import { useKqLanguage } from "@/components/placard/KqLanguage";
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  Lightbulb,
  Laptop,
  Leaf,
  Package,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Trash2,
  Wind,
  X,
  Zap,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getKqProductionUnits } from "@/lib/kanab-quest-production";
import { getKqEquipmentArtwork } from "@/lib/kanab-quest-equipment-artwork";
import { createClientRequestKey } from "@/lib/client-request-key";
import {
  getKqEquipmentPaybackScenarios,
  getKqEquipmentInvestmentProgress,
  KQ_PLAYER_PAYBACK_REFERENCE,
} from "@/lib/kanab-quest-economy-balance";
import {
  getKqNewlyUnlockedMarketRoutes,
  type KqMarketRouteCode,
} from "@/lib/kanab-quest-market";
import {
  formatKqCash,
  getKqEquipmentAtLevel,
  getKqEquipmentDefinition,
  getKqEquipmentImpactLabels,
  getKqEquipmentPriceMultiplier,
  getKqEquipmentRequirementState,
  getKqEquipmentBuildingNumber,
  isKqBuildingEquipment,
  isKqEquipmentImmediatelyPurchasable,
  isKqSharedEquipment,
  isKqEquipmentSuperseded,
  KQ_EQUIPMENT_CATEGORY_LABELS,
  KQ_EQUIPMENT_CATEGORIES,
  KQ_EQUIPMENT_SLOT_LABELS,
  KQ_EQUIPMENT_UNLOCK_LABELS,
  projectKqEquipmentLoadout,
  sortKqEquipmentCatalog,
  summarizeKqEquipmentLoadout,
  validateKqEquipmentCart,
  type KqEquipmentCatalogSort,
  type KqEquipmentCategory,
  type KqEquipmentDefinition,
} from "@/lib/kanab-quest-equipment";
import styles from "./KqEquipmentCatalogModal.module.css";
import { KqCommerceComputer } from "./KqCommerceDesk";
import { KqCareShop } from "./KqCareShop";
import { KqTentSelector, useKqSelectTent, useKqTentSelection, type KqTentOverview } from "./KqTentSelector";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqEquipmentUpgrade } from "./KqEquipmentUpgrade";
import { KqWorkshopTiers } from "./KqWorkshopTiers";
import { KqWorkshopMachineResults } from "./KqWorkshopMachineResults";
import { KqWorkshopMachineSummary } from "./KqWorkshopMachineSummary";
import type { KqMachineCondition } from "@/lib/kanab-quest-maintenance";
import { KqEquipmentTierBadge } from "./KqEquipmentTierBadge";
import { getKqCultureOperationalCodes, KQ_CULTURE_WEAR_RATES, type KqCultureEquipmentCondition } from "@/lib/kanab-quest-culture-wear";
import { getChanvrierEquipmentAccess, type ChanvrierCareerSnapshot } from "@/lib/chanvrier-career";
import { KqCareerProgress } from "./KqCareerProgress";
import type { ChanvrierProfile } from "@/lib/arena-chanvrier";
import { getKqWorkshopMachinePresentation, getKqWorkshopMachineSpecification } from "@/lib/kanab-quest-workshop-machines";
import { KqWarehouse } from "./KqWarehouse";

type EquipmentSnapshot = {
  chanvrierProfile?: ChanvrierProfile | null;
  equipmentScopeVersion?: 2 | 3;
  career?: ChanvrierCareerSnapshot;
  tentNumber: number;
  tents: KqTentOverview[];
  equipmentPricingUnits?: number;
  productionUnits?: number;
  cashCents: number;
  levels: Record<string, number>;
  purchasedCodes: string[];
  reputation: number;
  ownedCodes: string[];
  equippedCodes: string[];
  cultureWear?: Record<string, KqCultureEquipmentCondition>;
  maintenance?: Record<string, KqMachineCondition>;
  routePlan: EquipmentRoutePlan | null;
  catalog: KqEquipmentDefinition[];
};

type PurchaseResult = {
  tentNumber: number;
  equipmentCodes: string[];
  totalPriceCents: number;
  cashAfterCents: number;
};

type EquipmentRoutePlan = {
  route: KqMarketRouteCode;
  equipmentCode: string;
};

const CATEGORY_ICONS: Record<KqEquipmentCategory, typeof Box> = {
  infrastructure: Box,
  lighting: Lightbulb,
  climate: Wind,
  processing: Settings,
  energy: Zap,
  security: Shield,
};

function EquipmentArtwork({ equipment, level = 1 }: { equipment: KqEquipmentDefinition; level?: number }) {
  const Icon = CATEGORY_ICONS[equipment.category];
  const artwork = getKqEquipmentArtwork(equipment.code, level);
  const machine = getKqWorkshopMachineSpecification(equipment.code, level);
  return (
    <span className={styles.productArtwork} data-category={equipment.category} data-has-artwork={artwork ? true : undefined}>
      {artwork ? (
        <Image
          className={styles.productArtworkImage}
          src={artwork.src}
          alt={artwork.alt}
          fill
          sizes="(max-width: 410px) 42vw, (max-width: 700px) 50vw, (max-width: 1050px) 38vw, 25vw"
        />
      ) : (
        <>
          <span className={styles.productArtworkGlow} />
          <Icon strokeWidth={1.55} aria-hidden="true" />
        </>
      )}
      <small>{equipment.specification}</small>
      <KqEquipmentTierBadge level={level} configuration={machine?.configuration} />
    </span>
  );
}

function EquipmentBenefits({ equipment, level = 1, compact = false }: { equipment: KqEquipmentDefinition; level?: number; compact?: boolean }) {
  const entries = getKqEquipmentImpactLabels(getKqEquipmentAtLevel(equipment.code, level) ?? equipment);
  const strongestUnlock = equipment.unlocks.at(-1);
  const highlightedUnlock = strongestUnlock
    ? `Débloque : ${KQ_EQUIPMENT_UNLOCK_LABELS[strongestUnlock]}`
    : null;
  const visibleEntries = compact && highlightedUnlock
    ? [highlightedUnlock, ...entries.filter((entry) => entry !== highlightedUnlock)]
    : entries;
  return (
    <ul className={compact ? styles.compactBenefits : styles.benefitList}>
      {visibleEntries.slice(0, compact ? 2 : undefined).map((entry) => (
        <li key={entry}><Check aria-hidden="true" />{entry}</li>
      ))}
    </ul>
  );
}

type EquipmentLoadoutSummary = ReturnType<typeof summarizeKqEquipmentLoadout>;

function getLoadoutProjectionMetrics(current: EquipmentLoadoutSummary, projected: EquipmentLoadoutSummary, productionUnits = 1) {
  return [
    { code: "power", label: "Puissance", before: current.powerWatts * productionUnits, after: projected.powerWatts * productionUnits, value: `${current.powerWatts * productionUnits} → ${projected.powerWatts * productionUnits} W` },
    { code: "quantity", label: "Quantité", before: current.quantityPercent, after: projected.quantityPercent, value: `+${current.quantityPercent} → +${projected.quantityPercent} %` },
    { code: "quality", label: "Qualité maximale", before: current.qualityMaxBonus, after: projected.qualityMaxBonus, value: `+${current.qualityMaxBonus} → +${projected.qualityMaxBonus}` },
    { code: "regularity", label: "Régularité", before: current.regularityPercent, after: projected.regularityPercent, value: `+${current.regularityPercent} → +${projected.regularityPercent} %` },
    { code: "energy", label: "Réduction facture", before: current.energyDiscountPercent, after: projected.energyDiscountPercent, value: `−${current.energyDiscountPercent} → −${projected.energyDiscountPercent} %` },
  ].filter((metric) => metric.before !== metric.after);
}

export function KqEquipmentCatalogModal(props: {
  embedded?: boolean;
  workshopOnly?: boolean;
  workshopBackToExtraction?: boolean;
  initialEquipmentCode?: string | null;
  onClose: () => void;
  onOpenWorkshop?: (equipmentCode?: string) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const api = useKqTutorialApi();
  return (api.isTutorial && !api.nativeWarehouse) || props.workshopOnly ? <LegacyKqEquipmentCatalogModal {...props} /> : <KqWarehouse embedded={props.embedded} initialShopOpen initialEquipmentCode={props.initialEquipmentCode} draftStore={api.warehouseDraftStore} onOpenCulture={api.onOpenCulture} onClose={props.onClose} />;
}

function LegacyKqEquipmentCatalogModal({
  embedded = false,
  workshopOnly = false,
  workshopBackToExtraction = false,
  initialEquipmentCode = null,
  onClose,
  onOpenWorkshop,
  onBusyChange,
}: {
  embedded?: boolean;
  workshopOnly?: boolean;
  workshopBackToExtraction?: boolean;
  initialEquipmentCode?: string | null;
  onClose: () => void;
  onOpenWorkshop?: (equipmentCode?:string)=>void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const api = useKqTutorialApi();
  const inline = embedded || api.isTutorial;
  const backLabel = workshopBackToExtraction ? "Retour à l’extraction" : workshopOnly ? "Retour à mes machines" : "Retour à la boutique";
  const selectKqTent = useKqSelectTent();
  const recommendedEquipmentCode = initialEquipmentCode && getKqEquipmentDefinition(initialEquipmentCode) && (!workshopOnly || isKqSharedEquipment(initialEquipmentCode))
    ? initialEquipmentCode
    : null;
  const selectedTentNumber = useKqTentSelection();
  const tentNumber = workshopOnly ? 1 : selectedTentNumber;
  const currentTent = useRef(tentNumber);
  const purchaseRequest = useRef<{ signature: string; key: string } | null>(null);
  const refreshGeneration = useRef(0);
  const [snapshot, setSnapshot] = useState<EquipmentSnapshot | null>(null);
  const [pending, setPending] = useState<"load" | "purchase" | "equip" | null>("load");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { t } = useKqLanguage();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<KqEquipmentCategory | "all" | "owned" | "commerce" | "care">(workshopOnly ? "processing" : "all");
  const [careBusy, setCareBusy] = useState(false);
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const careRequest = useCallback<typeof fetch>((input, init) => api.request(typeof input === "string" ? input.replace("/api/admin/placard", "/api/arena/placard") : input, init), [api]);
  const handleCareBusy = useCallback((busy: boolean) => {
    setCareBusy(busy);
  }, []);
  const mutationPending = pending === "purchase" || pending === "equip" || careBusy || upgradeBusy;
  useEffect(() => { onBusyChange?.(mutationPending); }, [mutationPending, onBusyChange]);
  useEffect(() => () => onBusyChange?.(false), [onBusyChange]);
  const handleCarePurchase = useCallback((cashCents: number) => {
    setSnapshot(current => current ? { ...current, cashCents } : current);
    api.notify("kq:equipment-updated");
  }, [api]);
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const [affordableOnly, setAffordableOnly] = useState(false);
  const [sortMode, setSortMode] = useState<KqEquipmentCatalogSort>("progression");
  const [carts, setCarts] = useState<Record<number, string[]>>({});
  const buildingScope = snapshot?.equipmentScopeVersion === 3;
  const buildingNumber = getKqEquipmentBuildingNumber(tentNumber);
  const cartCodes = useMemo(() => [...(carts[0] ?? []), ...(buildingScope ? carts[-buildingNumber] ?? [] : []), ...(carts[tentNumber] ?? [])].filter(code => !workshopOnly || isKqSharedEquipment(code)), [carts, tentNumber, buildingScope, buildingNumber, workshopOnly]);
  const setCartCodes = (update: string[] | ((codes: string[]) => string[])) => {
    setCarts((previous) => {
      const codes = typeof update === "function" ? update([...(previous[0] ?? []), ...(buildingScope ? previous[-buildingNumber] ?? [] : []), ...(previous[tentNumber] ?? [])]) : update;
      return { ...previous, 0: codes.filter(isKqSharedEquipment), ...(buildingScope ? { [-buildingNumber]: codes.filter(isKqBuildingEquipment) } : {}), [tentNumber]: codes.filter(code => !isKqSharedEquipment(code) && (!buildingScope || !isKqBuildingEquipment(code))) };
    });
  };
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(recommendedEquipmentCode);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [purchaseResult, setPurchaseResult] = useState<PurchaseResult | null>(null);
  const [routePlan, setRoutePlan] = useState<EquipmentRoutePlan | null>(null);
  const catalogRef = useRef<HTMLElement>(null);
  const activeLayer = purchaseResult ? styles.purchaseOverlay : checkoutOpen ? styles.checkoutOverlay : selectedCode ? styles.detailPanel : cartOpen ? styles.cartPanel : null;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => { requestAnimationFrame(() => { if (previous?.isConnected && !previous.closest('[inert]')) previous.focus({ preventScroll: true }); }); };
  }, []);

  useEffect(() => {
    const scope = activeLayer ? catalogRef.current?.querySelector(`.${activeLayer}`) : catalogRef.current;
    scope?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [activeLayer]);

  const refresh = useCallback(async () => {
    const generation = ++refreshGeneration.current;
    try {
      const response = await api.request(`/api/arena/placard/equipment?tentNumber=${currentTent.current}`, { cache: "no-store" });
      const payload = await response.json() as EquipmentSnapshot & { error?: string };
      if (generation !== refreshGeneration.current) return;
      if (!response.ok) throw new Error(payload.error || "Catalogue matériel indisponible.");
      setSnapshot(workshopOnly ? { ...payload, catalog: payload.catalog.filter(item => isKqSharedEquipment(item.code)).map(item => ({ ...item, ...getKqWorkshopMachinePresentation(item.code, payload.levels?.[item.code] ?? 1) })) } : payload);
      setRoutePlan(payload.routePlan);
      setError("");
    } catch (reason) {
      if (generation === refreshGeneration.current) throw reason;
    }
  }, [api, workshopOnly]);

  useEffect(() => {
    let cancelled = false;
    currentTent.current = tentNumber;
    setPending("load");
    refresh()
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "Catalogue indisponible."); })
      .finally(() => { if (!cancelled) setPending(null); });
    const invalidate = () => { refreshGeneration.current++; };
    return () => { cancelled = true; invalidate(); };
  }, [refresh, tentNumber]);

  useEffect(() => {
    const updated = () => { void refresh().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Catalogue indisponible.")); };
    return api.subscribe(["kq:equipment-updated"], updated);
  }, [refresh, api]);

  useEffect(() => {
    if (!workshopOnly && snapshot?.tents.length && !snapshot.tents.some(tent => tent.tentNumber === tentNumber)) {
      selectKqTent(snapshot.tents[0].tentNumber);
    }
  }, [snapshot?.tents, tentNumber, selectKqTent, workshopOnly]);

  const totalProductionUnits = getKqProductionUnits(snapshot?.productionUnits);
  const productionUnits = 1;
  const snapshotReady = snapshot?.tentNumber === tentNumber;
  const equipmentDestination = (code: string) => isKqSharedEquipment(code) ? "Atelier commun" : buildingScope && isKqBuildingEquipment(code) ? `Entrepôt ${buildingNumber}` : `Tente ${tentNumber}`;
  const selectTent = (number: number) => {
    setNotice("");
    setError("");
    selectKqTent(number);
  };
  const filteredCatalog = useMemo(() => {
    if (!snapshot || !snapshotReady) return [];
    const normalizedQuery = query.trim().toLocaleLowerCase("fr-FR");
    const visibleEquipment = snapshot.catalog.filter((equipment) => {
      if (workshopOnly && !isKqSharedEquipment(equipment.code)) return false;
      if (category === "owned" && !snapshot.ownedCodes.includes(equipment.code)) return false;
      if (category !== "all" && category !== "owned" && equipment.category !== category) return false;
      if (normalizedQuery && ![equipment.name, equipment.shortDescription, equipment.specification].flatMap(value => [value, t(value ?? "")]).join(" ").toLocaleLowerCase("fr-FR").includes(normalizedQuery)) return false;
      if (compatibleOnly && !getKqEquipmentRequirementState({
        equipment,
        ownedCodes: snapshot.ownedCodes,
        cartCodes,
      }).compatible) return false;
      if (affordableOnly && (!snapshot.career || !getChanvrierEquipmentAccess(snapshot.career, equipment.code).allowed || !isKqEquipmentImmediatelyPurchasable({
        equipment,
        ownedCodes: snapshot.ownedCodes,
        cartCodes,
        cashCents: snapshot.cashCents,
      }))) return false;
      return true;
    });
    const sorted = sortKqEquipmentCatalog({
      equipment: visibleEquipment,
      ownedCodes: snapshot.ownedCodes,
      cartCodes,
      cashCents: snapshot.cashCents,
      recommendedCode: recommendedEquipmentCode,
      sort: sortMode,
    });
    return sortMode === "progression" ? sorted.sort((left, right) => {
      const accessible = (code: string) => snapshot.ownedCodes.includes(code) || Boolean(snapshot.career && getChanvrierEquipmentAccess(snapshot.career, code).allowed);
      return Number(accessible(right.code)) - Number(accessible(left.code));
    }) : sorted;
  }, [affordableOnly, cartCodes, category, compatibleOnly, query, t, recommendedEquipmentCode, snapshot, snapshotReady, sortMode, workshopOnly]);

  const selectedEquipment = selectedCode && snapshot && snapshotReady
    ? snapshot.catalog.find((equipment) => equipment.code === selectedCode) ?? null
    : null;
  const selectedCondition = selectedEquipment ? snapshot?.cultureWear?.[selectedEquipment.code] : undefined;
  const selectedCareerAccess = selectedEquipment && snapshot?.career ? getChanvrierEquipmentAccess(snapshot.career, selectedEquipment.code) : null;
  const cartCareerErrors = cartCodes.flatMap(code => {
    if (snapshot?.ownedCodes.includes(code)) return [];
    const access = snapshot?.career ? getChanvrierEquipmentAccess(snapshot.career, code) : null;
    return access?.allowed ? [] : [`${getKqEquipmentDefinition(code)?.name ?? code} : ${access?.reason ?? "progression du Chanvrier indisponible."}`];
  });
  const selectedWearRates = selectedEquipment ? KQ_CULTURE_WEAR_RATES[selectedEquipment.code] : undefined;
  const selectedRequirementState = selectedEquipment ? getKqEquipmentRequirementState({
    equipment: selectedEquipment,
    ownedCodes: snapshot?.ownedCodes ?? [],
    cartCodes,
  }) : null;
  const cartEquipment = cartCodes
    .map((code) => {
      const listed = snapshot?.catalog.find((equipment) => equipment.code === code);
      const fallback = getKqEquipmentDefinition(code);
      return listed ?? (fallback ? { ...fallback, priceCents: fallback.priceCents * getKqEquipmentPriceMultiplier(code, productionUnits) } : null);
    })
    .filter((equipment): equipment is KqEquipmentDefinition => Boolean(equipment));
  const cartValidation = snapshot ? validateKqEquipmentCart({
    productionUnits,
    cartCodes,
    ownedCodes: snapshot.ownedCodes,
    equippedCodes: snapshot.equippedCodes,
    cashCents: snapshot.cashCents,
  }) : null;
  const operationalCodes = getKqCultureOperationalCodes(snapshot?.equippedCodes ?? [], snapshot?.cultureWear);
  const currentLoadout = summarizeKqEquipmentLoadout(operationalCodes, snapshot?.levels);
  const projectedLoadout = projectKqEquipmentLoadout({
    levels: snapshot?.levels,
    equippedCodes: operationalCodes,
    candidateCodes: cartCodes,
    ownedCodes: snapshot?.ownedCodes ?? [],
  });
  const projectionMetrics = getLoadoutProjectionMetrics(currentLoadout, projectedLoadout, productionUnits);
  const newlyUnlockedLabels = projectedLoadout.unlocks
    .filter((unlock) => !currentLoadout.unlocks.includes(unlock))
    .map((unlock) => KQ_EQUIPMENT_UNLOCK_LABELS[unlock]);
  const newlyUnlockedRoutes = getKqNewlyUnlockedMarketRoutes({
    currentUnlocks: currentLoadout.unlocks,
    projectedUnlocks: projectedLoadout.unlocks,
  });
  const selectedProjection = selectedEquipment ? projectKqEquipmentLoadout({
    levels: snapshot?.levels,
    equippedCodes: operationalCodes,
    candidateCodes: [...new Set([...cartCodes, ...(selectedCondition?.due ? [] : [selectedEquipment.code])])],
    ownedCodes: snapshot?.ownedCodes ?? [],
  }) : null;
  const selectedProjectionMetrics = selectedProjection
    ? getLoadoutProjectionMetrics(currentLoadout, selectedProjection, productionUnits)
    : [];
  const selectedUnlockedRoutes = selectedProjection ? getKqNewlyUnlockedMarketRoutes({
    currentUnlocks: currentLoadout.unlocks,
    projectedUnlocks: selectedProjection.unlocks,
  }) : [];
  const selectedInstalledEquipment = selectedEquipment
    ? (snapshot?.equippedCodes ?? [])
      .map((code) => getKqEquipmentDefinition(code))
      .find((equipment) => equipment?.slot === selectedEquipment.slot && equipment.code !== selectedEquipment.code) ?? null
    : null;
  const selectedProjectionBlocked = Boolean(
    selectedEquipment
    && selectedProjection
    && (
      selectedProjection.blockedCodes.includes(selectedEquipment.code)
      || selectedProjection.ambiguousSlots.includes(selectedEquipment.slot)
    )
  );
  const selectedPaybackScenarios = useMemo(
    () => selectedEquipment ? getKqEquipmentPaybackScenarios(selectedEquipment.code, {
      productionUnits,
      levels: snapshot?.levels,
      ownedCodes: snapshot?.ownedCodes ?? [],
      cartCodes,
    }) : [],
    [cartCodes, selectedEquipment, snapshot?.ownedCodes, snapshot?.levels, productionUnits],
  );
  const plannedRouteScenario = useMemo(() => routePlan
    ? getKqEquipmentPaybackScenarios(routePlan.equipmentCode, {
      productionUnits,
      levels: snapshot?.levels,
      ownedCodes: snapshot?.ownedCodes ?? [],
      cartCodes,
    }).find((scenario) => scenario.route === routePlan.route) ?? null
    : null, [cartCodes, routePlan, snapshot?.ownedCodes, snapshot?.levels, productionUnits]);
  const plannedRouteProgress = plannedRouteScenario ? getKqEquipmentInvestmentProgress({
    investmentCents: plannedRouteScenario.remainingInvestmentCents,
    cashCents: snapshot?.cashCents ?? 0,
  }) : null;

  const addToCart = (code: string) => {
    if (workshopOnly && !isKqSharedEquipment(code)) return;
    if (!snapshot || !snapshotReady || pending !== null || mutationPending || snapshot.ownedCodes.includes(code) || cartCodes.includes(code)) return;
    const access = snapshot.career ? getChanvrierEquipmentAccess(snapshot.career, code) : null;
    if (!access?.allowed) { setError(access?.reason ?? "La progression du Chanvrier est indisponible. Actualise le catalogue."); return; }
    setCartCodes((current) => [...current, code]);
    setNotice(`${getKqEquipmentDefinition(code)?.name ?? "Équipement"} ajouté au panier.`);
  };

  const updateRoutePlan = async (nextPlan: EquipmentRoutePlan | null) => {
    const previousPlan = routePlan;
    setRoutePlan(nextPlan);
    try {
      const response = await api.request("/api/arena/placard/equipment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "route-plan",
          tentNumber,
          route: nextPlan?.route ?? null,
          equipmentCode: nextPlan?.equipmentCode ?? null,
        }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Objectif impossible à enregistrer.");
      api.notify("kq:equipment-updated");
    } catch (reason) {
      setRoutePlan(previousPlan);
      setError(reason instanceof Error ? reason.message : "Objectif impossible à enregistrer.");
    }
  };

  const addEquipmentChainToCart = (input: {
    codes: string[];
    route: KqMarketRouteCode;
    routeName: string;
    equipmentCode: string;
  }) => {
    if (!snapshot || !snapshotReady || pending !== null || mutationPending) return;
    const additions = input.codes.filter((code) => (
      !snapshot.ownedCodes.includes(code)
      && (!workshopOnly || isKqSharedEquipment(code))
      && !cartCodes.includes(code)
      && getKqEquipmentDefinition(code)?.purchasable
    ));
    if (additions.length === 0) return;
    const locked = additions.find(code => !snapshot.career || !getChanvrierEquipmentAccess(snapshot.career, code).allowed);
    if (locked) { setError(snapshot.career ? getChanvrierEquipmentAccess(snapshot.career, locked).reason ?? "Équipement inaccessible." : "La progression du Chanvrier est indisponible."); return; }
    setCartCodes((current) => [...new Set([...current, ...additions])]);
    void updateRoutePlan({ route: input.route, equipmentCode: input.equipmentCode });
    setSelectedCode(null);
    setCartOpen(true);
    setNotice(`${input.routeName} : ${additions.length} équipement${additions.length > 1 ? "s" : ""} ajouté${additions.length > 1 ? "s" : ""} au panier.`);
  };

  const removeFromCart = (code: string) => {
    if (mutationPending) return;
    setCartCodes((current) => current.filter((item) => item !== code));
  };

  const purchase = async () => {
    if (!snapshot || !snapshotReady || pending !== null || mutationPending || !cartValidation || cartValidation.errors.length > 0 || cartCareerErrors.length > 0) return;
    const signature = JSON.stringify([tentNumber, totalProductionUnits, cartValidation.totalCents, ...cartValidation.uniqueCodes]);
    if (purchaseRequest.current?.signature !== signature) purchaseRequest.current = { signature, key: createClientRequestKey() };
    setPending("purchase");
    setError("");
    try {
      const response = await api.request("/api/arena/placard/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: purchaseRequest.current.key, equipmentCodes: cartValidation.uniqueCodes, tentNumber, expectedUnits: totalProductionUnits,
          ...(cartValidation.uniqueCodes.some(isKqSharedEquipment) ? { expectedPriceCents: cartValidation.totalCents } : {}) }),
      });
      const payload = await response.json() as PurchaseResult & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Achat impossible.");
      purchaseRequest.current = null;
      setPurchaseResult({ ...payload, tentNumber });
      setCheckoutOpen(false);
      setCartOpen(false);
      setCartCodes([]);
      await refresh();
      api.notify("kq:equipment-updated");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Achat impossible.");
    } finally {
      setPending(null);
    }
  };

  const equip = async (equipmentCode: string) => {
    if (!snapshotReady || pending !== null || mutationPending || snapshot?.cultureWear?.[equipmentCode]?.due) return;
    setPending("equip");
    setError("");
    try {
      const response = await api.request("/api/arena/placard/equipment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ equipmentCode, tentNumber: isKqSharedEquipment(equipmentCode) ? 1 : tentNumber, expectedUnits: totalProductionUnits }),
      });
      const payload = await response.json() as { error?: string };
      if (!response.ok) throw new Error(payload.error || "Installation impossible.");
      await refresh();
      setNotice(`${getKqEquipmentDefinition(equipmentCode)?.name ?? "Équipement"} installé.`);
      api.notify("kq:equipment-updated");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Installation impossible.");
    } finally {
      setPending(null);
    }
  };

  return (
    <section ref={catalogRef} data-embedded={inline||undefined} data-workshop-only={workshopOnly||undefined} data-arena-tour-surface="catalog" data-arena-tour-blocked={!!activeLayer||undefined} className={styles.catalog} role={inline?"region":"dialog"} aria-modal={inline?undefined:true} aria-labelledby="equipment-catalog-title" onKeyDown={(event) => {
      if(inline&&!activeLayer)return;
      if (event.key === "Tab") {
        event.stopPropagation();
        const scope = activeLayer ? event.currentTarget.querySelector(`.${activeLayer}`) : event.currentTarget;
        const controls = Array.from(scope?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], summary, [tabindex="0"]') ?? []).filter((node) => !node.closest('[inert]') && node.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        return;
      }
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (mutationPending) return;
      if (purchaseResult) setPurchaseResult(null);
      else if (checkoutOpen) setCheckoutOpen(false);
      else if (selectedCode) setSelectedCode(null);
      else if (cartOpen) setCartOpen(false);
      else onClose();
    }}>
      {workshopOnly ? <Image src="/placard/market-workshop-sylvain-v2.webp" alt="" fill sizes="100vw" className={styles.showroomBackdrop} /> : null}
      <header className={styles.catalogHeader}>
        <button type="button" disabled={mutationPending} onClick={onClose} className={styles.backButton} aria-label={backLabel}><ArrowLeft aria-hidden="true" />{workshopOnly ? backLabel : "Boutique"}</button>
        <div className={styles.catalogBrand}>
          <h2 id="equipment-catalog-title">{workshopOnly?"Équiper mon atelier":"Le rayon matériel"}</h2>
        </div>
        <div className={styles.accountSummary}>
          {onOpenWorkshop?<button type="button" disabled={mutationPending} onClick={()=>onOpenWorkshop()} aria-label="Installer dans mon entrepôt"><Box aria-hidden="true"/></button>:null}
          <span><small>Trésorerie</small><strong>{formatKqCash(snapshot?.cashCents ?? 0)}</strong></span>
          <span><small>Réputation</small><strong>{snapshot?.reputation ?? 0}</strong></span>
          <button type="button" disabled={mutationPending} onClick={() => setCartOpen(true)} aria-label={`Ouvrir le panier, ${cartCodes.length} article(s)`}>
            <ShoppingCart aria-hidden="true" /><b>{cartCodes.length}</b>
          </button>
        </div>
      </header>
      {!workshopOnly&&<KqCareerProgress career={snapshot?.career} profile={snapshot?.chanvrierProfile} compact />}
      {!workshopOnly && category !== "care" ? <KqTentSelector equipmentScopeVersion={snapshot?.equipmentScopeVersion} tents={snapshot?.tents ?? []} tentNumber={tentNumber} disabled={pending !== null || !!activeLayer} onSelect={selectTent}/> : null}

      {category !== "care" ? <button type="button" className={styles.filterToggle} aria-expanded={filtersOpen} aria-controls="equipment-filters" onClick={() => setFiltersOpen(!filtersOpen)}><Search size={16} />{filtersOpen ? "Ranger les filtres" : "Chercher et filtrer"}</button> : null}
      <div id="equipment-filters" className={styles.toolbar} hidden={!filtersOpen || category === "care"}>
        <label><Search aria-hidden="true" /><span className="sr-only">Rechercher</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={workshopOnly?"Rechercher une presse, une laveuse…":"Rechercher une tente, une LED, une presse…"} /></label>
        <label className={styles.compatibilityToggle}><input type="checkbox" checked={compatibleOnly} onChange={(event) => setCompatibleOnly(event.target.checked)} /><span>Compatible seulement</span></label>
        <label className={`${styles.compatibilityToggle} ${styles.budgetToggle}`}><input type="checkbox" checked={affordableOnly} onChange={(event) => setAffordableOnly(event.target.checked)} /><span>Achetable maintenant</span></label>
        <label className={styles.sortControl}><span>Trier</span><select value={sortMode} onChange={(event) => setSortMode(event.target.value as KqEquipmentCatalogSort)}><option value="progression">Progression conseillée</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option></select></label>
      </div>

      {error && !checkoutOpen ? <p className={styles.errorNotice} role="alert"><AlertTriangle aria-hidden="true" />{error}</p> : null}
      {notice ? <p className={styles.statusNotice} role="status">{notice}</p> : null}

      <div className={styles.catalogBody}>
        <nav className={styles.categoryNav} data-kq-palette="choices" aria-label="Catégories du catalogue">
          <button type="button" disabled={mutationPending} aria-pressed={category === "all" || workshopOnly && category === "processing"} data-active={(category === "all" || workshopOnly && category === "processing") || undefined} onClick={() => setCategory("all")}><Package aria-hidden="true" /><span>{workshopOnly?"Toutes les machines":"Tout le matériel"}</span></button>
          {!workshopOnly&&!api.isTutorial ? <button type="button" disabled={careBusy} aria-pressed={category === "care"} data-active={category === "care" || undefined} onClick={() => setCategory("care")}><Leaf aria-hidden="true" /><span>Intrants & PBI</span></button> : null}
          {!workshopOnly&&KQ_EQUIPMENT_CATEGORIES.map((item) => {
            const Icon = CATEGORY_ICONS[item];
            return <button key={item} type="button" disabled={careBusy} aria-pressed={category === item} data-active={category === item || undefined} onClick={() => setCategory(item)}><Icon aria-hidden="true" /><span>{KQ_EQUIPMENT_CATEGORY_LABELS[item]}</span></button>;
          })}
          <button type="button" disabled={mutationPending} aria-pressed={category === "owned"} data-active={category === "owned" || undefined} onClick={() => setCategory("owned")}><Check aria-hidden="true" /><span>Déjà possédés</span></button>
          {!workshopOnly && api.isTutorial && <button type="button" disabled={careBusy} aria-pressed={category === "commerce"} data-active={category === "commerce" || undefined} onClick={() => setCategory("commerce")}><Laptop aria-hidden="true" /><span>Vente en ligne</span></button>}
          {!workshopOnly && category !== "care" ? <div className={styles.loadoutSummary} data-arena-tour="installation">
            <small>Tente {tentNumber} · Son équipement</small>
            <strong>{currentLoadout.powerWatts * productionUnits} W</strong>
            <span>Avec les machines de l’atelier commun</span>
            <span>Quantité +{currentLoadout.quantityPercent} %</span>
            <span>Qualité max +{currentLoadout.qualityMaxBonus}</span>
          </div> : null}
        </nav>

        <main className={styles.productArea}>
          {category === "care" ? <KqCareShop request={careRequest} embedded refreshKey={snapshot?.cashCents} disabled={pending !== null || !!activeLayer} onBusyChange={handleCareBusy} onPurchased={handleCarePurchase} /> : <>
          <div className={styles.productAreaHeader}>
            <div><small>{category === "commerce" ? "Ordinateur de l’essai" : `${filteredCatalog.length} référence${filteredCatalog.length > 1 ? "s" : ""}`}</small><strong>{workshopOnly ? category === "owned" ? "Tes machines" : "Machines de transformation" : category === "all" ? "Tout le matériel" : category === "owned" ? "Ton matériel" : category === "commerce" ? "Le coin du commerce" : KQ_EQUIPMENT_CATEGORY_LABELS[category]}</strong></div>
            <span>{workshopOnly?"Achat, installation, niveaux et entretien de l’atelier":<>Culture : tente {tentNumber}{buildingScope?` · Services : entrepôt ${buildingNumber}`:""} · Transformation : atelier commun</>}</span>
          </div>

          {category === "commerce" ? <KqCommerceComputer /> : null}

          {pending === "load" ? <div className={styles.loadingState}>Loïc ouvre les cartons…</div> : null}
          {pending !== "load" && category !== "commerce" && filteredCatalog.length === 0 ? <div className={styles.emptyState}>Aucun équipement ne correspond à ces filtres.</div> : null}
          <div className={styles.productGrid}>
            {filteredCatalog.map((equipment) => {
              const owned = snapshot?.ownedCodes.includes(equipment.code) ?? false;
              const careerAccess = snapshot?.career ? getChanvrierEquipmentAccess(snapshot.career, equipment.code) : null;
              const careerLocked = !owned && !careerAccess?.allowed;
              const equipped = snapshot?.equippedCodes.includes(equipment.code) ?? false;
              const broken = snapshot?.cultureWear?.[equipment.code]?.due ?? false;
              const inCart = cartCodes.includes(equipment.code);
              const alternative = isKqEquipmentSuperseded(equipment.code, snapshot?.ownedCodes ?? []);
              const requirementState = getKqEquipmentRequirementState({
                equipment,
                ownedCodes: snapshot?.ownedCodes ?? [],
                cartCodes,
              });
              return (
                <article
                  key={equipment.code}
                  className={styles.productCard}
                  data-owned={owned || undefined}
                  data-incompatible={!requirementState.compatible || undefined}
                  data-recommended={equipment.code === recommendedEquipmentCode || undefined}
                  data-alternative={alternative || undefined}
                  data-career-locked={careerLocked || undefined}
                >
                  <button type="button" disabled={mutationPending} className={styles.productMain} onClick={() => setSelectedCode(equipment.code)} aria-label={`Voir ${equipment.name}`}>
                    <EquipmentArtwork equipment={equipment} level={snapshot?.levels?.[equipment.code] ?? 1} />
                    <span className={styles.productCopy}>
                      {equipment.code === recommendedEquipmentCode ? <em className={styles.recommendedBadge}>Objectif conseillé</em> : alternative ? <em className={styles.alternativeBadge}>Modèle alternatif</em> : null}
                      <small>{KQ_EQUIPMENT_CATEGORY_LABELS[equipment.category]}</small>
                      <strong>{equipment.name}</strong>
                      <p>{equipment.shortDescription}</p>
                      {careerLocked ? <span className={styles.careerGate}>{careerAccess?.reason ?? "Progression du Chanvrier indisponible."}</span> : null}
                      <EquipmentBenefits equipment={equipment} level={snapshot?.levels?.[equipment.code] ?? 1} compact />
                    </span>
                  </button>
                  <footer>
                    <span><strong>{workshopOnly && equipment.purchasable ? "Dès " : ""}{equipment.purchasable ? formatKqCash(equipment.priceCents) : "Fourni"}</strong><small>{equipmentDestination(equipment.code)} · {equipment.powerWatts > 0 ? `${equipment.powerWatts} W` : "Sans consommation"}</small></span>
                    {owned ? (
                      <button type="button" disabled={pending !== null || mutationPending || (broken ? !onOpenWorkshop : equipped || !equipment.purchasable || !requirementState.compatible)} onClick={() => onOpenWorkshop ? onOpenWorkshop(equipment.code) : void equip(equipment.code)}>{broken ? "À remplacer" : equipped ? "Équipé" : !equipment.purchasable ? "Kit de départ" : !requirementState.compatible ? "Prérequis" : workshopOnly ? "Placer dans l’atelier" : "Équiper"}</button>
                    ) : (
                      <button type="button" disabled={!equipment.purchasable || mutationPending || pending !== null || (!workshopOnly && (careerLocked || inCart))} onClick={() => workshopOnly ? setSelectedCode(equipment.code) : addToCart(equipment.code)}>{workshopOnly ? "Choisir la gamme" : inCart ? "Au panier" : careerLocked ? "À débloquer" : "Ajouter"}</button>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
          </>}
        </main>

        <aside className={styles.cartPanel} inert={!cartOpen} data-open={cartOpen || undefined} aria-label="Panier matériel">
          <header><div><small>{workshopOnly?"Atelier de transformation":<>Tente {tentNumber} et atelier commun</>}</small><h3>À la caisse</h3></div><button type="button" disabled={mutationPending} onClick={() => setCartOpen(false)} aria-label="Fermer le panier"><X /></button></header>
          {plannedRouteScenario && plannedRouteProgress ? <section className={styles.cartRoutePlan} aria-label="Objectif de filière du panier">
            <header><span><small>Projet d’atelier sauvegardé</small><strong>{plannedRouteScenario.name}</strong></span><button type="button" onClick={() => void updateRoutePlan(null)} aria-label="Retirer l’objectif de filière"><X aria-hidden="true" /></button></header>
            <p>{plannedRouteScenario.projectedEquipmentNames.join(" · ")}</p>
            <dl>
              <div><dt>Jury minimum</dt><dd>{plannedRouteScenario.minimumJuryScore.toFixed(1)}/10</dd></div>
              <div><dt>Surplus témoin</dt><dd>+{formatKqCash(plannedRouteScenario.comparisonDeltaCents)}</dd></div>
              <div><dt>Capital restant</dt><dd>{formatKqCash(plannedRouteScenario.remainingInvestmentCents)}</dd></div>
              <div><dt>Amortissement</dt><dd>{plannedRouteScenario.personalizedPaybackHarvests === 0 ? "Atelier prêt" : `${plannedRouteScenario.personalizedPaybackHarvests?.toLocaleString("fr-FR")} récoltes`}</dd></div>
            </dl>
            {plannedRouteProgress.targetCents > 0 ? <div className={styles.cartRouteFunding} data-affordable={plannedRouteProgress.affordable || undefined}>
              <span>{plannedRouteProgress.affordable ? "Budget atteint" : `Encore ${formatKqCash(plannedRouteProgress.remainingCents)} à gagner`}</span>
              <progress max={100} value={plannedRouteProgress.progressPercent} aria-label={`Budget pour ${plannedRouteScenario.name}`} />
              <small>{formatKqCash(plannedRouteProgress.availableCents)} sur {formatKqCash(plannedRouteProgress.targetCents)}</small>
            </div> : null}
            {plannedRouteScenario.missingAfterCartCodes.length > 0 ? <button type="button" className={styles.completeRouteButton} disabled={pending !== null} onClick={() => addEquipmentChainToCart({
              codes: plannedRouteScenario.missingAfterCartCodes,
              route: plannedRouteScenario.route,
              routeName: plannedRouteScenario.name,
              equipmentCode: routePlan?.equipmentCode ?? plannedRouteScenario.projectedEquipmentCodes[0],
            })}><ShoppingCart aria-hidden="true" />Compléter le panier · {formatKqCash(plannedRouteScenario.missingAfterCartCents)}</button> : <small className={styles.routePlanReady}><Check aria-hidden="true" />Chaîne complète dans le panier et l’atelier.</small>}
          </section> : null}
          <div className={styles.cartItems}>
            {cartEquipment.length === 0 ? <div className={styles.emptyCart}><ShoppingCart aria-hidden="true" /><strong>Le chariot est vide</strong><span>Ajoute du matériel depuis le catalogue.</span></div> : null}
            {cartEquipment.map((equipment) => {
              const Icon = CATEGORY_ICONS[equipment.category];
              return <article key={equipment.code}><span data-category={equipment.category}><Icon aria-hidden="true" /></span><div><strong>{equipment.name}</strong><small>{equipmentDestination(equipment.code)} · {equipment.specification}</small><b>{formatKqCash(equipment.priceCents)}</b></div><button type="button" onClick={() => removeFromCart(equipment.code)} aria-label={`Retirer ${equipment.name}`}><Trash2 /></button></article>;
            })}
          </div>
          {cartValidation?.warnings.length ? <div className={styles.cartWarnings}>{cartValidation.warnings.map((warning) => <p key={warning}><AlertTriangle aria-hidden="true" />{warning}</p>)}</div> : null}
          {cartCodes.length > 0 ? <div className={styles.cartProjection} aria-label="Impact du panier après installation">
            <header><small>Impact après installation</small><strong>{projectionMetrics.length} statistique{projectionMetrics.length > 1 ? "s" : ""} modifiée{projectionMetrics.length > 1 ? "s" : ""}</strong></header>
            {projectionMetrics.map((metric) => <span key={metric.code} data-improved={(metric.code === "power" ? metric.after < metric.before : metric.after > metric.before) || undefined}><small>{metric.label}</small><strong>{metric.value}</strong></span>)}
            {newlyUnlockedRoutes.length > 0 ? <section className={styles.cartRoutes}><small>Filières réellement ouvertes</small><ul>{newlyUnlockedRoutes.map((route) => <li key={route.code}><Check aria-hidden="true" /><span><strong>{route.name}</strong><em>Jury ≥ {route.minimumJuryScore.toFixed(1)}</em></span></li>)}</ul></section> : null}
            {newlyUnlockedLabels.length > 0 ? <section className={styles.cartUnlocks}><small>Nouvelles capacités techniques</small><ul>{newlyUnlockedLabels.map((label) => <li key={label}><Check aria-hidden="true" />{label}</li>)}</ul></section> : null}
            {projectedLoadout.ambiguousSlots.length > 0 || projectedLoadout.blockedCodes.length > 0 ? <p className={styles.projectionNote}><AlertTriangle aria-hidden="true" />Projection prudente : les conflits d’emplacement et les machines aux prérequis manquants ne sont pas ajoutés aux bonus.</p> : null}
          </div> : null}
          <footer className={styles.cartFooter}>
            <div><span>Sous-total</span><strong>{formatKqCash(cartValidation?.totalCents ?? 0)}</strong></div>
            <div><span>Solde après achat</span><strong data-negative={(cartValidation?.cashAfterCents ?? 0) < 0 || undefined}>{formatKqCash(cartValidation?.cashAfterCents ?? snapshot?.cashCents ?? 0)}</strong></div>
            <button type="button" disabled={!cartValidation || cartValidation.errors.length > 0 || cartCareerErrors.length > 0 || pending !== null} onClick={() => setCheckoutOpen(true)}>Valider le panier</button>
            {cartValidation?.errors.map((cartError) => <small key={cartError}>{cartError}</small>)}
            {cartCareerErrors.map(cartError => <small key={cartError}>{cartError}</small>)}
          </footer>
        </aside>

        {cartOpen ? <button type="button" disabled={mutationPending} className={styles.mobileScrim} aria-label="Fermer le panier" onClick={() => setCartOpen(false)} /> : null}
      </div>

      {selectedEquipment ? <aside className={styles.detailPanel} aria-label={`Détails de ${selectedEquipment.name}`}>
        <button type="button" disabled={mutationPending} onClick={() => setSelectedCode(null)} aria-label="Fermer la fiche"><X /></button>
        <EquipmentArtwork equipment={selectedEquipment} level={snapshot?.levels?.[selectedEquipment.code] ?? 1} />
        {selectedEquipment.code === recommendedEquipmentCode ? <em className={styles.recommendedBadge}>Objectif conseillé</em> : null}
        {selectedEquipment.code !== recommendedEquipmentCode && isKqEquipmentSuperseded(selectedEquipment.code, snapshot?.ownedCodes ?? []) ? <em className={styles.alternativeBadge}>Modèle alternatif · un modèle supérieur est déjà acquis</em> : null}
        <small>{KQ_EQUIPMENT_CATEGORY_LABELS[selectedEquipment.category]} · Durable</small>
        <h3>{selectedEquipment.name}</h3>
        <strong className={styles.detailPrice}>{workshopOnly && selectedEquipment.purchasable ? "Dès " : ""}{selectedEquipment.purchasable ? formatKqCash(selectedEquipment.priceCents) : "Équipement fourni"}</strong>
        <p>{selectedEquipment.shortDescription}</p>
        <p>{workshopOnly ? "Machine de transformation : achète-la, installe-la dans son emplacement, puis améliore et entretiens ton atelier." : isKqSharedEquipment(selectedEquipment.code) ? "Machine de transformation de l’atelier commun. Un achat, une installation et un entretien pour toutes les tentes." : buildingScope && isKqBuildingEquipment(selectedEquipment.code) ? `Service de l’entrepôt ${buildingNumber} : un achat au prix affiché pour les tentes ${buildingNumber === 1 ? "1 à 4" : "5 à 8"}. Installation, niveau et usure partagés dans ce bâtiment.` : `Matériel réservé à la tente ${tentNumber}. Achat, installation, niveau et usure propres à cette tente.`}</p>
        <EquipmentBenefits equipment={selectedEquipment} level={snapshot?.levels?.[selectedEquipment.code] ?? 1} />
        {selectedWearRates ? <p>Usure par culture : éco {selectedWearRates.eco} %, équilibré {selectedWearRates.balanced} %, intensif {selectedWearRates.intensive} %. L’intensif use davantage sous 30 % d’état. À 0 %, rachète ce matériel dans ton entrepôt ; ses niveaux sont conservés.{selectedCondition ? ` État actuel : ${selectedCondition.conditionPercent} % · remplacement ${formatKqCash(selectedCondition.replacementCents)}.` : ""}</p> : null}
        {workshopOnly ? <KqWorkshopMachineResults key={selectedEquipment.code} code={selectedEquipment.code} level={snapshot?.levels?.[selectedEquipment.code] ?? 1} history={Boolean(snapshot?.purchasedCodes?.includes(selectedEquipment.code))} /> : null}
        {snapshot?.purchasedCodes?.includes(selectedEquipment.code) ? workshopOnly ? <KqWorkshopMachineSummary key={selectedEquipment.code} code={selectedEquipment.code} level={snapshot.levels?.[selectedEquipment.code] ?? 1} condition={snapshot.maintenance?.[selectedEquipment.code]} installed={snapshot.equippedCodes.includes(selectedEquipment.code)} cashCents={snapshot.cashCents} career={snapshot.career} tentNumber={tentNumber} productionUnits={totalProductionUnits} equipmentScopeVersion={snapshot.equipmentScopeVersion} disabled={pending !== null || selectedCondition?.due} onUpdated={refresh} onBusyChange={setUpgradeBusy} showTiers /> : <KqEquipmentUpgrade maintenanceDue={snapshot.maintenance?.[selectedEquipment.code]?.due} onBusyChange={setUpgradeBusy} equipmentScopeVersion={snapshot.equipmentScopeVersion} key={`${equipmentDestination(selectedEquipment.code)}:${selectedEquipment.code}`} career={snapshot.career} tentNumber={tentNumber} code={selectedEquipment.code} level={snapshot.levels?.[selectedEquipment.code] ?? 1} cashCents={snapshot.cashCents} productionUnits={totalProductionUnits} disabled={pending !== null || selectedCondition?.due} onUpdated={refresh} /> : workshopOnly ? <KqWorkshopTiers key={selectedEquipment.code} code={selectedEquipment.code} cashCents={snapshot?.cashCents ?? 0} career={snapshot?.career} disabled={pending !== null} onBusyChange={setUpgradeBusy} onUpdated={refresh} /> : <><p>Achat au niveau 1. Réglages aux niveaux 1–3, aménagement aux niveaux 4–6, atelier avancé aux niveaux 7–10.</p>{!selectedCareerAccess?.allowed ? <p className={styles.careerGate}>{selectedCareerAccess?.reason ?? "Progression du Chanvrier indisponible."}</p> : null}</>}
        <section className={styles.detailProjection} aria-label="Projection personnalisée dans ton atelier" data-blocked={selectedProjectionBlocked || undefined}>
          <h4>Dans ton atelier</h4>
          {selectedCondition?.due ? <p><AlertTriangle aria-hidden="true" />Cette pièce est hors service : ses bonus sont désactivés. Remplace-la dans ton entrepôt pour retrouver ses effets.</p> : snapshot?.equippedCodes.includes(selectedEquipment.code) ? <p><Check aria-hidden="true" />{workshopOnly?"Cette machine est installée : ses effets s’appliquent à la prochaine transformation.":"Cette pièce est installée : ses bonus seront actifs au lancement de la prochaine culture."}</p> : selectedProjectionBlocked ? <p><AlertTriangle aria-hidden="true" />Projection suspendue : règle d’abord le prérequis ou le conflit d’emplacement signalé.</p> : (
            <>
              {selectedInstalledEquipment ? <p><Settings aria-hidden="true" />Remplacera {selectedInstalledEquipment.name} dans l’emplacement {KQ_EQUIPMENT_SLOT_LABELS[selectedEquipment.slot]}.</p> : null}
              {selectedProjectionMetrics.length > 0 ? <dl>{selectedProjectionMetrics.map((metric) => <div key={metric.code}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl> : <p>Cette pièce complète surtout une chaîne technique sans modifier les statistiques actives.</p>}
              {selectedUnlockedRoutes.length > 0 ? <div className={styles.detailRoutes}><small>Filières complétées</small>{selectedUnlockedRoutes.map((route) => <span key={route.code}><strong>{route.name}</strong><em>Jury ≥ {route.minimumJuryScore.toFixed(1)}</em></span>)}</div> : null}
            </>
          )}
          {!snapshot?.ownedCodes.includes(selectedEquipment.code) ? <small>Projection avec cette pièce et le contenu actuel du panier.</small> : null}
        </section>
        {selectedPaybackScenarios.length > 0 ? <section className={styles.detailPayback} aria-label="Amortissement indicatif de la machine">
          <h4>Repère de rentabilité</h4>
          <p>Lot témoin : {KQ_PLAYER_PAYBACK_REFERENCE.harvestGrams * productionUnits} g · jury {KQ_PLAYER_PAYBACK_REFERENCE.juryScore.toFixed(1)}/10</p>
          <div>{selectedPaybackScenarios.map((scenario) => {
            const investmentProgress = getKqEquipmentInvestmentProgress({
              investmentCents: scenario.remainingInvestmentCents,
              cashCents: snapshot?.cashCents ?? 0,
            });
            return <article key={scenario.route}>
              <header><strong>{scenario.name}</strong><span>{scenario.personalizedPaybackHarvests === 0 ? "Atelier prêt" : `${scenario.personalizedPaybackHarvests?.toLocaleString("fr-FR")} récoltes`}</span></header>
              <dl>
                <div><dt>Surplus par lot</dt><dd>+{formatKqCash(scenario.comparisonDeltaCents)}</dd></div>
                <div><dt>Capital restant</dt><dd>{formatKqCash(scenario.remainingInvestmentCents)}</dd></div>
                {scenario.cartInvestmentCents > 0 ? <div><dt>Déjà au panier</dt><dd>{formatKqCash(scenario.cartInvestmentCents)}</dd></div> : null}
                {scenario.missingAfterCartCents > 0 ? <div><dt>Encore à ajouter</dt><dd>{formatKqCash(scenario.missingAfterCartCents)}</dd></div> : null}
              </dl>
              {scenario.missingAfterCartNames.length > 0 ? <p><strong>Chaîne à compléter :</strong> {scenario.missingAfterCartNames.join(" · ")}</p> : <p><strong>Chaîne financée :</strong> tout le matériel requis est possédé ou au panier.</p>}
              {investmentProgress.targetCents > 0 ? <div className={styles.investmentGoal} data-affordable={investmentProgress.affordable || undefined}>
                <header><span>{investmentProgress.affordable ? "Finançable maintenant" : "Objectif d’épargne"}</span><strong>{investmentProgress.affordable ? "Budget atteint" : `Encore ${formatKqCash(investmentProgress.remainingCents)}`}</strong></header>
                <progress max={100} value={investmentProgress.progressPercent} aria-label={`Épargne pour ${scenario.name}`} />
                <small>{formatKqCash(investmentProgress.availableCents)} disponibles sur {formatKqCash(investmentProgress.targetCents)}</small>
              </div> : <p><strong>Aucun achat :</strong> la chaîne est déjà dans ton atelier.</p>}
              {scenario.missingAfterCartCodes.length > 0 ? <><button type="button" className={styles.chainCartButton} disabled={pending !== null || scenario.missingAfterCartCodes.some(code => !snapshot?.career || !getChanvrierEquipmentAccess(snapshot.career, code).allowed)} onClick={() => addEquipmentChainToCart({ codes: scenario.missingAfterCartCodes, route: scenario.route, routeName: scenario.name, equipmentCode: selectedEquipment.code })}><ShoppingCart aria-hidden="true" />Préparer la chaîne · {formatKqCash(scenario.missingAfterCartCents)}</button>{scenario.missingAfterCartCodes.filter(code => !snapshot?.career || !getChanvrierEquipmentAccess(snapshot.career, code).allowed).map(code => <p className={styles.careerGate} key={code}>{getKqEquipmentDefinition(code)?.name} : {snapshot?.career ? getChanvrierEquipmentAccess(snapshot.career, code).reason : "progression indisponible."}</p>)}</> : null}
            </article>;
          })}</div>
          <small>Estimation face au lot brut, recalculée avec tes machines et ton panier. Le capital restant inclut les articles non encore achetés. La note, le poids, le niveau des machines, la réputation, la demande et les incidents changent le résultat. Les gammes avancées exigent aussi des ventes précédentes.</small>
        </section> : null}
        <section><h4>Contrepartie</h4><p>{selectedEquipment.tradeoff}</p></section>
        <section>
          <h4>Fiche matériel</h4>
          <p>{selectedEquipment.specification} · {selectedEquipment.powerWatts} W · {equipmentDestination(selectedEquipment.code)}</p>
          <small>Emplacement : {KQ_EQUIPMENT_SLOT_LABELS[selectedEquipment.slot]} · un modèle actif · {equipmentDestination(selectedEquipment.code)}</small>
        </section>
        {(selectedEquipment.requirements ?? []).map((requirement) => <p className={styles.requirement} key={requirement.label}><AlertTriangle aria-hidden="true" />Nécessite : {requirement.label}</p>)}
        {snapshot?.ownedCodes.includes(selectedEquipment.code) ? <button type="button" className={styles.detailCta} disabled={pending !== null || mutationPending || (selectedCondition?.due ? !onOpenWorkshop : snapshot.equippedCodes.includes(selectedEquipment.code) || !selectedEquipment.purchasable || !selectedRequirementState?.compatible)} onClick={() => onOpenWorkshop ? onOpenWorkshop(selectedEquipment.code) : void equip(selectedEquipment.code)}>{selectedCondition?.due ? "Remplacer dans l’entrepôt" : snapshot.equippedCodes.includes(selectedEquipment.code) ? "Déjà équipé" : !selectedEquipment.purchasable ? "Équipement de départ fourni" : !selectedRequirementState?.compatible ? "Prérequis manquant" : workshopOnly ? "Placer dans l’atelier" : "Équiper maintenant"}</button> : !workshopOnly ? <button type="button" className={styles.detailCta} disabled={!selectedEquipment.purchasable || !selectedCareerAccess?.allowed || cartCodes.includes(selectedEquipment.code) || pending !== null} onClick={() => addToCart(selectedEquipment.code)}>{cartCodes.includes(selectedEquipment.code) ? "Déjà au panier" : !selectedCareerAccess?.allowed ? "À débloquer" : "Ajouter au panier"}</button> : null}
      </aside> : null}

      {checkoutOpen && cartValidation ? <div className={styles.checkoutOverlay} role="presentation" onClick={() => { if (!mutationPending) setCheckoutOpen(false); }}><section role="alertdialog" aria-modal="true" aria-labelledby="checkout-title" onClick={(event) => event.stopPropagation()}>
        <small>Dernière vérification</small><h3 id="checkout-title">Confirmer l’investissement</h3>
        <p>{workshopOnly?"Ces machines rejoignent ton atelier de transformation. Installe-les après l’achat pour les utiliser.":<>Le matériel de culture est destiné à la tente {tentNumber}.{buildingScope?` Les services équipent l’entrepôt ${buildingNumber}, pour ses quatre emplacements.`:""} Les machines de transformation rejoignent l’atelier commun.</>}</p>
        {error ? <p className={styles.checkoutError} role="alert"><AlertTriangle aria-hidden="true" />{error}</p> : null}
        <div>{cartEquipment.map((equipment) => <p key={equipment.code}><span>{equipment.name} · {equipmentDestination(equipment.code)}</span><strong>{formatKqCash(equipment.priceCents)}</strong></p>)}</div>
        {cartEquipment.filter((equipment) => equipment.category === "security").map((equipment) => <p className={styles.checkoutWarning} key={`charges-${equipment.code}`}><AlertTriangle aria-hidden="true" />{equipment.name} · {equipmentDestination(equipment.code)} : {equipment.tradeoff}</p>)}
        {cartValidation.warnings.map((warning) => <p className={styles.checkoutWarning} key={warning}><AlertTriangle aria-hidden="true" />{warning}</p>)}
        <section className={styles.checkoutImpact} aria-label="Bénéfices projetés après installation">
          <h4>Ce que cet investissement change</h4>
          {projectionMetrics.length > 0 ? <ul>{projectionMetrics.map((metric) => <li key={metric.code}><span>{metric.label}</span><strong>{metric.value}</strong></li>)}</ul> : null}
          {newlyUnlockedRoutes.length > 0 ? <div className={styles.checkoutRoutes}><small>Nouvelles filières</small>{newlyUnlockedRoutes.map((route) => <span key={route.code}><strong>{route.name}</strong><em>note jury ≥ {route.minimumJuryScore.toFixed(1)}</em></span>)}</div> : null}
          {newlyUnlockedLabels.length > 0 ? <p><Check aria-hidden="true" /><span><small>Nouvelles capacités</small><strong>{newlyUnlockedLabels.join(" · ")}</strong></span></p> : null}
          <em>L’achat réserve le matériel ; ses effets commencent après installation.</em>
        </section>
        <dl><div><dt>Total</dt><dd>{formatKqCash(cartValidation.totalCents)}</dd></div><div><dt>Solde après achat</dt><dd>{formatKqCash(cartValidation.cashAfterCents)}</dd></div></dl>
        {cartCareerErrors.map(cartError => <p className={styles.checkoutWarning} key={cartError}>{cartError}</p>)}
        <footer><button type="button" disabled={mutationPending} onClick={() => setCheckoutOpen(false)}>Retour au panier</button><button type="button" disabled={mutationPending || cartCareerErrors.length > 0} onClick={() => void purchase()}>{pending === "purchase" ? "Commande en cours…" : "Confirmer l’achat"}</button></footer>
      </section></div> : null}

      {purchaseResult ? <div className={styles.purchaseOverlay}><section role="dialog" aria-modal="true" aria-labelledby="equipment-purchase-title">
        <span className={styles.purchaseIcon}><Package aria-hidden="true" /></span>
        <small>Commande validée</small><h3 id="equipment-purchase-title">Le matériel est à toi.</h3>
        <p>« Ça rentrait pas dans le coffre, mais j’ai signé quand même. » — Loïc</p>
        <p className={styles.installHint}><Settings aria-hidden="true" /> Acheté ne veut pas dire installé : active chaque pièce pour appliquer ses bonus. Un équipement remplace l’ancien dans le même emplacement.</p>
        <div className={styles.purchaseEquipmentList}>{purchaseResult.equipmentCodes.map((code) => {
          const equipment = getKqEquipmentDefinition(code);
          const equipped = snapshot?.equippedCodes.includes(code) ?? false;
          const requirementState = equipment ? getKqEquipmentRequirementState({
            equipment,
            ownedCodes: snapshot?.ownedCodes ?? [],
          }) : null;
          return <article key={code} data-equipped={equipped || undefined} data-blocked={!requirementState?.compatible || undefined}>
            <span>
              <strong>{equipment?.name ?? code}</strong>
              <small>{equipment ? `${KQ_EQUIPMENT_SLOT_LABELS[equipment.slot]} · ${equipment.specification}` : "Équipement durable acquis."}</small>
              {equipment ? <ul>{getKqEquipmentImpactLabels(equipment).map((impact) => <li key={impact}><Check aria-hidden="true" />{impact}</li>)}</ul> : null}
              <em>{equipped ? "Bonus actifs dans l’atelier" : !requirementState?.compatible ? `En réserve · ${equipment?.requirements?.map((requirement) => requirement.label).join(" ou ") ?? "prérequis manquant"}` : "À installer pour activer ces avantages"}</em>
            </span>
            <button type="button" disabled={equipped || !requirementState?.compatible || pending !== null || mutationPending} onClick={() => onOpenWorkshop ? onOpenWorkshop(code) : void equip(code)}>{equipped ? <><Check aria-hidden="true" /> Installé</> : !requirementState?.compatible ? "Prérequis" : "Installer"}</button>
          </article>;
        })}</div>
        <b>{formatKqCash(purchaseResult.totalPriceCents)} investis · {formatKqCash(purchaseResult.cashAfterCents)} restants</b>
        <footer><button type="button" disabled={mutationPending} onClick={() => setPurchaseResult(null)}>Continuer les achats</button><button type="button" disabled={mutationPending} onClick={onClose}>{backLabel}</button></footer>
      </section></div> : null}
    </section>
  );
}
