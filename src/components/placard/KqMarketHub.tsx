"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ChevronDown, FlaskConical, LayoutDashboard, MapPin, Settings2, ShoppingBag, TrendingUp } from "lucide-react";
import dynamic from "next/dynamic";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqGestureArt } from "./KqGestureArt";
import { KqPrintedArt } from "./KqPrintedArt";
import { KqCommerceDesk } from "./KqCommerceDesk";
import { KqTreasuryManagement } from "./KqTreasuryManagement";
import type { KqOnlineBusinessTab } from "./KqOnlineBusiness";
import type { KqCommerceReceipt } from "@/lib/kanab-quest-commerce";
import styles from "./KqMarketHub.module.css";
import retro from "../contest/ArenaRetro.module.css";
import { getKqCommerceSpace, tutorialKqMarketSection, type KqMarketSection } from "./kq-commerce-workspace";

/** Keep the existing section URLs and tutorial destinations. */
export type { KqMarketSection } from "./kq-commerce-workspace";

const KqSocialNetworks = dynamic(() => import("./KqSocialNetworks").then(module => module.KqSocialNetworks));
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
  const directory = useRef<HTMLElement>(null);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  const toolsPanel = useRef<HTMLDivElement>(null);
  const managementHeading = useRef<HTMLHeadingElement>(null);
  const commercePanel = useRef<HTMLDivElement>(null);
  const focusDestination = useRef<string | null>(null);
  const api = useKqTutorialApi();
  const activeSection = tutorialKqMarketSection(section ?? localSection, api.isTutorial);
  const activeSpace = getKqCommerceSpace(activeSection, managementDestination);
  const clients = activeSection === "demands" || activeSection === "prospecting";
  const managing = !clients && activeSection !== "sales";
  const inTool = managing && activeSection !== "overview";
  const socialSection = activeSection === "networks" || activeSection === "partnerships";
  const currentFocusKey = `${activeSection}:${managementDestination}`;
  useEffect(() => {
    if (currentFocusKey === focusDestination.current) {
      if (activeSection === "prospecting") return; // Focus when the lazy view mounts.
      focusDestination.current = null;
      // A demand or campaign can target an individual listing. Preserve that focus.
      if (commercePanel.current?.contains(document.activeElement) && document.activeElement?.closest("[data-online-listings-heading], [data-online-listing]")) return;
      const target = activeSection === "management" || socialSection ? managementHeading.current : commercePanel.current?.querySelector<HTMLHeadingElement>("[data-commerce-view-heading], [data-prospecting-heading]");
      target?.focus();
    }
  }, [activeSection, currentFocusKey, socialSection]);
  function select(next: KqMarketSection, destination?: KqOnlineBusinessTab, listingId?: string) {
    if (destination) setLocalManagementView(destination);
    if (next === "dashboard") setListingSelection({ entry: initialListingId, value: listingId });
    if (next === activeSection && toolsTrigger.current?.getClientRects().length
      && toolsPanel.current?.contains(document.activeElement)) toolsTrigger.current.focus();
    setToolsOpen(false);
    const targetKey = `${next}:${destination ?? managementDestination}`;
    focusDestination.current = targetKey === currentFocusKey ? null : targetKey;
    setLocalSection(next);
    onSectionChange?.(next, listingId, destination ?? managementDestination);
  }
  const prospectingHeading = useCallback((element: HTMLHeadingElement | null) => {
    if (element && focusDestination.current?.startsWith("prospecting:")) { focusDestination.current = null; element.focus(); }
  }, []);
  function viewSales(listingId?: string) {
    select("dashboard", undefined, listingId);
  }
  return <div className={styles.hub} data-embedded={embedded || undefined}>
    <div className={styles.workspace} data-sales={!api.isTutorial && activeSection === "sales" ? true : undefined}>
      <nav className={styles.navigation} aria-label="Commerce" onKeyDown={event => {
        if (event.key !== "Escape" || !toolsOpen || !toolsTrigger.current?.getClientRects().length) return;
        event.preventDefault();
        event.stopPropagation();
        setToolsOpen(false);
        toolsTrigger.current.focus();
      }}>
        {!embedded && <strong className={styles.identity}>Commerce</strong>}
        {api.isTutorial ? <><div className={styles.tabs} data-kq-palette="choices" data-lesson={api.isTutorial || undefined}>{primarySections.filter(item => item.code !== "prospecting" || !api.isTutorial).map(item => {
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
        </div></> : <div className={styles.tabs} data-workspaces data-kq-palette="choices">
          <button type="button" className={retro.sectionSign} data-market-section="sales" aria-current={activeSection === "sales" ? "page" : undefined}
            onClick={() => {
              if (onLotSelectionChange && (initialFlowerId || initialLotId)) onLotSelectionChange(undefined);
              else if (activeSection !== "sales") select("sales");
            }}><KqPrintedArt kind="harvest" variant="destination" /><span>Mes lots</span></button>
          <button type="button" className={retro.sectionSign} data-market-section="demands" aria-current={clients ? "page" : undefined}
            onClick={() => { if (!clients) select("demands"); }}><KqGestureArt kind="partenaires" size={32} /><span>Clients</span></button>
          <button type="button" className={retro.sectionSign} data-commerce-space="home" aria-current={managing ? "page" : undefined}
            aria-label={inTool ? "Gérer · revenir au bilan" : undefined}
            onClick={() => { if (activeSection !== "overview") select("overview"); }}>
            {inTool ? <ArrowLeft size={16} aria-hidden="true" data-return /> : <KqPrintedArt kind="accounts" variant="destination" />}<span>Gérer</span>
          </button>
        </div>}
      </nav>
      {!api.isTutorial && clients ? <nav className={styles.subnav} aria-label="Clients">
        <button type="button" aria-current={activeSection === "demands" ? "page" : undefined} onClick={() => select("demands")}>
          <KqGestureArt kind="vendre" size={32} />Demandes et primes
        </button>
        <button type="button" data-commerce-space="prospecting" aria-current={activeSection === "prospecting" ? "page" : undefined} onClick={() => select("prospecting")}>
          <KqGestureArt kind="prospection" size={32} />Prospection
        </button>
      </nav> : null}
      {!api.isTutorial && activeSpace === "communication" ? <nav className={styles.subnav} aria-label="Communication">
        <button type="button" data-communication-section="networks" aria-current={activeSection === "networks" ? "page" : undefined} onClick={() => select("networks")}>Réseaux</button>
        <button type="button" data-communication-section="partnerships" aria-current={activeSection === "partnerships" ? "page" : undefined} onClick={() => select("partnerships")}>Partenariats</button>
        <button type="button" data-communication-section="campaigns" aria-current={activeSection === "management" ? "page" : undefined} onClick={() => select("management", "marketing")}>Campagnes</button>
      </nav> : null}
      {activeSection === "prospecting" ? <div className={styles.content} ref={commercePanel}><KqCommerceProspecting initialTourId={initialTourId} headingRef={prospectingHeading} onOpenContact={onOpenContact} /></div>
      : socialSection ? <div className={styles.content}>
        <h1 className="sr-only" ref={managementHeading} tabIndex={-1}>{activeSection === "partnerships" ? "Partenariats" : "Réseaux sociaux"}</h1>
        <KqSocialNetworks embeddedView={activeSection === "partnerships" ? "sponsors" : "story"} onOpenEmbeddedSponsors={() => select("partnerships")} />
      </div> : activeSection !== "management" ? <div className={styles.content} ref={commercePanel}>
        {api.isTutorial && (activeSection === "sales" ? <div className={styles.contextLinks}><button type="button" className={styles.back} onClick={() => select("demands")}><TrendingUp size={16} aria-hidden="true" />Demandes clients · voir les primes<ArrowRight size={16} aria-hidden="true" /></button></div> : activeSection === "demands" ? <button type="button" className={styles.back} onClick={() => select("sales")}><ArrowLeft size={16} aria-hidden="true" />Retour à mes lots</button> : null)}
        {!api.isTutorial && activeSection === "overview" && <button type="button" className={styles.skip} aria-controls={marketToolsId}
          onClick={() => {
            directory.current?.focus({ preventScroll: true });
            directory.current?.scrollIntoView({ block: "start" });
          }}>Accéder aux outils <ArrowDown size={16} aria-hidden="true" /></button>}
        <KqCommerceDesk initialFlowerId={initialFlowerId} initialLotId={initialLotId} onLotSelectionChange={onLotSelectionChange} initialReceipt={initialReceipt} initialListingId={activeSection === "showcase" ? undefined : selectedListingId} initialContactId={initialContactId} mode={activeSection === "showcase" ? "dashboard" : activeSection} initialShowcase={activeSection === "showcase"} onModeChange={(next, listingId) => select(next, undefined, listingId)} onOpenShop={onOpenShop} onOpenTreasury={onOpenTreasury} onOpenStorage={onOpenStorage} onOpenCulture={onOpenCulture} onOpenBusiness={() => select("management", "site")} onOpenProspecting={api.isTutorial ? undefined : () => select("prospecting")} onOpenMerch={() => select("management", "merch")} />
        {!api.isTutorial && activeSection === "overview" && <nav ref={directory} id={marketToolsId} className={styles.directory} tabIndex={-1} aria-label="Outils de gestion">
          <h2>Outils de gestion</h2>
          <button type="button" data-commerce-space="boutique" data-market-section="showcase" onClick={() => select("showcase")}><KqPrintedArt kind="commerce" variant="destination" />Vitrine</button>
          <button type="button" data-market-section="dashboard" onClick={() => viewSales()}><KqGestureArt kind="vendre" size={36} />Annonces</button>
          <button type="button" data-market-section="management" onClick={() => select("management", "site")}><KqGestureArt kind="en-ligne" size={36} />Site web</button>
          <button type="button" data-commerce-space="studio" onClick={() => select("management", "brand")}><KqGestureArt kind="studio" size={36} />Studio</button>
          <button type="button" data-commerce-space="collections" onClick={() => select("management", "merch")}><KqGestureArt kind="textile" size={36} />Collections</button>
          <button type="button" data-commerce-space="communication" onClick={() => select("networks")}><KqGestureArt kind="reseaux" size={36} />Communication</button>
        </nav>}
      </div> : <div className={styles.content}>
        <main className={styles.management}>
          <h1 className="sr-only" ref={managementHeading} tabIndex={-1}>{api.isTutorial ? "Développer ma boutique" : managementDestination === "brand" ? "Studio" : managementDestination === "merch" ? "Collections" : managementDestination === "marketing" ? "Communication" : "Site internet"}</h1>
          <KqTreasuryManagement onOpenShop={onOpenShop} section="management" workspaceNavigation={!api.isTutorial} view={managementDestination} onViewChange={next => { setLocalManagementView(next); if (onManagementViewChange) onManagementViewChange(next); else onSectionChange?.("management", undefined, next); }} onPrepareStock={() => select("sales")} onViewSales={viewSales} />
        </main>
      </div>}
    </div>
  </div>;
}
