"use client";

import { useKqLanguage } from "@/components/placard/KqLanguage";
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref, type RefObject } from "react";
import Image from "next/image";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, FlaskConical, Layers3, Leaf, ShieldCheck } from "lucide-react";
import { carePackaging, mountCareShelfScene } from "./KqCareShelfScene";
import styles from "./KqCareShelf.module.css";

const families = [
  { name: "Nourrir", Icon: Leaf },
  { name: "Corriger", Icon: FlaskConical },
  { name: "Protéger", Icon: ShieldCheck },
  { name: "Substrats", Icon: Layers3 },
] as const;
export type CareShelfFamily = typeof families[number]["name"];
export type KqCareShelfProduct = {
  id: string;
  name: string;
  family: CareShelfFamily;
  stockLabel: string;
  method?: string;
  available: boolean;
  shape?: "bottle" | "jug" | "bag" | "box" | "sachet";
};
export type KqCareShelfArt = {
  drawProduct: (id: string, preview: HTMLCanvasElement) => void;
};

type Props = {
  products: readonly KqCareShelfProduct[];
  selectedProductId: string | null;
  onSelect: (id: string | null) => void;
  onUnavailable?: (id: string) => void;
  onDragMove: (id: string, x: number, y: number) => void;
  onDrop: (id: string, x: number, y: number) => void;
  onDragCancel: () => void;
  artRef?: Ref<KqCareShelfArt>;
};

type Gesture = {
  pointer: number;
  product: KqCareShelfProduct;
  startX: number;
  startY: number;
  scrollLeft: number;
  mode: "pending" | "browse" | "carry";
};

function ProductSilhouette({ product }: { product: KqCareShelfProduct }) {
  const design = carePackaging(product);
  const colors = {
    "--pack-body": `#${design.body.toString(16).padStart(6, "0")}`,
    "--pack-cap": `#${design.cap.toString(16).padStart(6, "0")}`,
  } as CSSProperties;
  return <span aria-hidden="true" className={styles.silhouette} data-shape={design.shape} style={colors}>
    <span>{design.caption}</span>
  </span>;
}

function ProductArtwork({ src }: { src: string }) {
  // The product name sits next to every occurrence; do not announce it twice.
  return <Image src={src} alt="" width={80} height={80} className={styles.productArtwork} draggable={false} />;
}

export function KqCareProductThumbnail({ product, artRef }: { product: KqCareShelfProduct; artRef: RefObject<KqCareShelfArt | null> }) {
  const artwork = getKqCareProductArtwork(product.id);
  const image = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!image.current) return;
    delete image.current.dataset.ready;
    artRef.current?.drawProduct(product.id, image.current);
  }, [artRef, product.id]);
  return <span aria-hidden="true" className={styles.thumbnail} data-care-product-thumbnail={product.id}>
    {artwork ? <ProductArtwork src={artwork.src} /> : <><canvas ref={image} /><ProductSilhouette product={product} /></>}
  </span>;
}

