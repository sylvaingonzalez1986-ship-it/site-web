import { List, RotateCcw, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { hasWarehouseEquipmentModel, WarehouseEquipmentIllustration } from "./KqGrowRoomEquipmentOverlay";
import styles from "./KqContextArc.module.css";

export type KqContextAction = {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
};

export type KqContextSelection = {
  id: string;
  label: string;
  tone: "floor" | "culture" | "water" | "air" | "storage";
  equipmentCode?: string;
  point: { x: number; y: number };
  actions: KqContextAction[];
  onClose: () => void;
};

export function KqContextArc({ selection, position, width, height }: {
  selection: KqContextSelection;
  position: { x: number; y: number };
  width: number;
  height: number;
}) {
  const [list, setList] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  const menuWidth = Math.min(width - 12, Math.max(260, selection.actions.length * 96));
  const left = Math.max(6, Math.min(width - menuWidth - 6, position.x - menuWidth / 2));
  const below = position.y < height / 2;
  const top = below ? Math.min(height - 148, Math.max(6, position.y + 12)) : Math.min(height - 144, Math.max(6, position.y - 134));
  const actionCenter = selection.actions.length === 1 ? 0 : (selection.actions.length - 1) / 2;

  return <div className={styles.arc} style={{ left, top, width: menuWidth,
    "--arc-anchor": `${Math.max(10, Math.min(menuWidth - 10, position.x - left))}px` } as CSSProperties}
    data-warehouse-context-arc="" data-list={list || undefined} data-below={below || undefined} data-tone={selection.tone}
    role="group" aria-label={`Actions · ${selection.label}`} onPointerDown={event => event.stopPropagation()}
    onPointerMove={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Escape") { event.preventDefault(); selection.onClose(); }
    }}>
    <div className={styles.actions}>
      {selection.actions.map(({ id, label, icon: Icon, onSelect }, index) => <button key={id} type="button"
        ref={index === 0 ? first : undefined} data-warehouse-context-action={id}
        style={{ "--arc-rise": `${actionCenter ? Math.abs(index - actionCenter) / actionCenter * 12 : 0}px` } as CSSProperties}
        onClick={onSelect}>
        <Icon size={18} aria-hidden="true" /><span>{label}</span>
      </button>)}
    </div>
    <div className={styles.caption}>
      <span>{selection.equipmentCode && hasWarehouseEquipmentModel(selection.equipmentCode)
        && <WarehouseEquipmentIllustration code={selection.equipmentCode} width={28} height={28} />}{selection.label}</span>
      <button type="button" aria-label={list ? "Afficher les actions en arc" : "Afficher les actions en liste"} aria-pressed={list}
        onClick={() => setList(value => !value)}>{list ? <RotateCcw size={17} aria-hidden="true" /> : <List size={17} aria-hidden="true" />}</button>
      <button type="button" aria-label="Fermer les actions" onClick={selection.onClose}><X size={18} aria-hidden="true" /></button>
    </div>
  </div>;
}
