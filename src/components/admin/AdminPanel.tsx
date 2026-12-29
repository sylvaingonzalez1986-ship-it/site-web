"use client";

import { AdminMarketShelf } from "@/components/admin/AdminMarketShelf";
import { ProductAromaField } from "@/components/admin/ProductAromaField";
import { ProductStockNoticeField } from "@/components/admin/ProductStockNoticeField";
import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent } from "react";
import dynamic from "next/dynamic";
import Link from "@/components/navigation/NavigationLink";
import { ArrowUpRight, LogOut, RefreshCw, Save, Settings2 } from "lucide-react";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { readAdminView, writeAdminViewQuery, type AdminTab, type AdminView } from "@/lib/admin-view";
import styles from "./AdminWorkspace.module.css";
import { useRouter } from "@/components/navigation/NavigationFeedback";
import { defaultStore } from "@/data/default-store";
import { AdminTextCarousel } from "@/components/admin/AdminTextCarousel";
import { AdminSeasonGalleryManager } from "@/components/admin/AdminSeasonGalleryManager";
import { AdminPromosPanel } from "@/components/admin/AdminPromosPanel";
import { AdminWorkQueue } from "@/components/admin/AdminWorkQueue";
import { AdminOrderDetailModal } from "@/components/admin/AdminOrderDetailModal";
import {
  FRENCH_DEPARTMENTS,
  FRENCH_REGIONS,
  getDepartmentByName,
} from "@/data/france-geo";
import {
  PRODUCER_CLIMATE_OPTIONS,
  PRODUCER_SOIL_OPTIONS,
} from "@/data/producer-taxonomies";
import {
  PRODUCT_CULTURE_LABELS,
  PRODUCT_CULTURE_TYPES,
  VAT_RATE_OPTIONS,
  categoryLabels,
  isProductCultureModeEligible,
  type Product,
  type ProductCategory,
  type ProductCultureType,
  type VatRate,
} from "@/data/products";
import { handleAdminTextPaste } from "@/lib/admin-text-input";
import { ADMIN_ORDER_QUEUES, countAdminOrderQueues, getAdminOrderQueue, type AdminOrderQueue } from "@/lib/admin-order-queue";
import { getAdminOrderPatch, type AdminOrderEdit } from "@/lib/admin-order-edit";
import { buildBitcoinPaymentsCsv, escapeOrderCsvCell } from "@/lib/admin-orders-csv";
import { BLOG_CATEGORY_LABELS } from "@/lib/blog-categories";
import { canArchiveIncompleteOrder } from "@/lib/order-lifecycle";
import { PRODUCT_IMAGE_MAX_COUNT } from "@/lib/product-image-policy";
import type { SwissBitcoinPaymentSummary } from "@/lib/swiss-bitcoin-pay-types";
import {
  BLOG_CATEGORY_OPTIONS,
  ORDER_STATUS_OPTIONS,
  PRODUCER_CULTURE_LABELS,
  PRODUCER_CULTURE_TYPES,
  type BlogPost,
  type BlogCategory,
  type CmsOrder,
  type CmsStore,
  type OrderStatus,
  type Producer,
  type ProducerCultureType,
} from "@/types/store";

function hasPendingBitcoinArchive(order: CmsOrder): boolean {
  return Boolean(order.swissBitcoinArchiveRequestedAt) && !order.archivedAt && order.paymentState !== "paid";
}

function needsBitcoinUpdate(order: CmsOrder): boolean {
  return hasPendingBitcoinArchive(order) || (order.paymentProvider === "swiss_bitcoin_pay" &&
    !order.archivedAt && order.paymentState === "pending");
}

function mergePaymentUpdate(local: CmsOrder, fresh: CmsOrder): CmsOrder {
  return {
    ...local,
    paymentProvider: fresh.paymentProvider,
    paymentState: fresh.paymentState,
    paymentReviewRequired: fresh.paymentReviewRequired,
    paymentReviewReason: fresh.paymentReviewReason,
    vivaOrderCode: fresh.vivaOrderCode,
    vivaTransactionId: fresh.vivaTransactionId,
    swissBitcoinCardStartedAt: fresh.swissBitcoinCardStartedAt,
    swissBitcoinArchiveRequestedAt: fresh.swissBitcoinArchiveRequestedAt,
    archivedAt: fresh.archivedAt,
    status: fresh.status,
    trackingNumber: fresh.trackingNumber,
  };
}

const productCategoryOptions = Object.keys(categoryLabels) as ProductCategory[];
const blogCategoryOptions = [...BLOG_CATEGORY_OPTIONS];

