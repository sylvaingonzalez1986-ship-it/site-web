"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, FlaskConical, LayoutDashboard, MapPin, Settings2, ShoppingBag, TrendingUp } from "lucide-react";
import dynamic from "next/dynamic";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqCommerceDesk } from "./KqCommerceDesk";
import { KqTreasuryManagement } from "./KqTreasuryManagement";
import type { KqOnlineBusinessTab } from "./KqOnlineBusiness";
import type { KqCommerceReceipt } from "@/lib/kanab-quest-commerce";
import styles from "./KqMarketHub.module.css";
import retro from "../contest/ArenaRetro.module.css";

/** Keep the existing section URLs and tutorial destinations. */
export type KqMarketSection = "overview" | "demands" | "sales" | "dashboard" | "management" | "prospecting";

const KqCommerceProspecting = dynamic(() => import("./KqCommerceProspecting").then(module => module.KqCommerceProspecting));

const primarySections = [
  { code: "sales", label: "Vendre", icon: FlaskConical },
  { code: "dashboard", label: "Mon stock en vente", icon: ShoppingBag },
  { code: "prospecting", label: "Prospection", icon: MapPin },
] as const;

export function KqMarketHub({ embedded = false, onOpenShop, onOpenTreasury, onOpenStorage, onOpenCulture, section, onSectionChange, managementView, onManagementViewChange, initialFlowerId, initialLotId, onLotSelectionChange, initialReceipt, initialListingId, initialContactId, initialTourId, onOpenContact }: {
  embedded?: boolean;
  onOpenShop: (equipmentCode?: string, flowerId?: string, lotId?: string) => void;
  onOpenTreasury?: () => void;
  onOpenStorage?: (flowerId?: string, lotId?: string) => void;
  onOpenCulture?: () => void;
  section?: KqMarketSection;
  onSectionChange?: (section: KqMarketSection, listingId?: string, businessView?: KqOnlineBusinessTab) => void;
  managementView?: KqOnlineBusinessTab;
  onManagementViewChange?: (view: KqOnlineBusinessTab) => void;
  initialFlowerId?: string;
  initialLotId?: string;
  onLotSelectionChange?: (selectedId: string | undefined, flowerId?: string) => void;
  initialReceipt?: KqCommerceReceipt;
  initialListingId?: string;
  initialContactId?: string;
  initialTourId?: string;
  onOpenContact?: (id: string) => void;
}) {
  const [localSection, setLocalSection] = useState<KqMarketSection>(initialListingId ? "dashboard" : initialFlowerId || initialLotId ? "sales" : "overview");
  const [localManagementView, setLocalManagementView] = useState<KqOnlineBusinessTab>("site");
  const managementDestination = managementView ?? localManagementView;
  const [listingSelection, setListingSelection] = useState({ entry: initialListingId, value: initialListingId });
  // URL history can change the target without remounting the whole commerce hub.
  // Keep local destinations (notably the merch workshop) when leaving that target.
  if (listingSelection.entry !== initialListingId) {
    setListingSelection({ entry: initialListingId, value: initialListingId });
  }
  const selectedListingId = listingSelection.entry === initialListingId ? listingSelection.value : initialListingId;
  const [toolsOpen, setToolsOpen] = useState(false);
  const marketToolsId = useId();
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  const toolsPanel = useRef<HTMLDivElement>(null);
  const managementHeading = useRef<HTMLHeadingElement>(null);
  const commercePanel = useRef<HTMLDivElement>(null);
  const focusDestination = useRef<KqMarketSection | null>(null);
  const api = useKqTutorialApi();
  const activeSection = api.isTutorial && (section ?? localSection) === "prospecting" ? "overview" : section ?? localSection;
  useEffect(() => {
    if (activeSection === focusDestination.current) {
      if (activeSection === "prospecting") return; // Focus when the lazy view mounts.
      focusDestination.current = null;
      // A demand or campaign can target an individual listing. Preserve that focus.
      if (commercePanel.current?.contains(document.activeElement) && document.activeElement?.closest("[data-online-listings-heading], [data-online-listing]")) return;
      const target = activeSection === "management" ? managementHeading.current : commercePanel.current?.querySelector<HTMLHeadingElement>("[data-commerce-view-heading], [data-prospecting-heading]");
      target?.focus();
    }
  }, [activeSection]);
  function select(next: KqMarketSection, destination?: KqOnlineBusinessTab, listingId?: string) {
    if (destination) setLocalManagementView(destination);
    if (next === "dashboard") setListingSelection({ entry: initialListingId, value: listingId });
    if (next === activeSection && toolsTrigger.current?.getClientRects().length
      && toolsPanel.current?.contains(document.activeElement)) toolsTrigger.current.focus();
    setToolsOpen(false);
    focusDestination.current = next === activeSection ? null : next;
    setLocalSection(next);
    onSectionChange?.(next, listingId, destination ?? managementDestination);
  }
  const prospectingHeading = useCallback((element: HTMLHeadingElement | null) => {
    if (element && focusDestination.current === "prospecting") { focusDestination.current = null; element.focus(); }
  }, []);
  function viewSales(listingId?: string) {
    select("dashboard", undefined, listingId);
  }
  return <div className={styles.hub} data-embedded={embedded || undefined}>
    <div className={styles.workspace}>
      <nav className={styles.navigation} aria-label="Commerce" onKeyDown={event => {
        if (event.key !== "Escape" || !toolsOpen || !toolsTrigger.current?.getClientRects().length) return;
        event.preventDefault();
        event.stopPropagation();
        setToolsOpen(false);
        toolsTrigger.current.focus();
      }}>
        {!embedded && <strong className={styles.identity}>Commerce</strong>}
        <div className={styles.tabs} data-lesson={api.isTutorial || undefined}>{primarySections.filter(item => item.code !== "prospecting" || !api.isTutorial).map(item => {
          const Icon = item.icon;
          const active = item.code === activeSection || (item.code === "sales" && activeSection === "demands");
          return <button key={item.code} type="button" className={retro.sectionSign} data-market-section={item.code} aria-current={active ? "page" : undefined} onClick={() => item.code === "dashboard" ? viewSales() : select(item.code)}><Icon size={18} aria-hidden="true" /><span>{item.code === "dashboard" && !api.isTutorial ? "Ma boutique" : item.label}</span></button>;
        })}</div>
        <button ref={toolsTrigger} type="button" className={styles.menuToggle} data-market-tools aria-expanded={toolsOpen} aria-controls={marketToolsId} onClick={() => setToolsOpen(open => !open)}>
          Outils du commerce <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div ref={toolsPanel} className={styles.tools} id={marketToolsId} data-open={toolsOpen || undefined}>
          <button type="button" className={`${styles.summaryLink} ${retro.sectionSign}`} aria-current={activeSection === "overview" ? "page" : undefined} onClick={() => select("overview")}><LayoutDashboard size={16} aria-hidden="true" />Synthèse</button>
          <button type="button" className={`${styles.summaryLink} ${retro.sectionSign}`} data-market-section="management" aria-current={activeSection === "management" ? "page" : undefined} onClick={() => select("management")}><Settings2 size={16} aria-hidden="true" />Développer ma boutique</button>
        </div>
      </nav>
      {activeSection === "prospecting" ? <div className={styles.content} ref={commercePanel}><KqCommerceProspecting initialTourId={initialTourId} headingRef={prospectingHeading} onOpenContact={onOpenContact} /></div>
      : activeSection !== "management" ? <div className={styles.content} ref={commercePanel}>
        {activeSection === "sales" ? <div className={styles.contextLinks}><button type="button" className={styles.back} onClick={() => select("demands")}><TrendingUp size={16} aria-hidden="true" />Demandes clients · voir les primes<ArrowRight size={16} aria-hidden="true" /></button></div> : activeSection === "demands" ? <button type="button" className={styles.back} onClick={() => select("sales")}><ArrowLeft size={16} aria-hidden="true" />Retour à mes lots</button> : null}
        <KqCommerceDesk initialFlowerId={initialFlowerId} initialLotId={initialLotId} onLotSelectionChange={onLotSelectionChange} initialReceipt={initialReceipt} initialListingId={selectedListingId} initialContactId={initialContactId} mode={activeSection} onModeChange={(next, listingId) => select(next, undefined, listingId)} onOpenShop={onOpenShop} onOpenTreasury={onOpenTreasury} onOpenStorage={onOpenStorage} onOpenCulture={onOpenCulture} onOpenBusiness={() => select("management")} onOpenMerch={() => select("management", "merch")} />
      </div> : <div className={styles.content}>
        <main className={styles.management}>
          <h1 className="sr-only" ref={managementHeading} tabIndex={-1}>Développer ma boutique</h1>
          <KqTreasuryManagement onOpenShop={onOpenShop} section="management" view={managementDestination} onViewChange={next => { setLocalManagementView(next); onManagementViewChange?.(next); }} onPrepareStock={() => select("sales")} onViewSales={viewSales} />
        </main>
      </div>}
    </div>
  </div>;
}
