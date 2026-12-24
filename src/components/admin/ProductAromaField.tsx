"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { Check, ChevronRight, Search, X } from "lucide-react";
import {
  AROMA_GROUPS, MAX_PRODUCT_AROMAS, canPickProductAromas, getProductAromas, type AromaProduct,
} from "@/lib/product-aromas";
import styles from "./ProductAromaField.module.css";

function searchable(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[- ]+/g, " ").trim();
}

function Icon({ id, size }: { id: string; size: number }) {
  return <Image alt="" src={`/placard/flavors-v1/${id}.webp`} width={size} height={size} unoptimized />;
}

type Props = {
  product: AromaProduct & { name: string };
  disabled?: boolean;
  onChange: (ids: string[] | null) => void;
};

export function ProductAromaField({ product, disabled, onChange }: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<string[] | null>(null);
  if (!canPickProductAromas(product)) return null;

  const saved = getProductAromas(product);
  const initial = getProductAromas({ ...product, aromaIds: null });
  const selected = draft === null ? initial : getProductAromas({ ...product, aromaIds: draft });
  const ids = selected.map(({ icon }) => icon);
  const full = ids.length >= MAX_PRODUCT_AROMAS;
  const filter = searchable(query);
  const groups = editing ? AROMA_GROUPS.map(([name, choices]) => ({
    name, items: choices.filter(([id, label]) => searchable(`${name} ${label} ${id}`).includes(filter)),
  })).filter(group => group.items.length > 0) : [];

  function toggle(id: string) {
    if (ids.includes(id)) setDraft(ids.filter(value => value !== id));
    else if (!full) setDraft([...ids, id]);
  }

  return (
    <div className={styles.field}>
      <button type="button" ref={opener} className={styles.open} aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          setDraft(product.aromaIds ?? null);
          setQuery("");
          setEditing(true);
          dialog.current?.showModal();
        }}>
        <span className={styles.row}>
          <strong>Arômes du lot</strong>
          <span className={styles.action}>{saved.length ? "Modifier" : "Choisir"} <ChevronRight size={17} aria-hidden /></span>
        </span>
        {saved.length ? (
          <span className={styles.preview}>
            {saved.map(({ icon, label }) => <span key={icon}><Icon id={icon} size={30} />{label}</span>)}
          </span>
        ) : <span className={styles.hint}>Jusqu’à trois pictos sur la fiche produit</span>}
      </button>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId}
        onClose={() => {
          setEditing(false);
          opener.current?.focus({ preventScroll: true });
        }}>
        <header className={styles.heading}>
          <div>
            <h2 id={titleId}>Arômes du lot</h2>
            <p>{product.name || "Nouveau produit"}</p>
          </div>
          <button type="button" aria-label="Fermer sans appliquer" onClick={() => dialog.current?.close()}><X size={21} /></button>
        </header>
        {editing && <>
          <div className={styles.controls}>
            <div className={styles.row} role="status">
              <strong>{ids.length} / {MAX_PRODUCT_AROMAS}</strong>
              <span>{full ? "Retire un arôme pour le remplacer." : "Les deux premiers figurent sur la carte du Marché."}</span>
            </div>
            {selected.length > 0 && <div className={styles.picks}>
              {selected.map(({ icon, label }) => (
                <button key={icon} type="button" aria-label={`Retirer ${label}`} onClick={() => toggle(icon)}>
                  <Icon id={icon} size={26} />{label}<X size={14} aria-hidden />
                </button>
              ))}
            </div>}
            <label className={styles.search}>
              <Search size={18} aria-hidden />
              <input type="search" aria-label="Rechercher un arôme" placeholder="Agrumes, pin, crème…" value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  if (results.current) results.current.scrollTop = 0;
                }} />
            </label>
          </div>
          <div ref={results} className={styles.results}>
            {groups.length === 0 && <p role="status">Aucun arôme trouvé. Essaie un autre mot.</p>}
            {groups.map(({ name, items }) => (
              <section key={name}>
                <h3>{name}</h3>
                <div className={styles.grid}>
                  {items.map(([id, label]) => {
                    const order = ids.indexOf(id);
                    return (
                      <button key={id} type="button" aria-pressed={order >= 0}
                        disabled={full && order < 0} onClick={() => toggle(id)}>
                        {order >= 0 && <span aria-hidden>{order + 1}</span>}
                        <Icon id={id} size={52} />{label}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <footer className={styles.footer}>
            {initial.length > 0 && draft !== null ?
              <button type="button" onClick={() => setDraft(null)}>Arômes d’origine</button> :
              <button type="button" onClick={() => dialog.current?.close()}>Annuler</button>}
            <button type="button" className={styles.apply} disabled={disabled}
              onClick={() => {
                onChange(draft);
                dialog.current?.close();
              }}><Check size={18} aria-hidden />Appliquer</button>
          </footer>
        </>}
      </dialog>
    </div>
  );
}