const AdminPanelLoading = () => (
  <div className="cartoon-border bg-cream p-8">
    <div className="h-8 w-1/3 animate-pulse rounded bg-[#e8e3da]" />
    <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-[#e8e3da]" />
  </div>
);

const AdminPagesPanel = dynamic(() => import("@/components/admin/AdminPagesPanel").then((m) => m.AdminPagesPanel), { loading: AdminPanelLoading });
const AdminSalesDashboardPanel = dynamic(() => import("@/components/admin/AdminSalesDashboardPanel").then((m) => m.AdminSalesDashboardPanel), { loading: AdminPanelLoading });
const AdminSupportPanel = dynamic(() => import("@/components/admin/AdminSupportPanel").then((m) => m.AdminSupportPanel), { loading: AdminPanelLoading });
const AdminCustomersPanel = dynamic(() => import("@/components/admin/AdminCustomersPanel").then((m) => m.AdminCustomersPanel), { loading: AdminPanelLoading });
const AdminReferralsPanel = dynamic(() => import("@/components/admin/AdminReferralsPanel").then((m) => m.AdminReferralsPanel), { loading: AdminPanelLoading });
const AdminBlogCommentsPanel = dynamic(() => import("@/components/admin/AdminBlogCommentsPanel").then((m) => m.AdminBlogCommentsPanel), { loading: AdminPanelLoading });
const AdminContestPanel = dynamic(() => import("@/components/admin/AdminContestPanel").then((m) => m.AdminContestPanel), { loading: AdminPanelLoading });
const AdminGamePanel = dynamic(() => import("@/components/admin/AdminGamePanel").then((m) => m.AdminGamePanel), { loading: AdminPanelLoading });
const AdminMissionsPanel = dynamic(() => import("@/components/admin/AdminMissionsPanel").then((m) => m.AdminMissionsPanel), { loading: AdminPanelLoading });
const AdminLotteryPanel = dynamic(() => import("@/components/admin/AdminLotteryPanel").then((m) => m.AdminLotteryPanel), { loading: AdminPanelLoading });
const AdminMailingPanel = dynamic(() => import("@/components/admin/AdminMailingPanel").then((m) => m.AdminMailingPanel), { loading: AdminPanelLoading });
const AdminPrintfulPanel = dynamic(() => import("@/components/admin/AdminPrintfulPanel").then((m) => m.AdminPrintfulPanel), { loading: AdminPanelLoading });
const BlogImageUpload = dynamic(() => import("@/components/admin/BlogImageUpload").then((m) => m.BlogImageUpload));
const ProductAnalysisUpload = dynamic(() => import("@/components/admin/ProductAnalysisUpload").then((m) => m.ProductAnalysisUpload));
const ProductImageUpload = dynamic(() => import("@/components/admin/ProductImageUpload").then((m) => m.ProductImageUpload));
const ProductVideoUpload = dynamic(() => import("@/components/admin/ProductVideoUpload").then((m) => m.ProductVideoUpload));
const ProducerImageUpload = dynamic(() => import("@/components/admin/ProducerImageUpload").then((m) => m.ProducerImageUpload));
const orderStatusLabels: Record<OrderStatus, string> = {
  new: "Nouvelle",
  pending_payment: "Paiement en attente",
  paid: "Payée",
  processing: "En préparation",
  shipped: "Expédiée",
  cancelled: "Annulée",
};

function getOrderStatusColorClass(status: OrderStatus): string {
  switch (status) {
    case "pending_payment":
      return "bg-[#ffe8e8] text-[#7a1010]";
    case "paid":
    case "processing":
      return "bg-[#fff1db] text-[#7c4a00]";
    case "shipped":
      return "bg-[#e8f7f2] text-[#0f5b3f]";
    case "cancelled":
      return "bg-[#ffe8e8] text-[#7a1010]";
    default:
      return "bg-[#f7f4ee] text-ink";
  }
}

function getPaymentStateColorClass(paymentState: CmsOrder["paymentState"]): string {
  switch (paymentState) {
    case "pending":
      return "bg-[#ffe8e8] text-[#7a1010]";
    case "paid":
      return "bg-[#fff1db] text-[#7c4a00]";
    case "failed":
      return "bg-[#ffe8e8] text-[#7a1010]";
    default:
      return "bg-[#f7f4ee] text-ink";
  }
}
function formatProducerLocation(department: string, region: string): string {
  return [department.trim(), region.trim()].filter(Boolean).join(", ") || "France";
}

function parseProducerCertificationsInput(value: string): string[] {
  const nextValues: string[] = [];
  const seen = new Set<string>();

  for (const rawValue of value.split(",")) {
    const certification = rawValue.trim();
    const key = certification.toLowerCase();
    if (!certification || seen.has(key)) {
      continue;
    }
    seen.add(key);
    nextValues.push(certification);
  }

  return nextValues;
}

function makeProduct(): Product {
  return {
    id: `product-${Date.now()}`,
    name: "Nouveau produit",
    category: "fleurs",
    cultureMode: "greenhouse",
    price: 0,
    vatRate: 20,
    weightGrams: undefined,
    image: "/product_flower.jpg",
    images: ["/product_flower.jpg"],
    analysisPdf: undefined,
    description: "Description du produit",
    badge: "",
    featuredInPopup: false,
    bonusPoints: undefined,
  };
}

function getDefaultCultureModeForCategory(
  category: ProductCategory,
): ProductCultureType | undefined {
  if (!isProductCultureModeEligible(category)) {
    return undefined;
  }

  return "greenhouse";
}

function makeProducer(): Producer {
  return {
    id: `producer-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
    name: "Nouveau producteur",
    description: "Presentation du producteur partenaire.",
    image: "/product_flower.jpg",
    location: "France",
    department: "",
    region: "",
    website: "",
    socialLinks: {
      instagram: "",
      facebook: "",
      tiktok: "",
    },
    cultureType: [],
    climate: "",
    soil: "",
    altitude: "",
    certifications: [],
    speciality: "",
    philosophy: "",
    experience: "",
    founded: "",
  };
}

function makeVariantOption(nextIndex: number): NonNullable<Product["variantOptions"]>[number] {
  return {
    id: `variant-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
    label: `Format ${nextIndex}`,
    price: 0,
    enabled: true,
    inStock: true,
  };
}

function sanitizeBlogSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function generateUniqueBlogSlug(
  posts: BlogPost[],
  source: string,
  currentId?: string,
): string {
  const base = sanitizeBlogSlug(source) || `article-${Date.now().toString().slice(-8)}`;
  let candidate = base;
  let suffix = 2;

  while (
    posts.some((post) => post.slug === candidate && (!currentId || post.id !== currentId))
  ) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function makeBlogPost(existingPosts: BlogPost[]): BlogPost {
  const now = new Date().toISOString();
  const id = `blog-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
  const title = "Nouvel article";
  const slug = generateUniqueBlogSlug(existingPosts, title, id);

  return {
    id,
    title,
    slug,
    excerpt: "Resume de l'article",
    content: "Contenu de l'article.",
    coverImage: "/product_flower.jpg",
    category: "guide",
    published: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function AdminPanel({ initialView, showContest }: { initialView: AdminView; showContest: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<CmsStore>(() => ({
    ...defaultStore,
    // Keep the first SSR/CSR render identical to avoid hydration mismatch.
    updatedAt: "",
  }));
  const [status, setStatus] = useState<string>("Chargement...");
  const [saving, setSaving] = useState(false);
  const [storeConflict, setStoreConflict] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const archivingOrders = useRef(new Set<string>());
  const [archivingOrderIds, setArchivingOrderIds] = useState<string[]>([]);
  const [archiveErrors, setArchiveErrors] = useState<Record<string, string>>({});
  const [orderEdits, setOrderEdits] = useState<Record<string, AdminOrderEdit>>({});
  const [orderSaveFeedback, setOrderSaveFeedback] = useState<Record<string, { error: boolean; message: string }>>({});
  const orderWriteInFlight = useRef(false);
  const orderWriteVersion = useRef(0);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeUnavailable, setStoreUnavailable] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"all" | OrderStatus>("all");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [collectionOverrides, setCollectionOverrides] = useState<Partial<CmsStore["content"]["logistics"]["mondialRelay"]>>({});
  const [exportingMr, setExportingMr] = useState(false);
  const [exportMrError, setExportMrError] = useState<string | null>(null);
  const [bitcoinPayments, setBitcoinPayments] = useState<Record<string, SwissBitcoinPaymentSummary[]> | null>(null);
  const [loadingBitcoinPayments, setLoadingBitcoinPayments] = useState(true);
  const [selectedBlogId, setSelectedBlogId] = useState<string | null>(null);
  const [selectedProducerId, setSelectedProducerId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const closeOrderDetail = useCallback(() => setSelectedOrderId(null), []);
  const [{ tab: activeTab, queue: orderQueue }, setAdminView] = useState(initialView);
  const [visitedContest, setVisitedContest] = useState(initialView.tab === "concours");
  const [visitedGame, setVisitedGame] = useState(initialView.tab === "jeu");
  const workCounts = useMemo(() => countAdminOrderQueues(draft.orders), [draft.orders]);

  const applyView = useCallback((view: AdminView) => {
    setAdminView(view);
    if (view.tab === "concours") setVisitedContest(true);
    if (view.tab === "jeu") setVisitedGame(true);
    setSelectedOrderId(null);
  }, []);

  useEffect(() => {
    const onHistory = () => applyView(readAdminView(window.location.search, showContest));
    window.addEventListener("popstate", onHistory);
    return () => window.removeEventListener("popstate", onHistory);
  }, [applyView, showContest]);

  const navigateAdmin = (view: AdminView) => {
    const url = new URL(window.location.href);
    const query = writeAdminViewQuery(view);
    if (query !== url.search) {
      url.search = query;
      url.hash = "";
      window.history.pushState(null, "", url);
    }
    applyView(view);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const openOrdersFromWork = (queue: AdminOrderQueue | null) => {
    setOrderSearch("");
    setOrderStatusFilter("all");
    setOrderDateFrom("");
    setOrderDateTo("");
    navigateAdmin({ tab: "commandes", queue });
    document.getElementById("admin-content")?.focus({ preventScroll: true });
  };

  const updatedLabel = useMemo(() => {
    if (!draft.updatedAt) {
      return "-";
    }

    return new Date(draft.updatedAt).toLocaleString("fr-FR");
  }, [draft.updatedAt]);

  const filteredOrders = useMemo(() => {
    const search = orderSearch.trim().toLowerCase();
    const from = orderDateFrom ? new Date(`${orderDateFrom}T00:00:00`).getTime() : null;
    const to = orderDateTo ? new Date(`${orderDateTo}T23:59:59`).getTime() : null;

    return draft.orders.filter((order) => {
      if (orderQueue && getAdminOrderQueue(order) !== orderQueue) return false;
      if (orderStatusFilter !== "all" && order.status !== orderStatusFilter) {
        return false;
      }

      const createdAt = new Date(order.createdAt).getTime();
      if (from && createdAt < from) {
        return false;
      }
      if (to && createdAt > to) {
        return false;
      }

      if (!search) {
        return true;
      }

      const inOrderId = order.id.toLowerCase().includes(search);
      const inItems = order.items.some((item) => item.name.toLowerCase().includes(search));
      const inCustomerEmail = (order.customerEmail ?? "").toLowerCase().includes(search);
      const inCustomerName = (order.customerName ?? "").toLowerCase().includes(search);
      const inCustomerId = (order.customerId ?? "").toLowerCase().includes(search);
      return inOrderId || inItems || inCustomerEmail || inCustomerName || inCustomerId;
    });
  }, [draft.orders, orderDateFrom, orderDateTo, orderQueue, orderSearch, orderStatusFilter]);

  const hasPendingOrderEdits = draft.orders.some((order) =>
    Object.keys(getAdminOrderPatch(order, orderEdits[order.id] ?? {})).length > 0,
  );

  useEffect(() => {
    if (!hasPendingOrderEdits && !storeConflict) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [hasPendingOrderEdits, storeConflict]);

  const selectedBlog = useMemo(
    () => draft.blog.find((post) => post.id === selectedBlogId) ?? null,
    [draft.blog, selectedBlogId],
  );
  const selectedOrder = useMemo(
    () => draft.orders.find((order) => order.id === selectedOrderId) ?? null,
    [draft.orders, selectedOrderId],
  );
  const pendingBitcoinIds = draft.orders.filter(needsBitcoinUpdate).map((order) => order.id).join(",");

  const productsWithIndex = useMemo(
    () => draft.products.map((product, index) => ({ product, index })),
    [draft.products],
  );
  const ownProducts = useMemo(
    () => productsWithIndex.filter(({ product }) => !product.producerId && !product.isPack && !product.id.startsWith("printful-")),
    [productsWithIndex],
  );
  const partnerProducts = useMemo(
    () => productsWithIndex.filter(({ product }) => Boolean(product.producerId) && !product.isPack && !product.id.startsWith("printful-")),
    [productsWithIndex],
  );
  const ownProducer = draft.content.boutique.ownProducer;
  const selectedProducer = useMemo(
    () => draft.producers.find((producer) => producer.id === selectedProducerId) ?? null,
    [draft.producers, selectedProducerId],
  );
  const selectedProducerIndex = useMemo(
    () => draft.producers.findIndex((producer) => producer.id === selectedProducerId),
    [draft.producers, selectedProducerId],
  );
  const selectedProducerProducts = useMemo(
    () =>
      partnerProducts.filter(
        ({ product }) => Boolean(product.producerId) && product.producerId === selectedProducerId,
      ),
    [partnerProducts, selectedProducerId],
  );
  const selectedProducerClimateInList = useMemo(
    () =>
      Boolean(
        selectedProducer?.climate &&
          PRODUCER_CLIMATE_OPTIONS.some((option) => option.value === selectedProducer.climate),
      ),
    [selectedProducer],
  );
  const selectedProducerSoilInList = useMemo(
    () =>
      Boolean(
        selectedProducer?.soil &&
          PRODUCER_SOIL_OPTIONS.some((option) => option.value === selectedProducer.soil),
      ),
    [selectedProducer],
  );
  const ownProducerClimateInList = useMemo(
    () =>
      Boolean(
        ownProducer?.climate &&
          PRODUCER_CLIMATE_OPTIONS.some((option) => option.value === ownProducer.climate),
      ),
    [ownProducer],
  );
  const ownProducerSoilInList = useMemo(
    () =>
      Boolean(
        ownProducer?.soil &&
          PRODUCER_SOIL_OPTIONS.some((option) => option.value === ownProducer.soil),
      ),
    [ownProducer],
  );

  const loadPaymentHistory = useCallback(async (refreshOrderId?: string) => {
    setLoadingBitcoinPayments(true);
    const version = orderWriteVersion.current;
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!response.ok) throw new Error("Historique indisponible");
      const data = await response.json() as {
        orders: CmsOrder[];
        bitcoinPayments?: Record<string, SwissBitcoinPaymentSummary[]> | null;
      };
      setBitcoinPayments(data.bitcoinPayments ?? null);
      if (refreshOrderId && !orderWriteInFlight.current && version === orderWriteVersion.current) {
        const updatedOrder = data.orders.find((order) => order.id === refreshOrderId);
        if (updatedOrder) {
          setDraft((current) => ({
            ...current,
            orders: current.orders.map((order) => order.id === refreshOrderId
              ? mergePaymentUpdate(order, updatedOrder) : order),
          }));
        }
      }
    } catch {
      setBitcoinPayments(null);
    } finally {
      setLoadingBitcoinPayments(false);
    }
  }, []);

  const loadStore = useCallback(async () => {
    setLoadingStore(true);
    setStatus("Chargement...");
    void loadPaymentHistory();
    try {
      const response = await fetch("/api/admin/store", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as CmsStore;
      setDraft(data);
      setStoreConflict(false);
      setStoreUnavailable(false);
      setOrderEdits({});
      setOrderSaveFeedback({});
      setSelectedBlogId((current) => {
        if (current && data.blog.some((post) => post.id === current)) return current;
        return data.blog[0]?.id ?? null;
      });
      setStatus("Données chargées.");
    } catch {
      setStoreUnavailable(true);
      setStatus("Impossible de charger les données.");
    } finally {
      setLoadingStore(false);
    }
  }, [loadPaymentHistory]);

  const handlePasteCapture = (event: ClipboardEvent<HTMLElement>) => {
    handleAdminTextPaste(event, (replacementCount) => {
      setStatus(
        `Collage bloqué: ${replacementCount} caractère(s) � détecté(s). ` +
          "Recopie le texte depuis une source UTF-8 propre avant de sauvegarder.",
      );
    });
  };

  useEffect(() => {
    void loadStore();
  }, [loadStore]);

  useEffect(() => {
    if ((activeTab !== "commandes" && activeTab !== "a-traiter") || !pendingBitcoinIds) return;
    const ids = new Set(pendingBitcoinIds.split(","));
    const controller = new AbortController();
    let checking = false;

    const checkPayments = async () => {
      if (checking || orderWriteInFlight.current || document.visibilityState !== "visible") return;
      checking = true;
      const version = orderWriteVersion.current;
      try {
        const response = await fetch("/api/admin/orders", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const { orders, bitcoinPayments: history } = await response.json() as {
          orders?: CmsOrder[];
          bitcoinPayments?: Record<string, SwissBitcoinPaymentSummary[]> | null;
        };
        if (controller.signal.aborted || version !== orderWriteVersion.current || !Array.isArray(orders)) return;
        if (history) setBitcoinPayments(history);
        const returned = new Map(orders.filter((order) => ids.has(order.id)).map((order) => [order.id, order]));
        const removed = new Set([...ids].filter((id) => !returned.has(id)));
        setDraft((current) => ({
          ...current,
          orders: current.orders.flatMap((order) => {
            if (!ids.has(order.id) || !needsBitcoinUpdate(order)) return [order];
            const fresh = returned.get(order.id);
            return fresh ? [mergePaymentUpdate(order, fresh)] : [];
          }),
        }));
        setSelectedOrderId((current) => current && removed.has(current) ? null : current);
      } catch {
        // Keep the current payment state visible until the next check succeeds.
      } finally {
        checking = false;
      }
    };

    const timer = window.setInterval(() => void checkPayments(), 20_000);
    const onVisibilityChange = () => void checkPayments();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onVisibilityChange);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onVisibilityChange);
    };
  }, [activeTab, pendingBitcoinIds]);

  useEffect(() => {
    if (draft.blog.length === 0) {
      if (selectedBlogId !== null) {
        setSelectedBlogId(null);
      }
      return;
    }

    if (!selectedBlogId || !draft.blog.some((post) => post.id === selectedBlogId)) {
      setSelectedBlogId(draft.blog[0].id);
    }
  }, [draft.blog, selectedBlogId]);

  useEffect(() => {
    if (draft.producers.length === 0) {
      if (selectedProducerId !== null) {
        setSelectedProducerId(null);
      }
      return;
    }

    if (!selectedProducerId || !draft.producers.some((producer) => producer.id === selectedProducerId)) {
      setSelectedProducerId(draft.producers[0].id);
    }
  }, [draft.producers, selectedProducerId]);

  const saveStore = async () => {
    if (loadingStore || saving || storeConflict || orderWriteInFlight.current || archivingOrders.current.size > 0) return;
    setSaving(true);
    setStatus("Sauvegarde en cours...");

    const nextDraft: CmsStore = {
      ...draft,
      products: draft.products.map((product) => {
        if (product.isPack || product.id.startsWith("printful-")) {
          return product;
        }

        if (!isProductCultureModeEligible(product.category)) {
          if (!product.cultureMode) {
            return product;
          }
          return { ...product, cultureMode: undefined };
        }

        if (product.cultureMode) {
          return product;
        }

        return {
          ...product,
          cultureMode: getDefaultCultureModeForCategory(product.category),
        };
      }),
    };

    try {
      const response = await fetch("/api/admin/store", {
        method: "PUT",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(nextDraft),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string; code?: string } | null;
        if (response.status === 409 && payload?.code === "stale_store") setStoreConflict(true);
        setStatus(payload?.error ?? "Erreur de sauvegarde.");
        return;
      }

      const saved = (await response.json()) as CmsStore;
      setDraft(saved);
      setStatus(saved.adminSaveWarning ?? "Sauvegarde effectuée.");
    } catch {
      setStatus("Connexion interrompue. Vérifie la dernière sauvegarde avant de réessayer.");
    } finally {
      setSaving(false);
    }
  };

  const editOrder = (orderId: string, patch: AdminOrderEdit) => {
    setOrderEdits((current) => ({ ...current, [orderId]: { ...current[orderId], ...patch } }));
    setOrderSaveFeedback((current) => {
      const next = { ...current };
      delete next[orderId];
      return next;
    });
  };

  const clearOrderEdit = (orderId: string) => {
    setOrderEdits((current) => {
      const next = { ...current };
      delete next[orderId];
      return next;
    });
    setOrderSaveFeedback((current) => {
      const next = { ...current };
      delete next[orderId];
      return next;
    });
  };

  const saveOrderStatus = async (order: CmsOrder) => {
    const patch = getAdminOrderPatch(order, orderEdits[order.id] ?? {});
    if (orderWriteInFlight.current || loadingStore || saving || archivingOrders.current.has(order.id) ||
        Object.keys(patch).length === 0) return;
    if ((patch.status === "processing" || patch.status === "shipped") && order.customerEmail &&
        !window.confirm(`Passer la commande ${order.id} à « ${orderStatusLabels[patch.status]} » ? Un e-mail peut être envoyé au client.`)) return;

    orderWriteInFlight.current = true;
    orderWriteVersion.current += 1;
    setUpdatingOrderId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Impossible d’enregistrer la commande.");
      }

      const updated = (await response.json()) as CmsOrder;
      if (updated?.id !== order.id) throw new Error("Enregistrement non confirmé. Vérifie la commande.");
      setDraft((current) => ({
        ...current,
        orders: current.orders.map((item) => (item.id === updated.id ? updated : item)),
      }));
      clearOrderEdit(order.id);
      setStatus(`Commande ${updated.id} enregistrée.`);
      setOrderSaveFeedback((current) => ({ ...current, [order.id]: { error: false, message: "Modifications enregistrées." } }));
    } catch (error) {
      const message = error instanceof TypeError
        ? "Connexion interrompue. Vérifie le statut avant de réessayer."
        : error instanceof Error ? error.message : "Impossible d’enregistrer la commande.";
      setOrderSaveFeedback((current) => ({ ...current, [order.id]: { error: true, message } }));
    } finally {
      orderWriteInFlight.current = false;
      setUpdatingOrderId(null);
    }
  };

  const markOrderAsPaid = async (orderId: string) => {
    if (orderWriteInFlight.current || loadingStore || saving || archivingOrders.current.has(orderId)) return;
    if (!window.confirm(`Confirmer que le paiement de ${orderId} a bien été reçu ? Cette action peut générer une facture.`)) return;
    orderWriteInFlight.current = true;
    orderWriteVersion.current += 1;
    setUpdatingOrderId(orderId);
    setStatus(`Validation manuelle du paiement ${orderId}...`);

    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentState: "paid" }),
      });

      if (!response.ok) {
        setStatus("Erreur de validation paiement.");
        return;
      }

      const updated = (await response.json()) as CmsOrder;
      setDraft((current) => ({
        ...current,
        orders: current.orders.map((item) => (item.id === updated.id ? updated : item)),
      }));
      setStatus(`Commande ${updated.id} marquee payee.`);
    } catch {
      setStatus("Validation non confirmée. Vérifie le paiement avant de réessayer.");
    } finally {
      orderWriteInFlight.current = false;
      setUpdatingOrderId(null);
    }
  };

  const removeIncompleteOrder = async (order: CmsOrder) => {
    if (loadingStore || saving || orderWriteInFlight.current || !canArchiveIncompleteOrder(order) || hasPendingBitcoinArchive(order) || archivingOrders.current.has(order.id)) return;

    const confirmMessage = order.paymentProvider === "swiss_bitcoin_pay"
      ? `Retirer la commande ${order.id} ? Si le lien Bitcoin est encore ouvert, la commande sera archivée après vérification de son expiration. Tout paiement confirmé est conservé.`
      : `Retirer ${order.id} de la liste des commandes ? Cette action archive la commande incomplète.`;
    const confirmed = window.confirm(confirmMessage);
    if (!confirmed) {
      return;
    }

    archivingOrders.current.add(order.id);
    setArchivingOrderIds([...archivingOrders.current]);
    setArchiveErrors((current) => ({ ...current, [order.id]: "" }));

    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: "DELETE",
        cache: "no-store",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Le retrait de la commande a échoué.");
      }

      const updated = await response.json().catch(() => null) as CmsOrder | null;
      if (updated?.id !== order.id) throw new Error("La réponse de retrait est inattendue.");
      if (response.status === 202) {
        if (!updated.swissBitcoinArchiveRequestedAt) throw new Error("La demande de retrait n’a pas pu être vérifiée.");
        setDraft((current) => ({
          ...current,
          orders: current.orders.map((item) =>
            item.id === updated.id ? mergePaymentUpdate(item, updated) : item),
        }));
        return;
      }
      if (!updated.archivedAt) throw new Error("L’archivage de la commande n’a pas pu être vérifié.");
      setDraft((current) => ({
        ...current,
        orders: current.orders.filter((item) => item.id !== updated.id),
      }));
      clearOrderEdit(updated.id);
      setSelectedOrderId((current) => (current === updated.id ? null : current));
      setStatus(`Commande ${updated.id} retirée de la liste.`);
    } catch (error) {
      setArchiveErrors((current) => ({
        ...current,
        [order.id]: error instanceof TypeError
          ? "Connexion interrompue pendant le retrait. Réessaie dans un instant."
          : error instanceof Error ? error.message : "Le retrait de la commande a échoué.",
      }));
    } finally {
      archivingOrders.current.delete(order.id);
      setArchivingOrderIds([...archivingOrders.current]);
    }
  };

  const downloadCsv = (csv: string, prefix: string) => {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const exportOrdersCsv = () => {
    const escapeCell = escapeOrderCsvCell;
    const rows = [
      [
        "order_id",
        "created_at",
        "status",
        "payment_state",
        "customer_id",
        "customer_name",
        "customer_email",
        "items_count",
        "total_amount",
        "items",
        "payment_provider",
      ].join(","),
      ...filteredOrders.map((order) =>
        [
          escapeCell(order.id),
          escapeCell(order.createdAt),
          escapeCell(order.status),
          escapeCell(order.paymentState),
          escapeCell(order.customerId ?? ""),
          escapeCell(order.customerName ?? ""),
          escapeCell(order.customerEmail ?? ""),
          escapeCell(order.itemsCount),
          escapeCell(order.totalAmount.toFixed(2)),
          escapeCell(
            order.items.map((item) => `${item.quantity}x ${item.name}`).join(" | "),
          ),
          escapeCell(order.paymentProvider),
        ].join(","),
      ),
    ];

    downloadCsv(rows.join("\n"), "orders");
  };

  const updateMondialRelayConfig = (
    patch: Partial<CmsStore["content"]["logistics"]["mondialRelay"]>,
  ) => setCollectionOverrides((current) => ({ ...current, ...patch }));

  const exportMondialRelayCsv = async () => {
    if (filteredOrders.length === 0) {
      return;
    }

    setExportMrError(null);
    setExportingMr(true);

    try {
      const response = await fetch("/api/admin/exports/mondial-relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: filteredOrders.map((order) => order.id),
          collectionType: collectionOverrides.collectionType ?? draft.content.logistics.mondialRelay.collectionType,
          collectionRelayId: collectionOverrides.collectionRelayId,
          collectionCountry: collectionOverrides.collectionCountry,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string; details?: string[] }
          | null;
        const detailText = data?.details?.length
          ? ` ${data.details.join(" | ")}`
          : "";
        setExportMrError((data?.error ?? "Export Mondial Relay impossible.") + detailText);
        return;
      }

      const blob = await response.blob();
      if (blob.size < 10) {
        setExportMrError("Fichier CSV Mondial Relay vide.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.setAttribute(
        "download",
        `mondial-relay-${new Date().toISOString().slice(0, 10)}.csv`,
      );
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExportingMr(false);
    }
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  const updateProduct = <K extends keyof Product>(
    index: number,
    key: K,
    value: Product[K],
  ) => {
    setDraft((current) => {
      const next = [...current.products];
      const currentProduct = next[index];
      if (!currentProduct) {
        return current;
      }

      const updatedProduct = { ...currentProduct, [key]: value } as Product;
      if (!isProductCultureModeEligible(updatedProduct.category)) {
        updatedProduct.cultureMode = undefined;
      } else if (!updatedProduct.cultureMode) {
        updatedProduct.cultureMode = getDefaultCultureModeForCategory(updatedProduct.category);
      }

      next[index] = updatedProduct;
      return { ...current, products: next };
    });
  };

  const removeProduct = (index: number) => {
    setDraft((current) => {
      const row = current.products[index];
      if (!row || Object.hasOwn(current.adminRevision?.products ?? {}, row.id)) return current;
      const next = current.products.filter((_, i) => i !== index);
      return { ...current, products: next };
    });
  };

  const renderProductSaleControls = (product: Product, index: number) => {
    const saved = Object.hasOwn(draft.adminRevision?.products ?? {}, product.id);
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {saved && <span className="text-sm text-charcoal">{product.withdrawnFromSale ? "Retiré de la vente" : "En vente"}</span>}
        <button type="button" className="btn-cartoon btn-secondary"
          onClick={() => saved ? updateProduct(index, "withdrawnFromSale", !product.withdrawnFromSale) : removeProduct(index)}>
          {saved ? (product.withdrawnFromSale ? "Remettre en vente" : "Retirer de la vente") : "Supprimer le brouillon"}
        </button>
        {saved && <p className="basis-full text-xs text-charcoal">Le changement s’applique après sauvegarde. Le stock, les commandes et les avis sont conservés.</p>}
      </div>
    );
  };

  const addProduct = () => {
    setDraft((current) => ({ ...current, products: [...current.products, makeProduct()] }));
  };

  const addPartnerProductForProducer = (producerId: string) => {
    setDraft((current) => {
      const selected = current.producers.find((producer) => producer.id === producerId);
      if (!selected) {
        return current;
      }

      return {
        ...current,
        products: [...current.products, { ...makeProduct(), producerId: selected.id }],
      };
    });
  };

  const updateProductImages = (index: number, nextImages: string[]) => {
    const safeImages = nextImages.slice(0, PRODUCT_IMAGE_MAX_COUNT);
    const primaryImage = safeImages[0] ?? "/product_flower.jpg";

    setDraft((current) => {
      const next = [...current.products];
      next[index] = {
        ...next[index],
        image: primaryImage,
        images: safeImages,
      };
      return { ...current, products: next };
    });
  };

  const updateProductAnalysis = (
    index: number,
    nextAnalysisPath: string | undefined,
  ) => {
    setDraft((current) => {
      const next = [...current.products];
      next[index] = {
        ...next[index],
        analysisPdf: nextAnalysisPath,
      };
      return { ...current, products: next };
    });
  };

  const renderProductCultureModeField = (product: Product, index: number) => {
    if (!isProductCultureModeEligible(product.category)) {
      return null;
    }

    const cultureMode =
      product.cultureMode ?? getDefaultCultureModeForCategory(product.category);

    return (
      <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
        Mode de culture
        <select
          className="mt-1 h-10 w-full border-2 border-[#1a1a1a] bg-white px-2 text-sm"
          value={cultureMode ?? ""}
          onChange={(event) =>
            updateProduct(index, "cultureMode", event.target.value as ProductCultureType)
          }
        >
          {PRODUCT_CULTURE_TYPES.map((cultureType) => (
            <option key={cultureType} value={cultureType}>
              {PRODUCT_CULTURE_LABELS[cultureType]}
            </option>
          ))}
        </select>
      </label>
    );
  };

  const addVariantOptionToProduct = (productIndex: number) => {
    setDraft((current) => {
      const nextProducts = [...current.products];
      const product = nextProducts[productIndex];
      if (!product) {
        return current;
      }

      const nextVariantOptions = Array.isArray(product.variantOptions)
        ? [...product.variantOptions]
        : [];
      nextVariantOptions.push(makeVariantOption(nextVariantOptions.length + 1));

      nextProducts[productIndex] = {
        ...product,
        variantLabel: product.variantLabel?.trim() || "Format",
        variantOptions: nextVariantOptions,
      };

      return { ...current, products: nextProducts };
    });
  };

  const removeVariantOptionFromProduct = (productIndex: number, optionIndex: number) => {
    setDraft((current) => {
      const nextProducts = [...current.products];
      const product = nextProducts[productIndex];
      if (!product || !Array.isArray(product.variantOptions)) {
        return current;
      }

      const nextVariantOptions = product.variantOptions.filter((_, index) => index !== optionIndex);
      nextProducts[productIndex] = {
        ...product,
        variantOptions: nextVariantOptions.length > 0 ? nextVariantOptions : undefined,
        variantLabel: nextVariantOptions.length > 0 ? product.variantLabel : undefined,
      };

      return { ...current, products: nextProducts };
    });
  };

  const updateVariantOptionForProduct = (
    productIndex: number,
    optionIndex: number,
    patch: Partial<NonNullable<Product["variantOptions"]>[number]>,
  ) => {
    setDraft((current) => {
      const nextProducts = [...current.products];
      const product = nextProducts[productIndex];
      if (!product || !Array.isArray(product.variantOptions)) {
        return current;
      }

      const nextVariantOptions = [...product.variantOptions];
      const currentOption = nextVariantOptions[optionIndex];
      if (!currentOption) {
        return current;
      }

      nextVariantOptions[optionIndex] = { ...currentOption, ...patch };
      nextProducts[productIndex] = {
        ...product,
        variantOptions: nextVariantOptions,
      };

      return { ...current, products: nextProducts };
    });
  };

  const renderVariantEditor = (product: Product, index: number) => {
    const variantOptions = Array.isArray(product.variantOptions) ? product.variantOptions : [];

    return (
      <div className="mt-3 rounded border-2 border-[#1a1a1a] bg-[#f7f4ee] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex-1">
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
              Intitule format
            </span>
            <input
              className="mt-1 h-10 w-full border-2 border-[#1a1a1a] bg-white px-2 text-sm"
              value={product.variantLabel ?? ""}
              onChange={(event) => updateProduct(index, "variantLabel", event.target.value)}
              placeholder="Format (ex: Poids, Taille, Pack)"
            />
          </label>
          <button
            type="button"
            className="btn-cartoon btn-secondary h-10 px-3 text-xs"
            onClick={() => addVariantOptionToProduct(index)}
          >
            Ajouter un format
          </button>
        </div>

        {variantOptions.length === 0 ? (
          <p className="mt-2 text-xs text-charcoal">
            Aucun format configure. Exemple: 5g, 10g, 20g.
          </p>
        ) : (
          <div className="mt-3 grid gap-2">
            {variantOptions.map((option, optionIndex) => (
              <div
                key={`${option.id}-${optionIndex}`}
                className="grid gap-2 rounded border border-[#1a1a1a] bg-white p-2 xl:grid-cols-[2fr_1fr_auto_auto_1fr_auto] md:items-center"
              >
                <input
                  className="h-9 border-2 border-[#1a1a1a] px-2 text-xs"
                  value={option.label}
                  onChange={(event) =>
                    updateVariantOptionForProduct(index, optionIndex, {
                      label: event.target.value,
                    })
                  }
                  placeholder="Label format (ex: 10g)"
                />
                <input
                  className="h-9 border-2 border-[#1a1a1a] px-2 text-xs"
                  value={option.price}
                  type="number"
                  min={0}
                  step="0.01"
                  onChange={(event) =>
                    updateVariantOptionForProduct(index, optionIndex, {
                      price: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                  placeholder="Prix"
                />
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-charcoal">
                  <input
                    type="checkbox"
                    checked={option.enabled !== false}
                    onChange={(event) =>
                      updateVariantOptionForProduct(index, optionIndex, {
                        enabled: event.target.checked,
                      })
                    }
                  />
                  Actif
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-charcoal">
                  <input
                    type="checkbox"
                    checked={option.inStock !== false}
                    onChange={(event) =>
                      updateVariantOptionForProduct(index, optionIndex, {
                        inStock: event.target.checked,
                      })
                    }
                  />
                  Stock
                </label>
                <input
                  className="h-9 border-2 border-[#1a1a1a] px-2 text-xs"
                  value={option.stockQuantity ?? ""}
                  type="number"
                  min={0}
                  step={1}
                  onChange={(event) =>
                    updateVariantOptionForProduct(index, optionIndex, {
                      stockQuantity:
                        event.target.value === ""
                          ? undefined
                          : Math.max(0, Math.floor(Number(event.target.value) || 0)),
                    })
                  }
                  placeholder="Qte (optionnel)"
                />
                <button
                  type="button"
                  className="btn-cartoon btn-primary h-9 px-3 text-xs"
                  onClick={() => removeVariantOptionFromProduct(index, optionIndex)}
                >
                  Suppr.
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const updateProducer = <K extends keyof Producer>(
    index: number,
    key: K,
    value: Producer[K],
  ) => {
    setDraft((current) => {
      const next = [...current.producers];
      next[index] = { ...next[index], [key]: value };
      return { ...current, producers: next };
    });
  };

  const updateOwnProducer = <K extends keyof Producer>(key: K, value: Producer[K]) => {
    setDraft((current) => ({
      ...current,
      content: {
        ...current.content,
        boutique: {
          ...current.content.boutique,
          ownProducer: {
            ...current.content.boutique.ownProducer,
            [key]: value,
          },
        },
      },
    }));
  };

  const updateBoutiqueLowStockThreshold = (value: number) => {
    setDraft((current) => ({
      ...current,
      content: {
        ...current.content,
        boutique: {
          ...current.content.boutique,
          lowStockThresholdGrams: Math.max(0, Math.floor(value)),
        },
      },
    }));
  };

  const updateProducerSocialLink = (
    index: number,
    network: keyof Producer["socialLinks"],
    value: string,
  ) => {
    setDraft((current) => {
      const next = [...current.producers];
      const producer = next[index];
      if (!producer) {
        return current;
      }
      next[index] = {
        ...producer,
        socialLinks: {
          ...producer.socialLinks,
          [network]: value,
        },
      };
      return { ...current, producers: next };
    });
  };

  const updateOwnProducerSocialLink = (
    network: keyof Producer["socialLinks"],
    value: string,
  ) => {
    setDraft((current) => ({
      ...current,
      content: {
        ...current.content,
        boutique: {
          ...current.content.boutique,
          ownProducer: {
            ...current.content.boutique.ownProducer,
            socialLinks: {
              ...current.content.boutique.ownProducer.socialLinks,
              [network]: value,
            },
          },
        },
      },
    }));
  };

  const updateProducerRegion = (index: number, nextRegion: string) => {
    setDraft((current) => {
      const next = [...current.producers];
      const producer = next[index];
      if (!producer) {
        return current;
      }

      const departmentBelongsToRegion =
        !producer.department ||
        FRENCH_DEPARTMENTS.some(
          (department) =>
            department.name === producer.department && department.region === nextRegion,
        );
      const nextDepartment = departmentBelongsToRegion ? producer.department : "";

      next[index] = {
        ...producer,
        region: nextRegion,
        department: nextDepartment,
        location: formatProducerLocation(nextDepartment, nextRegion),
      };

      return { ...current, producers: next };
    });
  };

  const updateOwnProducerRegion = (nextRegion: string) => {
    setDraft((current) => {
      const producer = current.content.boutique.ownProducer;
      const departmentBelongsToRegion =
        !producer.department ||
        FRENCH_DEPARTMENTS.some(
          (department) =>
            department.name === producer.department && department.region === nextRegion,
        );
      const nextDepartment = departmentBelongsToRegion ? producer.department : "";

      return {
        ...current,
        content: {
          ...current.content,
          boutique: {
            ...current.content.boutique,
            ownProducer: {
              ...producer,
              region: nextRegion,
              department: nextDepartment,
              location: formatProducerLocation(nextDepartment, nextRegion),
            },
          },
        },
      };
    });
  };

  const updateProducerDepartment = (index: number, nextDepartment: string) => {
    setDraft((current) => {
      const next = [...current.producers];
      const producer = next[index];
      if (!producer) {
        return current;
      }

      const selectedDepartment = getDepartmentByName(nextDepartment);
      const nextRegion = selectedDepartment?.region ?? producer.region;

      next[index] = {
        ...producer,
        department: nextDepartment,
        region: nextRegion,
        location: formatProducerLocation(nextDepartment, nextRegion),
      };

      return { ...current, producers: next };
    });
  };

  const updateOwnProducerDepartment = (nextDepartment: string) => {
    setDraft((current) => {
      const producer = current.content.boutique.ownProducer;
      const selectedDepartment = getDepartmentByName(nextDepartment);
      const nextRegion = selectedDepartment?.region ?? producer.region;

      return {
        ...current,
        content: {
          ...current.content,
          boutique: {
            ...current.content.boutique,
            ownProducer: {
              ...producer,
              department: nextDepartment,
              region: nextRegion,
              location: formatProducerLocation(nextDepartment, nextRegion),
            },
          },
        },
      };
    });
  };

  const toggleProducerCultureType = (index: number, cultureType: ProducerCultureType) => {
    setDraft((current) => {
      const next = [...current.producers];
      const producer = next[index];
      if (!producer) {
        return current;
      }

      const currentCultureTypes = Array.isArray(producer.cultureType)
        ? producer.cultureType
        : [];
      const hasCultureType = currentCultureTypes.includes(cultureType);
      const nextCultureTypes = hasCultureType
        ? currentCultureTypes.filter((entry) => entry !== cultureType)
        : [...currentCultureTypes, cultureType];

      next[index] = {
        ...producer,
        cultureType: nextCultureTypes,
      };

      return { ...current, producers: next };
    });
  };

  const toggleOwnProducerCultureType = (cultureType: ProducerCultureType) => {
    setDraft((current) => {
      const producer = current.content.boutique.ownProducer;
      const currentCultureTypes = Array.isArray(producer.cultureType)
        ? producer.cultureType
        : [];
      const hasCultureType = currentCultureTypes.includes(cultureType);
      const nextCultureTypes = hasCultureType
        ? currentCultureTypes.filter((entry) => entry !== cultureType)
        : [...currentCultureTypes, cultureType];

      return {
        ...current,
        content: {
          ...current.content,
          boutique: {
            ...current.content.boutique,
            ownProducer: {
              ...producer,
              cultureType: nextCultureTypes,
            },
          },
        },
      };
    });
  };

  const addProducer = () => {
    const nextProducer = makeProducer();
    setDraft((current) => ({
      ...current,
      producers: [...current.producers, nextProducer],
    }));
    setSelectedProducerId(nextProducer.id);
  };

  const removeProducer = (index: number) => {
    const producer = draft.producers[index];
    if (!producer) {
      return;
    }

    if (draft.products.some((product) => product.producerId === producer.id)) {
      setStatus("Ce producteur a des fiches liées. Retire les produits de la vente sans supprimer leur historique.");
      return;
    }
    const shouldDelete = window.confirm(
      `Supprimer le producteur \"${producer.name}\" ?`,
    );
    if (!shouldDelete) {
      return;
    }

    setDraft((current) => ({
      ...current,
      producers: current.producers.filter((_, i) => i !== index),
      products: current.products.filter((product) => product.producerId !== producer.id),
    }));
  };

  const addBlogPost = () => {
    const nextPost = makeBlogPost(draft.blog);
    setSelectedBlogId(nextPost.id);
    setDraft((current) => ({ ...current, blog: [nextPost, ...current.blog] }));
  };

  const updateBlogPost = (postId: string, patch: Partial<BlogPost>) => {
    setDraft((current) => ({
      ...current,
      blog: current.blog.map((post) =>
        post.id === postId ? { ...post, ...patch, updatedAt: new Date().toISOString() } : post,
      ),
    }));
  };

  const updateBlogTitle = (postId: string, nextTitle: string) => {
    setDraft((current) => {
      const nextBlog = current.blog.map((post) => {
        if (post.id !== postId) {
          return post;
        }

        const nextSlug = generateUniqueBlogSlug(current.blog, nextTitle, post.id);
        return {
          ...post,
          title: nextTitle,
          slug: nextSlug,
          updatedAt: new Date().toISOString(),
        };
      });

      return { ...current, blog: nextBlog };
    });
  };

  const updateBlogSlug = (postId: string, nextSlugSource: string) => {
    setDraft((current) => {
      const nextBlog = current.blog.map((post) => {
        if (post.id !== postId) {
          return post;
        }

        const nextSlug = generateUniqueBlogSlug(current.blog, nextSlugSource, post.id);
        return {
          ...post,
          slug: nextSlug,
          updatedAt: new Date().toISOString(),
        };
      });

      return { ...current, blog: nextBlog };
    });
  };

  const removeBlogPost = (postId: string) => {
    const currentPost = draft.blog.find((post) => post.id === postId);
    if (!currentPost) {
      return;
    }

    const shouldDelete = window.confirm(
      `Supprimer l'article \"${currentPost.title}\" ?`,
    );
    if (!shouldDelete) {
      return;
    }

    setDraft((current) => ({
      ...current,
      blog: current.blog.filter((post) => post.id !== postId),
    }));

    if (selectedBlogId === postId) {
      const next = draft.blog.find((post) => post.id !== postId);
      setSelectedBlogId(next?.id ?? null);
    }
  };

  return (
    <section
      className={styles.workspace}
      onPasteCapture={handlePasteCapture}
    >
      <a href="#admin-content" className={styles.skipLink}>Aller au contenu</a>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark}><Settings2 size={24} aria-hidden="true" /></span>
          <div>
            <p>Les Chanvriers Bretons</p>
            <h1>Le poste de commande</h1>
          </div>
        </div>
        <div className={styles.headerActions}>
          <Link href="/">Voir le site <ArrowUpRight size={16} aria-hidden="true" /></Link>
          <button type="button" onClick={() => {
            if ((hasPendingOrderEdits || storeConflict) && !window.confirm("Te déconnecter sans enregistrer tes modifications ?")) return;
            void logout();
          }}><LogOut size={16} aria-hidden="true" /> Déconnexion</button>
        </div>
      </header>
      <div className={styles.layout}>
        <AdminNavigation activeTab={activeTab} showContest={showContest}
          onChange={(tab) => navigateAdmin({ tab, queue: null })} />
        <div id="admin-content" className={styles.content} tabIndex={-1}>
          <div className={styles.intro}>
            <div>
              <p role="status">{status}</p>
              <small>Sauvegarde boutique : {updatedLabel}</small>
            </div>
            <button type="button" onClick={() => {
              if (storeConflict) {
                if (!window.confirm("Recharger les données effacera tes modifications non enregistrées. Les as-tu notées ?")) return;
              } else if (hasPendingOrderEdits && !window.confirm("Recharger et perdre les modifications non enregistrées des commandes ?")) return;
              void loadStore();
            }} disabled={saving || loadingStore || updatingOrderId !== null || archivingOrderIds.length > 0} className={styles.reload}>
              <RefreshCw size={15} aria-hidden="true" /> Recharger
            </button>
          </div>

        {activeTab === "a-traiter" && (
          <AdminWorkQueue counts={workCounts} loading={loadingStore} unavailable={storeUnavailable}
            onOpen={openOrdersFromWork} onOrders={() => openOrdersFromWork(null)} onRetry={() => void loadStore()} />
        )}

        {activeTab === "textes" && (
          <div className="grid gap-6">
            <AdminTextCarousel draft={draft} setDraft={setDraft} />
            <AdminSeasonGalleryManager draft={draft} setDraft={setDraft} />
          </div>
        )}

        {activeTab === "pages" && <AdminPagesPanel />}

        {showContest && visitedContest && (
          <div hidden={activeTab !== "concours"}>
            <AdminContestPanel products={draft.products} producers={draft.producers} />
          </div>
        )}
        {showContest && visitedGame && (
          <div hidden={activeTab !== "jeu"}>
            <AdminGamePanel />
          </div>
        )}

        {activeTab === "commandes" && (
        <div className="cartoon-border bg-cream p-6 md:p-8">
          <div className={styles.panelHeader}>
            <div>
              <h2 className="font-display text-3xl">Les commandes <span>({draft.orders.length})</span></h2>
              <p>Retrouve les achats, prépare les colis et suis les paiements.</p>
            </div>
            <div className={styles.exportActions}>
            <button
              type="button"
              className="btn-cartoon btn-secondary"
              onClick={exportOrdersCsv}
              disabled={filteredOrders.length === 0}
            >
              Export CSV
            </button>
            <button
              type="button"
              className="btn-cartoon btn-secondary"
              onClick={() => bitcoinPayments && downloadCsv(
                buildBitcoinPaymentsCsv(filteredOrders, bitcoinPayments), "paiements-bitcoin",
              )}
              disabled={loadingBitcoinPayments || !filteredOrders.some((order) => bitcoinPayments?.[order.id]?.length)}
            >
              Export paiements Bitcoin (CSV)
            </button>
            <button
              type="button"
              className="btn-cartoon btn-primary"
              onClick={exportMondialRelayCsv}
              disabled={filteredOrders.length === 0 || exportingMr}
            >
              {exportingMr ? "Export MR..." : "Export Mondial Relay"}
            </button>
            </div>
          </div>
          {!loadingBitcoinPayments && !bitcoinPayments && (
            <p role="status" className="mt-2 text-sm font-semibold text-red-700">
              L’historique Bitcoin est momentanément indisponible. Recharge les données pour réessayer.
            </p>
          )}

          {orderQueue && (
            <p className="mt-4" role="status">
              {ADMIN_ORDER_QUEUES.find(({ id }) => id === orderQueue)?.label} : {filteredOrders.length}
              {" "}
              <button type="button" className="underline" onClick={() => openOrdersFromWork(null)}>Afficher toutes les commandes</button>
            </p>
          )}
          <div className={styles.filters}>
            <label>
              Rechercher une commande
            <input
              type="search"
              className="h-11 border-2 border-[#1a1a1a] bg-white px-3 md:col-span-2"
              placeholder="N° de commande, produit ou client"
              value={orderSearch}
              onChange={(event) => setOrderSearch(event.target.value)}
            />
            </label>
            <label>
              Statut
            <select
              className="h-11 border-2 border-[#1a1a1a] bg-white px-3"
              value={orderStatusFilter}
              onChange={(event) =>
                setOrderStatusFilter(event.target.value as "all" | OrderStatus)
              }
            >
              <option value="all">Tous les statuts</option>
              {ORDER_STATUS_OPTIONS.map((statusValue) => (
                <option key={statusValue} value={statusValue}>
                  {orderStatusLabels[statusValue]}
                </option>
              ))}
            </select>
            </label>
            <details className={styles.dateDisclosure}>
              <summary>Filtrer par dates{(orderDateFrom || orderDateTo) ? " (actif)" : ""}</summary>
              <div className={styles.dateFilters}>
              <label>Du
              <input
                type="date"
                className="h-11 w-full border-2 border-[#1a1a1a] bg-white px-2"
                value={orderDateFrom}
                onChange={(event) => setOrderDateFrom(event.target.value)}
              />
              </label>
              <label>Au
              <input
                type="date"
                className="h-11 w-full border-2 border-[#1a1a1a] bg-white px-2"
                value={orderDateTo}
                onChange={(event) => setOrderDateTo(event.target.value)}
              />
              </label>
              </div>
            </details>
          </div>

          <details className={styles.logistics}>
            <summary>Paramètres Mondial Relay</summary>
            <p className="mt-2 text-sm text-charcoal">Ces réglages s’appliquent à l’export, sans modifier la boutique.</p>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <select
                aria-label="Type de collecte Mondial Relay"
                className="h-11 border-2 border-[#1a1a1a] bg-white px-3 text-sm"
                value={collectionOverrides.collectionType ?? draft.content.logistics.mondialRelay.collectionType}
                onChange={(event) =>
                  updateMondialRelayConfig({
                    collectionType: event.target.value as "R" | "D",
                  })
                }
              >
                <option value="R">Collecte Point Relais</option>
                <option value="D">Collecte Domicile</option>
              </select>
              <input
                aria-label="Identifiant du point relais de collecte"
                className="h-11 border-2 border-[#1a1a1a] bg-white px-3 text-sm"
                value={collectionOverrides.collectionRelayId ?? draft.content.logistics.mondialRelay.collectionRelayId}
                onChange={(event) =>
                  updateMondialRelayConfig({ collectionRelayId: event.target.value })
                }
                placeholder="ID Point Relais collecte (6 chiffres)"
              />
              <input
                aria-label="Pays de collecte"
                className="h-11 border-2 border-[#1a1a1a] bg-white px-3 text-sm"
                value={collectionOverrides.collectionCountry ?? draft.content.logistics.mondialRelay.collectionCountry}
                onChange={(event) =>
                  updateMondialRelayConfig({ collectionCountry: event.target.value })
                }
                placeholder="Pays collecte (ISO, ex: FR)"
              />
            </div>
          </details>

          {exportMrError && (
            <p className="mt-3 text-sm font-semibold text-red-700">{exportMrError}</p>
          )}

          {!loadingStore && filteredOrders.length === 0 && (
            <p className="mt-4 text-charcoal">
              Aucune commande ne correspond aux filtres.
            </p>
          )}
          <div className="mt-4 grid gap-4">
            {filteredOrders.map((order) => {
              const edit = orderEdits[order.id] ?? {};
              const nextStatus = edit.status ?? order.status;
              const hasEdits = Object.keys(getAdminOrderPatch(order, edit)).length > 0;
              const feedback = orderSaveFeedback[order.id];
              const orderBusy = loadingStore || saving || updatingOrderId !== null || archivingOrderIds.includes(order.id);
              return (
              <article key={order.id} className="card-cartoon bg-white p-4">
                <div className={styles.orderHeading}>
                  <div className={styles.orderInfo}>
                    <p className="font-semibold text-ink">{order.id}</p>
                    <p className="text-sm text-charcoal">
                      {new Date(order.createdAt).toLocaleString("fr-FR")} - {order.itemsCount} article(s)
                    </p>
                    <p className="text-sm font-semibold text-ink">
                      Total: {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(order.totalAmount)}
                    </p>
                    <p className="text-xs text-charcoal">
                      Client: {order.customerName || "Invite"}{order.customerEmail ? ` - ${order.customerEmail}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.08em]">
                      <span className={`pill-cartoon px-3 py-1 ${getOrderStatusColorClass(order.status)}`}>
                        {orderStatusLabels[order.status]}
                      </span>
                      <span className={`pill-cartoon px-3 py-1 ${getPaymentStateColorClass(order.paymentState)}`}>
                        {order.paymentProvider === "arena_reward" ? "Remise de lot · 0 €" : `${order.paymentProvider === "swiss_bitcoin_pay" ? "Bitcoin (Lightning)" : "Paiement"} : ${({ pending: "En attente", paid: "Payé", failed: "Échec", not_configured: "Validation manuelle" })[order.paymentState]}`}
                      </span>
                    </div>
                    {order.trackingNumber && (
                      <p className="text-xs text-charcoal">Suivi: {order.trackingNumber}</p>
                    )}
                  </div>

                  <div className={styles.orderActions}>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className="btn-cartoon btn-secondary"
                    >
                      Voir le détail
                    </button>
                    <select
                      aria-label={`Statut de la commande ${order.id}`}
                      className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                      value={nextStatus}
                      disabled={orderBusy}
                      onChange={(e) => editOrder(order.id, { status: e.target.value as OrderStatus })}
                    >
                      {ORDER_STATUS_OPTIONS.map((statusValue) => (
                        <option key={statusValue} value={statusValue}>
                          {orderStatusLabels[statusValue]}
                        </option>
                      ))}
                    </select>
                    {(nextStatus === "processing" || nextStatus === "shipped" || edit.trackingNumber !== undefined) && (
                      <input
                        aria-label={`Numéro de suivi de la commande ${order.id}`}
                        className="h-10 min-w-[180px] border-2 border-[#1a1a1a] px-2 text-sm"
                        value={edit.trackingNumber ?? order.trackingNumber ?? ""}
                        disabled={orderBusy}
                        maxLength={200}
                        onChange={(event) => editOrder(order.id, { trackingNumber: event.target.value })}
                        placeholder="Numéro de suivi"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => saveOrderStatus(order)}
                      disabled={orderBusy || !hasEdits}
                      className="btn-cartoon btn-secondary"
                    >
                      {updatingOrderId === order.id ? "..." : "Mettre à jour"}
                    </button>
                    {feedback ? <p role={feedback.error ? "alert" : "status"}
                      className={`col-span-2 text-sm ${feedback.error ? "font-semibold text-red-700" : "text-charcoal"}`}>{feedback.message}</p>
                      : hasEdits && <p role="status" className="col-span-2 text-sm text-charcoal">Modifications non enregistrées.</p>}
                    {order.paymentProvider === "viva" && !order.swissBitcoinCardStartedAt && <button
                      type="button"
                      onClick={() => markOrderAsPaid(order.id)}
                      disabled={orderBusy || order.paymentState === "paid"}
                      className="btn-cartoon btn-primary"
                    >
                      {updatingOrderId === order.id
                        ? "..."
                        : order.paymentState === "paid"
                          ? "Déjà payée"
                          : "Marquer payée"}
                    </button>}
                    {canArchiveIncompleteOrder(order) && (
                      <button
                        type="button"
                        onClick={() => removeIncompleteOrder(order)}
                        disabled={orderBusy || hasPendingBitcoinArchive(order)}
                        className="btn-cartoon btn-secondary"
                      >
                        {hasPendingBitcoinArchive(order) ? "Retrait demandé" : archivingOrderIds.includes(order.id) ? "Retrait en cours…" : "Retirer"}
                      </button>
                    )}
                    {hasPendingBitcoinArchive(order) && (
                      <p role="status" className="col-span-2 text-sm text-charcoal">
                        Retrait demandé. La commande sera archivée après vérification de l’expiration du lien.
                      </p>
                    )}
                    {archiveErrors[order.id] && (
                      <p role="alert" className="col-span-2 text-sm font-semibold text-red-700">{archiveErrors[order.id]}</p>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid gap-2">
                  {order.items.map((item, idx) => (
                    <div key={`${order.id}-item-${idx}`} className="text-sm text-charcoal">
                      {item.quantity} x {item.name} -{" "}
                      {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(item.lineTotal)}
                    </div>
                  ))}
                </div>
              </article>
              );
            })}
          </div>
        </div>
        )}

        {activeTab === "ventes" && <AdminSalesDashboardPanel />}
        {activeTab === "soutiens" && <AdminSupportPanel />}

        {activeTab === "clients" && <AdminCustomersPanel />}

        {activeTab === "parrainage" && <AdminReferralsPanel />}

        {activeTab === "missions" && <AdminMissionsPanel />}

        {activeTab === "promos" && (
          <AdminPromosPanel draft={draft} setDraft={setDraft} />
        )}

        {activeTab === "loterie" && <AdminLotteryPanel />}

        {activeTab === "newsletter" && <AdminMailingPanel />}

        {activeTab === "printful" && <AdminPrintfulPanel />}

        {activeTab === "blog_comments" && <AdminBlogCommentsPanel />}

        {activeTab === "blog" && (
        <div className="cartoon-border bg-cream p-6 md:p-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-3xl">Blog ({draft.blog.length})</h2>
            <button type="button" className="btn-cartoon btn-secondary" onClick={addBlogPost}>
              Nouvel article
            </button>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
            <div className="grid gap-3">
              {draft.blog.length === 0 && (
                <p className="text-charcoal">Aucun article pour le moment.</p>
              )}
              {draft.blog.map((post) => (
                <article
                  key={post.id}
                  className={`card-cartoon p-3 ${
                    selectedBlog?.id === post.id ? "bg-[#e8f7f2]" : "bg-white"
                  }`}
                >
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setSelectedBlogId(post.id)}
                  >
                    <p className="font-semibold text-ink">{post.title}</p>
                    <p className="mt-1 text-xs text-charcoal">/{post.slug}</p>
                    <p className="mt-1 text-xs text-charcoal">
                      {post.published ? "Publié" : "Brouillon"} -{" "}
                      {new Date(post.updatedAt).toLocaleDateString("fr-FR")}
                    </p>
                  </button>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      className="btn-cartoon btn-primary h-9 px-3 text-xs"
                      onClick={() => removeBlogPost(post.id)}
                    >
                      Supprimer
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {!selectedBlog ? (
              <div className="card-cartoon bg-white p-5 text-charcoal">
                Sélectionne un article pour l&apos;éditer.
              </div>
            ) : (
              <article className="card-cartoon bg-white p-5">
                <div className="grid gap-3 md:grid-cols-2">
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={selectedBlog.title}
                    onChange={(event) => updateBlogTitle(selectedBlog.id, event.target.value)}
                    placeholder="Titre"
                  />
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={selectedBlog.slug}
                    onChange={(event) => updateBlogSlug(selectedBlog.id, event.target.value)}
                    placeholder="slug"
                  />
                  <select
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={selectedBlog.category}
                    onChange={(event) =>
                      updateBlogPost(selectedBlog.id, {
                        category: event.target.value as BlogCategory,
                      })
                    }
                  >
                    {blogCategoryOptions.map((category) => (
                      <option key={category} value={category}>
                        {BLOG_CATEGORY_LABELS[category]}
                      </option>
                    ))}
                  </select>
                  <label className="flex h-10 items-center gap-2 border-2 border-[#1a1a1a] px-3 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedBlog.published}
                      onChange={(event) =>
                        updateBlogPost(selectedBlog.id, { published: event.target.checked })
                      }
                    />
                    Publié
                  </label>
                </div>

                <textarea
                  className="mt-3 min-h-20 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                  value={selectedBlog.excerpt}
                  onChange={(event) =>
                    updateBlogPost(selectedBlog.id, { excerpt: event.target.value })
                  }
                  placeholder="Extrait"
                />
                <textarea
                  className="mt-3 min-h-40 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                  value={selectedBlog.content}
                  onChange={(event) =>
                    updateBlogPost(selectedBlog.id, { content: event.target.value })
                  }
                  placeholder="Contenu texte brut (paragraphes separes par une ligne vide)"
                />
                <div className="mt-4">
                  <BlogImageUpload
                    value={selectedBlog.coverImage}
                    onChange={(nextImagePath) =>
                      updateBlogPost(selectedBlog.id, { coverImage: nextImagePath })
                    }
                  />
                </div>
                <p className="mt-3 text-xs text-charcoal">
                  Créé le {new Date(selectedBlog.createdAt).toLocaleString("fr-FR")} - Modifié le{" "}
                  {new Date(selectedBlog.updatedAt).toLocaleString("fr-FR")}
                </p>
              </article>
            )}
          </div>
        </div>
        )}

        {activeTab === "produits" && (
          <div className="cartoon-border bg-cream p-6 md:p-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-3xl">Mes Produits ({ownProducts.length})</h2>
              <button type="button" className="btn-cartoon btn-secondary" onClick={addProduct}>
                Ajouter un produit
              </button>
            </div>

            <AdminMarketShelf value={draft.content.boutique.marketShelf} products={draft.products} producers={draft.producers} ownProducer={ownProducer}
              onChange={marketShelf=>setDraft(current=>({...current,content:{...current.content,boutique:{...current.content.boutique,marketShelf}}}))} />
            <div className="cartoon-panel mt-6 bg-white p-4">
              <label className="block text-xs font-semibold uppercase tracking-[0.1em] text-charcoal">
                Seuil alerte stock bas (en g)
              </label>
              <p className="mt-1 text-sm text-charcoal">
                Affiche “Plus que Xg disponible” sur les fleurs et resines quand le stock restant passe sous ce seuil.
              </p>
              <input
                type="number"
                min={0}
                step={1}
                className="mt-3 h-10 w-full max-w-[220px] border-2 border-[#1a1a1a] px-3 text-sm"
                value={draft.content.boutique.lowStockThresholdGrams}
                onChange={(event) =>
                  updateBoutiqueLowStockThreshold(Number(event.target.value) || 0)
                }
                placeholder="50"
              />
            </div>

            <article className="card-cartoon mt-6 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl">Carte TCG maison</h3>
                  <p className="mt-1 text-sm text-charcoal">
                    Cette fiche s&apos;affiche sur l&apos;onglet Mes produits.
                  </p>
                </div>
                <span className="pill-cartoon bg-yellow px-3 py-1 text-xs uppercase tracking-[0.08em] text-ink">
                  {draft.content.boutique.ownProducerLabel}
                </span>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={ownProducer.name}
                  onChange={(event) => updateOwnProducer("name", event.target.value)}
                  placeholder="nom producteur"
                />
                <input
                  className="h-10 border-2 border-[#1a1a1a] bg-[#f4f4f4] px-2 text-sm"
                  value={formatProducerLocation(ownProducer.department, ownProducer.region)}
                  readOnly
                  placeholder="localisation"
                />
                <select
                  className="h-10 border-2 border-[#1a1a1a] bg-white px-2 text-sm"
                  value={ownProducer.region}
                  onChange={(event) => updateOwnProducerRegion(event.target.value)}
                >
                  <option value="">-- Region --</option>
                  {FRENCH_REGIONS.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
                <select
                  className="h-10 border-2 border-[#1a1a1a] bg-white px-2 text-sm"
                  value={ownProducer.department}
                  onChange={(event) => updateOwnProducerDepartment(event.target.value)}
                >
                  <option value="">-- Departement --</option>
                  {(ownProducer.region
                    ? FRENCH_DEPARTMENTS.filter(
                        (department) => department.region === ownProducer.region,
                      )
                    : FRENCH_DEPARTMENTS
                  ).map((department) => (
                    <option key={department.code} value={department.name}>
                      {department.code} - {department.name}
                    </option>
                  ))}
                </select>
                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={ownProducer.website}
                  onChange={(event) => updateOwnProducer("website", event.target.value)}
                  placeholder="website (https://...)"
                />
                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={ownProducer.socialLinks?.instagram ?? ""}
                  onChange={(event) =>
                    updateOwnProducerSocialLink("instagram", event.target.value)
                  }
                  placeholder="instagram (https://...)"
                />
                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={ownProducer.socialLinks?.facebook ?? ""}
                  onChange={(event) =>
                    updateOwnProducerSocialLink("facebook", event.target.value)
                  }
                  placeholder="facebook (https://...)"
                />
                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={ownProducer.socialLinks?.tiktok ?? ""}
                  onChange={(event) =>
                    updateOwnProducerSocialLink("tiktok", event.target.value)
                  }
                  placeholder="tiktok (https://...)"
                />
              </div>

              <textarea
                className="mt-3 min-h-20 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                value={ownProducer.description}
                onChange={(event) => updateOwnProducer("description", event.target.value)}
                placeholder="description"
              />

              <div className="admin-field-group mt-4 grid gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-charcoal">
                  Donnees carte TCG
                </p>
                <div className="flex flex-wrap gap-2">
                  {PRODUCER_CULTURE_TYPES.map((cultureType) => {
                    const active = (ownProducer.cultureType ?? []).includes(cultureType);
                    return (
                      <button
                        key={cultureType}
                        type="button"
                        onClick={() => toggleOwnProducerCultureType(cultureType)}
                        className={`pill-cartoon px-3 py-1 text-xs uppercase tracking-[0.08em] transition-colors ${
                          active
                            ? "bg-[#1a1a1a] text-white"
                            : "bg-white text-ink hover:bg-[#f4f4f4]"
                        }`}
                        aria-pressed={active}
                      >
                        {PRODUCER_CULTURE_LABELS[cultureType]}
                      </button>
                    );
                  })}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.climate}
                    onChange={(event) => updateOwnProducer("climate", event.target.value)}
                  >
                    <option value="">Climat principal</option>
                    {ownProducer.climate && !ownProducerClimateInList && (
                      <option value={ownProducer.climate}>
                        {`Valeur actuelle: ${ownProducer.climate}`}
                      </option>
                    )}
                    {PRODUCER_CLIMATE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.soil}
                    onChange={(event) => updateOwnProducer("soil", event.target.value)}
                  >
                    <option value="">Type de sol (familles agriculteur)</option>
                    {ownProducer.soil && !ownProducerSoilInList && (
                      <option value={ownProducer.soil}>
                        {`Valeur actuelle: ${ownProducer.soil}`}
                      </option>
                    )}
                    {PRODUCER_SOIL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.altitude}
                    onChange={(event) => updateOwnProducer("altitude", event.target.value)}
                    placeholder="altitude"
                  />
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.speciality}
                    onChange={(event) => updateOwnProducer("speciality", event.target.value)}
                    placeholder="specialite"
                  />
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.experience}
                    onChange={(event) => updateOwnProducer("experience", event.target.value)}
                    placeholder="experience (ex: 8 ans)"
                  />
                  <input
                    className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                    value={ownProducer.founded}
                    onChange={(event) => updateOwnProducer("founded", event.target.value)}
                    placeholder="annee de creation"
                  />
                </div>

                <input
                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                  value={(ownProducer.certifications ?? []).join(", ")}
                  onChange={(event) =>
                    updateOwnProducer(
                      "certifications",
                      parseProducerCertificationsInput(event.target.value),
                    )
                  }
                  placeholder="certifications (separees par des virgules)"
                />

                <textarea
                  className="min-h-16 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                  value={ownProducer.philosophy}
                  onChange={(event) => updateOwnProducer("philosophy", event.target.value)}
                  placeholder="philosophie (phrase courte)"
                />
              </div>

              <div className="mt-3">
                <ProducerImageUpload
                  value={ownProducer.image}
                  onChange={(nextImagePath) => updateOwnProducer("image", nextImagePath)}
                />
              </div>
            </article>

            <div className="mt-6 grid gap-4">
              {ownProducts.length === 0 && (
                <p className="text-charcoal">Aucun produit maison pour le moment.</p>
              )}
              {ownProducts.map(({ product, index }) => (
                <article key={`${product.id}-${index}`} className="card-cartoon bg-white p-4">
                  <div className={styles.productFields}>
                    <label data-wide>
                      Identifiant
                      <input
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={product.id}
                        disabled={Object.hasOwn(draft.adminRevision?.products ?? {}, product.id)}
                        onChange={(e) => updateProduct(index, "id", e.target.value)}
                        placeholder="id"
                      />
                    </label>
                    <label data-wide>
                      Nom du produit
                      <input
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={product.name}
                        onChange={(e) => updateProduct(index, "name", e.target.value)}
                        placeholder="nom"
                      />
                    </label>
                    <label>
                      Catégorie
                      <select
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={product.category}
                        onChange={(e) =>
                          updateProduct(index, "category", e.target.value as ProductCategory)
                        }
                      >
                        {productCategoryOptions.map((category) => (
                          <option key={category} value={category}>
                            {categoryLabels[category]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Prix (€)
                      <input
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={product.price}
                        type="number"
                        step="0.01"
                        onChange={(e) => updateProduct(index, "price", Number(e.target.value) || 0)}
                        placeholder="prix"
                      />
                    </label>
                    <label>
                      Poids (g)
                      <input
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={Number.isFinite(product.weightGrams) ? product.weightGrams : ""}
                        type="number"
                        min={0}
                        step={1}
                        onChange={(event) => {
                          const raw = event.target.value;
                          if (!raw) {
                            updateProduct(index, "weightGrams", undefined);
                            return;
                          }
                          const parsed = Math.max(0, Math.round(Number(raw) || 0));
                          updateProduct(index, "weightGrams", parsed > 0 ? parsed : undefined);
                        }}
                        placeholder="poids (g)"
                      />
                    </label>
                    <label>
                      TVA
                      <select
                        className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                        value={product.vatRate ?? 20}
                        onChange={(e) => updateProduct(index, "vatRate", Number(e.target.value) as VatRate)}
                      >
                        {VAT_RATE_OPTIONS.map((rate) => (
                          <option key={rate} value={rate}>
                            TVA {rate}%
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <ProductImageUpload
                      images={product.images ?? [product.image]}
                      onChange={(nextImagePaths) => updateProductImages(index, nextImagePaths)}
                    />
                    <ProductVideoUpload
                      value={product.videoUrl}
                      onChange={(nextVideoUrl) => updateProduct(index, "videoUrl", nextVideoUrl)}
                    />
                    <ProductAnalysisUpload
                      value={product.analysisPdf}
                      onChange={(nextAnalysisPath) =>
                        updateProductAnalysis(index, nextAnalysisPath)
                      }
                    />
                  </div>
                  <div className="mt-3">
                    <input
                      className="h-10 w-full border-2 border-[#1a1a1a] px-2 text-sm"
                      value={product.badge ?? ""}
                      onChange={(e) => updateProduct(index, "badge", e.target.value)}
                      placeholder="badge"
                    />
                  </div>
                  {renderProductCultureModeField(product, index)}
                  <ProductAromaField product={product} disabled={saving} onChange={(ids) => updateProduct(index, "aromaIds", ids)} />
                  <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                    Points bonus
                    <input
                      className="mt-1 h-10 w-full border-2 border-[#1a1a1a] px-2 text-sm"
                      value={product.bonusPoints ?? ""}
                      type="number"
                      min={0}
                      step={1}
                      onChange={(event) => {
                        const raw = event.target.value;
                        updateProduct(
                          index,
                          "bonusPoints",
                          raw === "" ? undefined : Math.max(0, Math.floor(Number(raw) || 0)),
                        );
                      }}
                      placeholder="Points bonus"
                    />
                  </label>
                  {renderVariantEditor(product, index)}
                  <div className="mt-3 grid gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                      <input
                        type="checkbox"
                        checked={product.featuredInPopup === true}
                        onChange={(event) =>
                          updateProduct(index, "featuredInPopup", event.target.checked)
                        }
                      />
                      Badge Nouveauté du marché (4 premiers produits cochés)
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                      <input
                        type="checkbox"
                        checked={product.trackStock === true}
                        onChange={(event) => {
                          const enabled = event.target.checked;
                          updateProduct(index, "trackStock", enabled);
                          if (!enabled) {
                            updateProduct(index, "stockQuantity", undefined);
                          } else if (!Number.isFinite(Number(product.stockQuantity))) {
                            updateProduct(index, "stockQuantity", 0);
                          }
                        }}
                      />
                      Suivre stock
                    </label>
                    <input
                      className="h-10 border-2 border-[#1a1a1a] px-2 text-sm disabled:opacity-50"
                      value={product.trackStock ? (product.stockQuantity ?? 0) : ""}
                      type="number"
                      min={0}
                      step={1}
                      disabled={product.trackStock !== true}
                      onChange={(event) =>
                        updateProduct(
                          index,
                          "stockQuantity",
                          Math.max(0, Math.floor(Number(event.target.value) || 0)),
                        )
                      }
                      placeholder="Quantite stock"
                    />
                  </div>
                  <textarea
                    className="mt-3 min-h-20 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                    value={product.description}
                    onChange={(e) => updateProduct(index, "description", e.target.value)}
                    placeholder="description"
                  />
                  <ProductStockNoticeField product={product} onChange={(value) => updateProduct(index, "stockNotice", value)} />
                  {renderProductSaleControls(product, index)}
                </article>
              ))}
            </div>
          </div>
        )}

        {activeTab === "copains" && (
          <div className="cartoon-border bg-cream p-6 md:p-8">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-3xl">Coin des Copains</h2>
              <button type="button" className="btn-cartoon btn-secondary" onClick={addProducer}>
                Ajouter un producteur
              </button>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)]">
              <aside className="card-cartoon bg-white p-4">
                <h3 className="font-display text-2xl">Producteurs ({draft.producers.length})</h3>
                <div className="mt-3 grid gap-2">
                  {draft.producers.length === 0 && (
                    <p className="text-sm text-charcoal">
                      Aucun producteur partenaire pour le moment.
                    </p>
                  )}
                  {draft.producers.map((producer) => (
                    <button
                      key={producer.id}
                      type="button"
                      onClick={() => setSelectedProducerId(producer.id)}
                      className={`rounded border-2 px-3 py-2 text-left transition-colors ${
                        selectedProducerId === producer.id
                          ? "border-[#1a1a1a] bg-[#e8f7f2]"
                          : "border-[#1a1a1a] bg-white hover:bg-[#f7f4ee]"
                      }`}
                    >
                      <p className="text-sm font-semibold text-ink">{producer.name || "Sans nom"}</p>
                      <p className="text-xs text-charcoal">
                        {formatProducerLocation(producer.department, producer.region)}
                      </p>
                    </button>
                  ))}
                </div>
              </aside>

              <div className="grid gap-4">
                {!selectedProducer || selectedProducerIndex < 0 ? (
                  <div className="card-cartoon bg-white p-5 text-charcoal">
                    Selectionne un producteur pour gerer sa fiche et ses produits.
                  </div>
                ) : (
                  <>
                    <article className="card-cartoon bg-white p-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.id}
                          onChange={(event) =>
                            updateProducer(selectedProducerIndex, "id", event.target.value)
                          }
                          placeholder="id"
                        />
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.name}
                          onChange={(event) =>
                            updateProducer(selectedProducerIndex, "name", event.target.value)
                          }
                          placeholder="nom producteur"
                        />
                        <input
                          className="h-10 border-2 border-[#1a1a1a] bg-[#f4f4f4] px-2 text-sm"
                          value={formatProducerLocation(selectedProducer.department, selectedProducer.region)}
                          readOnly
                          placeholder="localisation"
                        />
                        <select
                          className="h-10 border-2 border-[#1a1a1a] bg-white px-2 text-sm"
                          value={selectedProducer.region}
                          onChange={(event) =>
                            updateProducerRegion(selectedProducerIndex, event.target.value)
                          }
                        >
                          <option value="">-- Region --</option>
                          {FRENCH_REGIONS.map((region) => (
                            <option key={region} value={region}>
                              {region}
                            </option>
                          ))}
                        </select>
                        <select
                          className="h-10 border-2 border-[#1a1a1a] bg-white px-2 text-sm"
                          value={selectedProducer.department}
                          onChange={(event) =>
                            updateProducerDepartment(selectedProducerIndex, event.target.value)
                          }
                        >
                          <option value="">-- Departement --</option>
                          {(selectedProducer.region
                            ? FRENCH_DEPARTMENTS.filter(
                                (department) => department.region === selectedProducer.region,
                              )
                            : FRENCH_DEPARTMENTS
                          ).map((department) => (
                            <option key={department.code} value={department.name}>
                              {department.code} - {department.name}
                            </option>
                          ))}
                        </select>
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.website}
                          onChange={(event) =>
                            updateProducer(selectedProducerIndex, "website", event.target.value)
                          }
                          placeholder="website (https://...)"
                        />
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.socialLinks?.instagram ?? ""}
                          onChange={(event) =>
                            updateProducerSocialLink(
                              selectedProducerIndex,
                              "instagram",
                              event.target.value,
                            )
                          }
                          placeholder="instagram (https://...)"
                        />
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.socialLinks?.facebook ?? ""}
                          onChange={(event) =>
                            updateProducerSocialLink(
                              selectedProducerIndex,
                              "facebook",
                              event.target.value,
                            )
                          }
                          placeholder="facebook (https://...)"
                        />
                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={selectedProducer.socialLinks?.tiktok ?? ""}
                          onChange={(event) =>
                            updateProducerSocialLink(
                              selectedProducerIndex,
                              "tiktok",
                              event.target.value,
                            )
                          }
                          placeholder="tiktok (https://...)"
                        />
                      </div>

                      <textarea
                        className="mt-3 min-h-20 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                        value={selectedProducer.description}
                        onChange={(event) =>
                          updateProducer(selectedProducerIndex, "description", event.target.value)
                        }
                        placeholder="description"
                      />

                      <div className="admin-field-group mt-4 grid gap-3">
                        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-charcoal">
                          Donnees carte TCG
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {PRODUCER_CULTURE_TYPES.map((cultureType) => {
                            const active = (selectedProducer.cultureType ?? []).includes(cultureType);
                            return (
                              <button
                                key={cultureType}
                                type="button"
                                onClick={() =>
                                  toggleProducerCultureType(selectedProducerIndex, cultureType)
                                }
                                className={`pill-cartoon px-3 py-1 text-xs uppercase tracking-[0.08em] transition-colors ${
                                  active
                                    ? "bg-[#1a1a1a] text-white"
                                    : "bg-white text-ink hover:bg-[#f4f4f4]"
                                }`}
                                aria-pressed={active}
                              >
                                {PRODUCER_CULTURE_LABELS[cultureType]}
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid gap-3 md:grid-cols-2">
                          <select
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.climate}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "climate", event.target.value)
                            }
                          >
                            <option value="">Climat principal</option>
                            {selectedProducer.climate && !selectedProducerClimateInList && (
                              <option value={selectedProducer.climate}>
                                {`Valeur actuelle: ${selectedProducer.climate}`}
                              </option>
                            )}
                            {PRODUCER_CLIMATE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <select
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.soil}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "soil", event.target.value)
                            }
                          >
                            <option value="">Type de sol (familles agriculteur)</option>
                            {selectedProducer.soil && !selectedProducerSoilInList && (
                              <option value={selectedProducer.soil}>
                                {`Valeur actuelle: ${selectedProducer.soil}`}
                              </option>
                            )}
                            {PRODUCER_SOIL_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <input
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.altitude}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "altitude", event.target.value)
                            }
                            placeholder="altitude"
                          />
                          <input
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.speciality}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "speciality", event.target.value)
                            }
                            placeholder="specialite"
                          />
                          <input
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.experience}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "experience", event.target.value)
                            }
                            placeholder="experience (ex: 8 ans)"
                          />
                          <input
                            className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                            value={selectedProducer.founded}
                            onChange={(event) =>
                              updateProducer(selectedProducerIndex, "founded", event.target.value)
                            }
                            placeholder="annee de creation"
                          />
                        </div>

                        <input
                          className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                          value={(selectedProducer.certifications ?? []).join(", ")}
                          onChange={(event) =>
                            updateProducer(
                              selectedProducerIndex,
                              "certifications",
                              parseProducerCertificationsInput(event.target.value),
                            )
                          }
                          placeholder="certifications (separees par des virgules)"
                        />

                        <textarea
                          className="min-h-16 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                          value={selectedProducer.philosophy}
                          onChange={(event) =>
                            updateProducer(selectedProducerIndex, "philosophy", event.target.value)
                          }
                          placeholder="philosophie (phrase courte)"
                        />
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
                        <ProducerImageUpload
                          value={selectedProducer.image}
                          onChange={(nextImagePath) =>
                            updateProducer(selectedProducerIndex, "image", nextImagePath)
                          }
                        />
                        <button
                          type="button"
                          onClick={() => removeProducer(selectedProducerIndex)}
                          className="btn-cartoon btn-primary h-10"
                        >
                          Supprimer le producteur
                        </button>
                      </div>
                    </article>

                    <article className="card-cartoon bg-white p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-2xl">
                          Produits de {selectedProducer.name} ({selectedProducerProducts.length})
                        </h3>
                        <button
                          type="button"
                          className="btn-cartoon btn-secondary"
                          onClick={() => addPartnerProductForProducer(selectedProducer.id)}
                        >
                          Ajouter un produit
                        </button>
                      </div>

                      <div className="mt-4 grid gap-4">
                        {selectedProducerProducts.length === 0 && (
                          <p className="text-charcoal">Aucun produit pour ce producteur.</p>
                        )}
                        {selectedProducerProducts.map(({ product, index }) => (
                          <article key={`${product.id}-${index}`} className="rounded border-2 border-[#1a1a1a] bg-[#fdfcf9] p-4">
                            <div className={styles.productFields}>
                              <label data-wide>
                                Identifiant
                                <input
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={product.id}
                                  disabled={Object.hasOwn(draft.adminRevision?.products ?? {}, product.id)}
                                  onChange={(e) => updateProduct(index, "id", e.target.value)}
                                  placeholder="id"
                                />
                              </label>
                              <label data-wide>
                                Nom du produit
                                <input
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={product.name}
                                  onChange={(e) => updateProduct(index, "name", e.target.value)}
                                  placeholder="nom"
                                />
                              </label>
                              <label>
                                Catégorie
                                <select
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={product.category}
                                  onChange={(e) =>
                                    updateProduct(index, "category", e.target.value as ProductCategory)
                                  }
                                >
                                  {productCategoryOptions.map((category) => (
                                    <option key={category} value={category}>
                                      {categoryLabels[category]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Prix (€)
                                <input
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={product.price}
                                  type="number"
                                  step="0.01"
                                  onChange={(e) => updateProduct(index, "price", Number(e.target.value) || 0)}
                                  placeholder="prix"
                                />
                              </label>
                              <label>
                                Poids (g)
                                <input
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={Number.isFinite(product.weightGrams) ? product.weightGrams : ""}
                                  type="number"
                                  min={0}
                                  step={1}
                                  onChange={(event) => {
                                    const raw = event.target.value;
                                    if (!raw) {
                                      updateProduct(index, "weightGrams", undefined);
                                      return;
                                    }
                                    const parsed = Math.max(0, Math.round(Number(raw) || 0));
                                    updateProduct(index, "weightGrams", parsed > 0 ? parsed : undefined);
                                  }}
                                  placeholder="poids (g)"
                                />
                              </label>
                              <label>
                                TVA
                                <select
                                  className="h-10 border-2 border-[#1a1a1a] px-2 text-sm"
                                  value={product.vatRate ?? 20}
                                  onChange={(e) =>
                                    updateProduct(index, "vatRate", Number(e.target.value) as VatRate)
                                  }
                                >
                                  {VAT_RATE_OPTIONS.map((rate) => (
                                    <option key={rate} value={rate}>
                                      TVA {rate}%
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                            <div className="mt-3 grid gap-3 md:grid-cols-3">
                              <ProductImageUpload
                                images={product.images ?? [product.image]}
                                onChange={(nextImagePaths) => updateProductImages(index, nextImagePaths)}
                              />
                              <ProductVideoUpload
                                value={product.videoUrl}
                                onChange={(nextVideoUrl) => updateProduct(index, "videoUrl", nextVideoUrl)}
                              />
                              <ProductAnalysisUpload
                                value={product.analysisPdf}
                                onChange={(nextAnalysisPath) =>
                                  updateProductAnalysis(index, nextAnalysisPath)
                                }
                              />
                            </div>
                            <div className="mt-3">
                              <input
                                className="h-10 w-full border-2 border-[#1a1a1a] px-2 text-sm"
                                value={product.badge ?? ""}
                                onChange={(e) => updateProduct(index, "badge", e.target.value)}
                                placeholder="badge"
                              />
                            </div>
                            {renderProductCultureModeField(product, index)}
                            <ProductAromaField product={product} disabled={saving} onChange={(ids) => updateProduct(index, "aromaIds", ids)} />
                            <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                              Points bonus
                              <input
                                className="mt-1 h-10 w-full border-2 border-[#1a1a1a] px-2 text-sm"
                                value={product.bonusPoints ?? ""}
                                type="number"
                                min={0}
                                step={1}
                                onChange={(event) => {
                                  const raw = event.target.value;
                                  updateProduct(
                                    index,
                                    "bonusPoints",
                                    raw === "" ? undefined : Math.max(0, Math.floor(Number(raw) || 0)),
                                  );
                                }}
                                placeholder="Points bonus"
                              />
                            </label>
                            {renderVariantEditor(product, index)}
                            <div className="mt-3 grid gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-center">
                              <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                                <input
                                  type="checkbox"
                                  checked={product.featuredInPopup === true}
                                  onChange={(event) =>
                                    updateProduct(index, "featuredInPopup", event.target.checked)
                                  }
                                />
                                Badge Nouveauté du marché (4 premiers produits cochés)
                              </label>
                              <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-charcoal">
                                <input
                                  type="checkbox"
                                  checked={product.trackStock === true}
                                  onChange={(event) => {
                                    const enabled = event.target.checked;
                                    updateProduct(index, "trackStock", enabled);
                                    if (!enabled) {
                                      updateProduct(index, "stockQuantity", undefined);
                                    } else if (!Number.isFinite(Number(product.stockQuantity))) {
                                      updateProduct(index, "stockQuantity", 0);
                                    }
                                  }}
                                />
                                Suivre stock
                              </label>
                              <input
                                className="h-10 border-2 border-[#1a1a1a] px-2 text-sm disabled:opacity-50"
                                value={product.trackStock ? (product.stockQuantity ?? 0) : ""}
                                type="number"
                                min={0}
                                step={1}
                                disabled={product.trackStock !== true}
                                onChange={(event) =>
                                  updateProduct(
                                    index,
                                    "stockQuantity",
                                    Math.max(0, Math.floor(Number(event.target.value) || 0)),
                                  )
                                }
                                placeholder="Quantite stock"
                              />
                            </div>
                            <textarea
                              className="mt-3 min-h-20 w-full border-2 border-[#1a1a1a] p-2 text-sm"
                              value={product.description}
                              onChange={(e) => updateProduct(index, "description", e.target.value)}
                              placeholder="description"
                            />
                            <ProductStockNoticeField product={product} onChange={(value) => updateProduct(index, "stockNotice", value)} />
                            {renderProductSaleControls(product, index)}
                          </article>
                        ))}
                      </div>
                    </article>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {(["produits", "copains", "promos", "blog", "textes"] as AdminTab[]).includes(activeTab) && (
          <div className={styles.saveBar}>
            <p id="admin-save-store-feedback">
              {storeConflict ? "Sauvegarde bloquée : le stock ou le catalogue a changé. Ton brouillon est toujours à l’écran." : "Enregistre les modifications de la boutique."}
            </p>
            <button type="button" onClick={saveStore} aria-describedby="admin-save-store-feedback" disabled={saving || storeConflict || loadingStore || updatingOrderId !== null || archivingOrderIds.length > 0}>
              <Save size={18} aria-hidden="true" /> {saving ? "Sauvegarde…" : "Sauvegarder"}
            </button>
          </div>
        )}
        </div>
        {selectedOrder && (
          <AdminOrderDetailModal
            key={selectedOrder.id}
            order={selectedOrder}
            bitcoinPayments={bitcoinPayments?.[selectedOrder.id] ?? []}
            bitcoinHistoryUnavailable={!loadingBitcoinPayments && !bitcoinPayments}
            onBitcoinHistoryRefresh={() => loadPaymentHistory(selectedOrder.id)}
            onClose={closeOrderDetail}
          />
        )}
      </div>
    </section>
  );
}
