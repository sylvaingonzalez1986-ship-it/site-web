"use client";

import Link from "@/components/navigation/NavigationLink";
import Image from "next/image";
import { useEffect, useRef, type MouseEvent } from "react";
import { ArrowRight, Gift, MapPin, Settings2, ShoppingCart, UserRound, X } from "lucide-react";
import { KqPrintedArt, type KqPrintedArtKind } from "@/components/placard/KqPrintedArt";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useOverlayHistory } from "@/hooks/useOverlayHistory";
import { useRouter } from "./NavigationFeedback";
import { LoyaltyBadgeIllustration } from "@/components/account/LoyaltyBadgeIllustration";
import type { LoyaltyBadge } from "@/types/loyalty";
import styles from "./MobileNavigation.module.css";

const destinations = new Map<string, { art: KqPrintedArtKind; detail: string }>([
  ["/", { art: "quarter", detail: "La ferme et les copains" }],
  ["/boutique", { art: "commerce", detail: "En direct des producteurs" }],
  ["/arene", { art: "arena", detail: "Kanab Quest et les duels" }],
  ["/blog", { art: "newspaper", detail: "Actus, guides et opinions" }],
  ["/profil/collection", { art: "card-shop", detail: "Cartes et récompenses" }],
]);
const tools = new Set(["/admin", "/profil", "/compte/connexion"]);

type Props = {
  open: boolean;
  pathname: string;
  links: Array<{ href: string; label: string }>;
  onClose: () => void;
  onCart: () => void;
  totalItems: number;
  welcomePack: boolean;
  member: { name: string; badge: LoyaltyBadge } | null;
};

export function MobileNavigation({ open, pathname, links, onClose, onCart, totalItems, welcomePack, member }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const history = useOverlayHistory(open, onClose);
  const closeMenu = history.close;
  useBodyScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const modal = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    modal?.showModal();
    if (modal) modal.scrollTop = 0;
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches) closeMenu(); };
    desktop.addEventListener("change", closeOnDesktop);
    return () => { desktop.removeEventListener("change", closeOnDesktop); modal?.close(); previous?.focus?.({ preventScroll: true }); };
  }, [open, closeMenu]);

  function navigate(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    history.navigate(() => router.push(href));
  }

  return (
    <dialog ref={dialog} id="mobile-nav" data-site-navigation className={styles.menu} aria-labelledby="mobile-nav-title"
      onCancel={event => { event.preventDefault(); history.close(); }}>
      <div className={styles.rail}>
        <span className={styles.wordmark}>Les Chanvriers <strong>Bretons</strong></span>
        <button type="button" className={styles.cart} data-ui-shape="control" onClick={() => history.navigate(onCart)}
          aria-label={`Mon panier, ${totalItems} article${totalItems > 1 ? "s" : ""}`}>
          <ShoppingCart size={20} aria-hidden="true" />
          <span>Mon panier</span>
          <b aria-hidden="true">{totalItems > 99 ? "99+" : totalItems}</b>
        </button>
        <button type="button" className={styles.close} data-ui-shape="control" onClick={history.close} aria-label="Fermer le menu">
          <X aria-hidden="true" />
        </button>
      </div>
      <div className={styles.content}>
        <header className={styles.heading}>
          <div>
            <p>Fais comme chez toi !</p>
            <h2 id="mobile-nav-title">Où on va <span>?</span></h2>
          </div>
          <div aria-hidden="true" className={styles.scene}>
            <div className={styles.sun} />
            <svg viewBox="0 0 160 110" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M25 35l-9-5m18-6-4-10m16 6 2-9m85 32 10-5m-16-5 5-9" />
            </svg>
            {open && <Image src="/mascots/home-welcome.png" alt="" width={210} height={262} sizes="210px" />}
          </div>
        </header>
        <nav aria-label="Navigation principale mobile" className={styles.links}>
          {links.map(link => {
            const active = pathname === link.href ||
              (link.href === "/compte/connexion" && pathname.startsWith("/compte/")) ||
              (link.href !== "/" && link.href !== "/profil" && pathname.startsWith(link.href + "/"));
            const pack = welcomePack && link.href === "/profil/collection";
            const utility = tools.has(link.href);
            const destination = destinations.get(link.href);
            const Icon = link.href === "/admin" ? Settings2 : UserRound;
            return (
              <Link key={link.href} href={link.href} data-ui-shape="control" onClick={event => navigate(event, link.href)}
                aria-current={active ? "page" : undefined} className={`${styles.link} ${utility ? styles.tool : ""}`}>
                {utility ? <Icon size={20} aria-hidden="true" /> : (
                  <span className={styles.illustration} aria-hidden="true">
                    {open && <KqPrintedArt kind={destination?.art ?? "missions"} variant="destination" />}
                  </span>
                )}
                <span className={styles.copy}>
                  <span className={styles.label}>{link.label}</span>
                  {destination && <span className={styles.detail} aria-hidden="true">{destination.detail}</span>}
                </span>
                {pack && <small className={styles.pack}><Gift size={14} aria-hidden="true" />Pack offert</small>}
                {!utility && <span className={styles.here} aria-hidden="true"><MapPin size={16} />Ici</span>}
                <ArrowRight className={styles.arrow} size={20} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
        {member && (
          <Link href="/profil?tab=fidelite" onClick={event => navigate(event, "/profil?tab=fidelite")} className={styles.member}>
            <LoyaltyBadgeIllustration badgeId={member.badge.id} unlocked={member.badge.unlocked} size="sm" />
            <span>
              <small>Bienvenue {member.name}</small>
              <strong>{member.badge.unlocked ? `Le club · ${member.badge.label}` : "Le club des Chanvriers"}</strong>
              <em>Mes avantages fidélité</em>
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
      </div>
    </dialog>
  );
}