export function KqCareShelf({ products, selectedProductId, onSelect, onUnavailable, onDragMove, onDrop, onDragCancel, artRef }: Props) {
  const id = useId();
  const panelId = id + "-row";
  const availableFamilies = families.filter(({ name }) => products.some(product => product.family === name));
  const [pickedFamily, setPickedFamily] = useState<CareShelfFamily>("Nourrir");
  const family = availableFamilies.some(({ name }) => name === pickedFamily) ? pickedFamily : availableFamilies[0]?.name;
  const group = products.filter(product => product.family === family);
  // Stock changes update the HTML controls without replacing the shelf's GPU resources.
  const sceneKey = JSON.stringify(products.map(({ id, name, family, shape }) => ({ id, name, family, shape })));
  const sceneProducts = useMemo(() => JSON.parse(sceneKey) as Pick<KqCareShelfProduct, "id" | "name" | "family" | "shape">[], [sceneKey]);
  const [edges, setEdges] = useState({ before: false, after: false });
  const [carried, setCarried] = useState<KqCareShelfProduct | null>(null);
  const carriedArtwork = carried ? getKqCareProductArtwork(carried.id) : undefined;
  const track = useRef<HTMLDivElement>(null);
  const { t } = useKqLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const ghostModel = useRef<HTMLCanvasElement>(null);
  const shelfScene = useRef<ReturnType<typeof mountCareShelfScene>>(undefined);
  const point = useRef({ x: 0, y: 0 });
  const positions = useRef<Partial<Record<CareShelfFamily, number>>>({});
  const gesture = useRef<Gesture | null>(null);
  const blockClick = useRef(false);

  useImperativeHandle(artRef, () => ({
    drawProduct(id, preview) { shelfScene.current?.drawProduct(id, preview); },
  }), []);

  useLayoutEffect(() => {
    if (!carried) return;
    ghost.current?.style.setProperty("transform", `translate3d(${point.current.x}px, ${point.current.y}px, 0)`);
    if (ghostModel.current) shelfScene.current?.drawProduct(carried.id, ghostModel.current);
  }, [carried]);

  useLayoutEffect(() => {
    const node = track.current;
    if (!node || !family) return;
    node.scrollLeft = positions.current[family] ?? 0;
  }, [family]);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    function measure() {
      if (!node) return;
      const before = node.scrollLeft > 2;
      const after = node.scrollWidth - node.clientWidth - node.scrollLeft > 2;
      setEdges(previous => previous.before === before && previous.after === after ? previous : { before, after });
    }
    const size = new ResizeObserver(measure);
    size.observe(node);
    const row = node.firstElementChild;
    if (row) size.observe(row);
    node.addEventListener("scroll", measure, { passive: true });
    return () => {
      node.removeEventListener("scroll", measure);
      size.disconnect();
    };
  }, [family]);

  useEffect(() => {
    if (!canvas.current || !track.current) return;
    const scene = mountCareShelfScene(canvas.current, track.current, sceneProducts, t);
    shelfScene.current = scene;
    return () => {
      shelfScene.current = undefined;
      scene?.cleanup();
    };
  }, [sceneProducts, t]);

  function chooseFamily(next: CareShelfFamily) {
    if (next === family) return;
    if (family && track.current) positions.current[family] = track.current.scrollLeft;
    if (selectedProductId) onSelect(null);
    setPickedFamily(next);
  }

  function tabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = availableFamilies.length;
    let next = index;
    switch (event.key) {
      case "ArrowLeft": next = (index + count - 1) % count; break;
      case "ArrowRight": next = (index + 1) % count; break;
      case "Home": next = 0; break;
      case "End": next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    chooseFamily(availableFamilies[next].name);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  }

  function shift(direction: -1 | 1) {
    const node = track.current;
    if (!node) return;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollBy({ left: Math.max(100, node.clientWidth * .65) * direction, behavior: reduceMotion ? "instant" : "smooth" });
  }

  function start(event: PointerEvent<HTMLButtonElement>, product: KqCareShelfProduct) {
    if (!event.isPrimary || event.button !== 0 || !track.current) return;
    blockClick.current = false;
    gesture.current = {
      pointer: event.pointerId, product, startX: event.clientX, startY: event.clientY,
      scrollLeft: track.current.scrollLeft, mode: "pending",
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (active.mode === "pending") {
      if (Math.abs(dx) >= 9 && Math.abs(dx) > Math.abs(dy) * 1.15) active.mode = "browse";
      else if (active.product.available && dy <= -12 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        active.mode = "carry";
        setCarried(active.product);
      } else return;
      blockClick.current = true;
    }
    if (active.mode === "browse") {
      // Touch keeps its native horizontal scroller and momentum.
      if (event.pointerType === "mouse" && track.current) track.current.scrollLeft = active.scrollLeft - dx;
      return;
    }
    point.current = { x: event.clientX, y: event.clientY };
    ghost.current?.style.setProperty("transform", `translate3d(${event.clientX}px, ${event.clientY}px, 0)`);
    onDragMove(active.product.id, event.clientX, event.clientY);
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const active = gesture.current;
    if (active?.pointer !== event.pointerId) return;
    gesture.current = null;
    if (active.mode !== "carry") return;
    setCarried(null);
    if (cancelled) onDragCancel();
    else onDrop(active.product.id, event.clientX, event.clientY);
  }

  useEffect(() => {
    if (!carried) return;
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      gesture.current = null;
      setCarried(null);
      onDragCancel();
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [carried, onDragCancel]);

  if (!family) return <p className={styles.empty} data-care-shelf="">Aucun produit dans la réserve.</p>;
  return <section className={styles.shelf} data-care-shelf="" aria-label="Étagère de soins">
    <div className={styles.tabs} role="tablist" data-kq-palette="choices" aria-label="Familles de produits">
      {availableFamilies.map(({ name, Icon }, index) => <button key={name}
        id={`${id}-tab-${index}`} role="tab" type="button" className={styles.tab}
        aria-selected={family === name} aria-controls={panelId} tabIndex={family === name ? 0 : -1}
        data-care-family={name} onKeyDown={event => tabKey(event, index)} onClick={() => chooseFamily(name)}>
        <Icon size={16} aria-hidden="true" />{name}
      </button>)}
    </div>
    <div className={styles.board} data-care-overflow={edges.after || edges.before || undefined}>
      <div className={styles.display} id={panelId} role="tabpanel"
        aria-labelledby={`${id}-tab-${availableFamilies.findIndex(item => item.name === family)}`}>
        <canvas aria-hidden="true" className={styles.scene} ref={canvas} />
        <div className={styles.track} ref={track} data-care-track="">
          <div className={styles.row}>
            {group.map(product => {
              const artwork = getKqCareProductArtwork(product.id);
              return <button key={product.id} className={styles.product} type="button"
              data-care-product={product.id} data-care-in-hand={carried?.id === product.id ? "" : undefined}
              data-care-out-of-stock={!product.available || undefined}
              aria-disabled={!product.available && !onUnavailable}
              aria-pressed={product.available ? selectedProductId === product.id : undefined}
              aria-label={!product.available && onUnavailable ? `Réapprovisionner ${product.name}. ${product.stockLabel}` : undefined}
              onPointerDown={event => start(event, product)} onPointerMove={move}
              onPointerUp={finish} onPointerCancel={event => finish(event, true)}
              onLostPointerCapture={event => finish(event, true)}
              onClick={event => {
                if (event.detail && blockClick.current) {
                  blockClick.current = false;
                  return;
                }
                if (product.available) onSelect(selectedProductId === product.id ? null : product.id);
                else onUnavailable?.(product.id);
              }}>
              <span className={styles.art}>{artwork ? <ProductArtwork src={artwork.src} /> : <ProductSilhouette product={product} />}</span>
              <span className={styles.name}>{product.name}</span>
              <span className={styles.stock}>{product.stockLabel}</span>
              {product.method && <span className={styles.productMethod}>{product.method}</span>}
            </button>; })}
          </div>
        </div>
        <button className={`${styles.arrow} ${styles.previous}`} type="button" aria-controls={panelId}
          aria-label="Produits précédents" disabled={!edges.before} onClick={() => shift(-1)}><ChevronLeft aria-hidden="true" /></button>
        <button className={`${styles.arrow} ${styles.next}`} type="button" aria-controls={panelId}
          aria-label="Produits suivants" disabled={!edges.after} onClick={() => shift(1)}><ChevronRight aria-hidden="true" /></button>
      </div>
    </div>
    {carried && createPortal(<div aria-hidden="true" ref={ghost} className={styles.ghost} data-care-drag="">
      <div>{carriedArtwork ? <ProductArtwork src={carriedArtwork.src} /> : <><canvas ref={ghostModel} /><ProductSilhouette product={carried} /></>}<b>{carried.name}</b></div>
    </div>, document.body)}
  </section>;
}
