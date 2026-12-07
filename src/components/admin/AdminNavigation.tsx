"use client";

import { BarChart3, BookOpen, Boxes, ChevronDown, FileText, Gift, ListChecks, Mail, MessageSquare, Package, Percent, ShoppingBag, Sprout, Swords, Target, Trophy, Truck, Users, UsersRound } from "lucide-react";
import styles from "./AdminWorkspace.module.css";

import type { AdminTab } from "@/lib/admin-view";

type NavigationItem = { id: AdminTab; label: string; icon: typeof Package; feature?: "contest" };
type NavigationGroup = { label: string; items: readonly NavigationItem[]; secondary?: boolean };

const groups: readonly NavigationGroup[] = [
  { label: "Commandes & clients", items: [
    { id: "a-traiter", label: "À traiter", icon: ListChecks },
    { id: "commandes", label: "Commandes", icon: ShoppingBag },
    { id: "clients", label: "Clients", icon: Users },
  ] },
  { label: "Catalogue & ventes", items: [
    { id: "produits", label: "Mes produits", icon: Package },
    { id: "ventes", label: "Ventes", icon: BarChart3 },
    { id: "copains", label: "Coin des copains", icon: Sprout },
    { id: "promos", label: "Promos", icon: Percent },
  ] },
  { label: "Contenu", items: [
    { id: "textes", label: "Accueil & boutique", icon: Boxes },
    { id: "blog", label: "Blog", icon: BookOpen },
    { id: "blog_comments", label: "Commentaires du blog", icon: MessageSquare },
    { id: "pages", label: "Pages libres", icon: FileText },
  ] },
  { label: "Concours & fidélité", items: [
    { id: "concours", label: "Concours & avis", icon: Trophy, feature: "contest" },
    { id: "loterie", label: "Cartes & packs (Buddies)", icon: Gift },
    { id: "missions", label: "Missions", icon: Target },
    { id: "soutiens", label: "Soutiens", icon: Gift },
  ] },
  { label: "Jeu", items: [
    { id: "jeu", label: "Jeu du Placard", icon: Swords, feature: "contest" },
  ] },
  { label: "Outils", secondary: true, items: [
    { id: "printful", label: "Printful", icon: Truck },
    { id: "newsletter", label: "Centre de mailing", icon: Mail },
    { id: "parrainage", label: "Parrainage", icon: UsersRound },
  ] },
];

export function getAdminNavigationGroups(showContest: boolean) {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.feature || showContest) }))
    .filter((group) => group.items.length > 0);
}

export function AdminNavigation({ activeTab, onChange, showContest }: {
  activeTab: AdminTab;
  onChange: (tab: AdminTab) => void;
  showContest: boolean;
}) {
  const visibleGroups = getAdminNavigationGroups(showContest);
  const buttons = (items: readonly NavigationItem[]) => items.map(({ id, label, icon: Icon }) => (
    <button key={id} type="button" onClick={() => onChange(id)} aria-current={activeTab === id ? "page" : undefined} aria-controls="admin-content">
      <Icon size={18} aria-hidden="true" />
      <span>{label}</span>
    </button>
  ));

  return (
    <nav className={styles.navigation} aria-label="Rubriques de l’administration">
      <div className={styles.mobileNavigation}>
        <label htmlFor="admin-section">Rubrique</label>
        <select id="admin-section" value={activeTab} onChange={(event) => onChange(event.target.value as AdminTab)} aria-controls="admin-content">
          {visibleGroups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.items.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <div className={styles.desktopNavigation}>
        {visibleGroups.map((group) => group.secondary ? (
          <details key={group.label} className={`${styles.navGroup} ${styles.navTools}`}
            open={group.items.some(({ id }) => id === activeTab) || undefined}>
            <summary>{group.label}<ChevronDown size={16} aria-hidden="true" /></summary>
            {buttons(group.items)}
          </details>
        ) : (
          <div key={group.label} className={styles.navGroup}>
            <p>{group.label}</p>
            {buttons(group.items)}
          </div>
        ))}
      </div>
    </nav>
  );
}
