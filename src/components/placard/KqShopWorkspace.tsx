"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, BarChart3, Megaphone, Package, ReceiptText, Store } from "lucide-react";
import type { KqCommerceSnapshot } from "@/lib/kanab-quest-commerce";
import type { KqShopLabel } from "@/lib/kq-shop-label";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KqChapterHeading } from "./KqChapterHeading";
import { KqOnlineDashboard, KqOnlineStore, type KqListingChange } from "./KqOnlineStore";
import { KqOnlineBusiness } from "./KqOnlineBusiness";
import { KqMarketingCampaigns } from "./KqMarketingCampaigns";
import { KqShopShowcase } from "./KqShopShowcase";
import retro from "../contest/ArenaRetro.module.css";
import styles from "./KqShopWorkspace.module.css";

const sections = [
  { id: "vitrine", title: "Vitrine", icon: Store },
  { id: "ventes", title: "Ventes", icon: ReceiptText },
  { id: "progres", title: "Progrès", icon: BarChart3 },
] as const;
type Tab = typeof sections[number]["id"];
type Section = Tab | "atelier";
type Ask = (title: string, description: string, body: Record<string, unknown>, cost?: number) => void;

export function KqShopWorkspace({
  data, now, busy, onAsk, onPrepareStock, onOpenBusiness, onOpenMerch, onOpenShop, initialListingId,
  listingChange, owner, onSaveLabel, initialShowcase = false,
}: {
  data: KqCommerceSnapshot; now?: number; busy: boolean; onAsk: Ask; onPrepareStock: () => void;
  onOpenBusiness?: () => void; onOpenMerch?: () => void; onOpenShop: () => void;
  initialListingId?: string; initialShowcase?: boolean; listingChange?: KqListingChange | null; owner?: string | null;
  onSaveLabel: (label: KqShopLabel, key: string) => Promise<void>;
}) {
  const id = useId();
  // Preserve existing links to an individual offer, including links from Loïc and campaigns.
  const initialSection: Section = initialShowcase && !initialListingId ? "vitrine" : "ventes";
  const [picked, setPicked] = useState<{ entry?: string; showcase: boolean; section: Section; listingId: string }>({ entry: initialListingId, showcase: initialShowcase, section: initialSection, listingId: initialListingId ?? "" });
  const current = picked.entry === initialListingId && picked.showcase === initialShowcase ? picked : { entry: initialListingId, showcase: initialShowcase, section: initialSection, listingId: initialListingId ?? "" };
  const [campaignOpen, setCampaignOpen] = useState(false);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const campaign = useRef<HTMLElement>(null);
  const previous = useRef<Tab>("ventes");
  const back = useRef<HTMLButtonElement>(null);
  const online = data.online;
  if (!online) return null;
  const shop = data.business?.shop;
  function select(section: Section, listingId = current.listingId) {
    if (section === "atelier" && current.section !== "atelier") {
      previous.current = current.section;
      requestAnimationFrame(() => back.current?.focus());
    } else if (current.section === "atelier") {
      requestAnimationFrame(() => tabs.current[sections.findIndex(tab => tab.id === section)]?.focus());
    }
    setPicked({ entry: initialListingId, showcase: initialShowcase, section, listingId });
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % sections.length : event.key === "ArrowLeft" ? (index + sections.length - 1) % sections.length : event.key === "Home" ? 0 : event.key === "End" ? sections.length - 1 : -1;
    if (next < 0 || busy) return;
    event.preventDefault();
    select(sections[next].id);
    tabs.current[next]?.focus();
  }
  function manageListing(listingId?: string) {
    setCampaignOpen(false);
    select("ventes", listingId ?? current.listingId);
    requestAnimationFrame(() => document.getElementById(id + "-ventes-panel")?.querySelector<HTMLElement>("[data-online-listings-heading]")?.focus({ preventScroll: true }));
  }
  if (current.section === "atelier") return <section className={styles.workspace} data-shop-workspace data-shop-packing aria-label="Mettre en vente en ligne">
    <header className={styles.header}>
      <button type="button" className={styles.back} ref={back} disabled={busy} onClick={() => select(previous.current)}>
        ← {previous.current === "vitrine" ? "Vitrine" : previous.current === "progres" ? "Progrès" : "Ventes"}
      </button>
      <span className={styles.cash}>Trésorerie <strong>{Number.isSafeInteger(data.cashCents) ? formatKqCash(data.cashCents) : "—"}</strong></span>
    </header>
    <KqOnlineStore data={data} busy={busy} now={now} onAsk={onAsk} onOpenBusiness={() => select("progres")}
        onOpenShop={onOpenShop} onSaveLabel={onSaveLabel} labelOwner={owner} />
  </section>;
  const time = now ?? Date.parse(online.serverNow);
  return <section className={styles.workspace} data-shop-workspace aria-labelledby={id + "-title"}>
    <header className={styles.header}>
      <KqChapterHeading title={shop?.name || "Ma boutique"} titleId={id + "-title"} compact />
      <span className={styles.cash}>Trésorerie <strong>{Number.isSafeInteger(data.cashCents) ? formatKqCash(data.cashCents) : "—"}</strong></span>
    </header>
    <div className={styles.tabs} data-kq-palette="choices">
      <button type="button" data-shop-workspace-tab="atelier" disabled={busy} className={retro.sectionSign} onClick={() => select("atelier")}>
        <Package size={18} aria-hidden="true" /><span>Paquets</span>
      </button>
      <div className={styles.views} role="tablist" data-kq-palette="choices" aria-label="Espaces de la boutique">
      {sections.map(({ id: code, title, icon: Icon }, index) => <button key={code} type="button" className={retro.sectionSign}
        role="tab" id={id + "-" + code + "-tab"} data-shop-workspace-tab={code}
        aria-controls={id + "-" + code + "-panel"} aria-selected={current.section === code} tabIndex={current.section === code ? 0 : -1}
        disabled={busy} ref={node => { tabs.current[index] = node; }} onKeyDown={e => navigate(e,index)} onClick={() => select(code)}>
        <Icon size={18} aria-hidden="true" /><span>{title}</span>
      </button>)}
      </div>
    </div>
    {sections.map(({ id: code }) => <div key={code} id={id + "-" + code + "-panel"} role="tabpanel" aria-labelledby={id + "-" + code + "-tab"}
      hidden={current.section !== code} className={styles.panel} tabIndex={0}>
      {current.section !== code ? null : code === "vitrine" ? <KqShopShowcase data={data} listingId={current.listingId} onSelectListing={listingId => select("vitrine",listingId)} onPrepare={() => select("atelier")} />
      : code === "ventes" ? <>
        {online.site.createdAt && <div className={styles.quick}>
          <button type="button" className={retro.sectionSign} disabled={busy} data-shop-campaign-open aria-expanded={campaignOpen} aria-controls={id+"-campaign"} onClick={() => {
            setCampaignOpen(value => !value);
            if (!campaignOpen) requestAnimationFrame(() => campaign.current?.focus());
          }}><Megaphone size={18} aria-hidden="true" />{campaignOpen ? "Fermer les campagnes" : "Campagnes commerciales"}<ArrowRight size={16} aria-hidden="true" /></button>
        </div>}
        <section id={id+"-campaign"} ref={campaign} tabIndex={-1} hidden={!campaignOpen} aria-label="Campagnes commerciales">
          {campaignOpen && <KqMarketingCampaigns data={data} now={time} busy={busy} onAsk={onAsk} onOpenPricing={manageListing} onPrepareStock={() => select("atelier")} initialListingId={current.listingId} />}
        </section>
        <KqOnlineDashboard data={data} now={now} busy={busy} onAsk={onAsk} initialListingId={current.listingId || undefined}
          listingChange={listingChange} onOpenShop={onOpenShop} onOpenMerch={onOpenMerch}
          onOpenBusiness={() => select("progres")} onPrepareStock={() => {
            if (data.stocks.some(stock => stock.route !== "biomass" && stock.remainingUnits >= 50)) select("atelier");
            else onPrepareStock();
          }} />
      </> : <KqOnlineBusiness data={data} listingId={current.listingId || undefined} now={time} busy={busy} onAsk={onAsk} onOpenShop={onOpenShop}
        onPrepareStock={() => select("atelier")} onViewSales={manageListing} businessDetails={onOpenBusiness ? <button type="button" className={retro.sectionSign} disabled={busy} onClick={onOpenBusiness}>Tous les outils du commerce</button> : undefined} />}
    </div>)}
  </section>;
}
