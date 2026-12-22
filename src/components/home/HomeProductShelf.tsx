"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import styles from "./HomeEditorialExperience.module.css";

// Keep the product cards server-rendered. On narrow screens the two columns
// double as a native, swipeable list with the same return position as the shop.
export function HomeProductShelf({ count, heading, children }: {
  count: number;
  heading: ReactNode;
  children: ReactNode;
}) {
  const shelf = useRef<HTMLDivElement>(null);
  const [last, setLast] = useState(false);

  function changePair() {
    const row = shelf.current;
    if (!row) return;
    const end = row.scrollWidth - row.clientWidth;
    row.scrollTo({ left: row.scrollLeft >= end - 1 ? 0 : end });
  }

  return (
    <>
      <div className={styles.productsHeader}>
        {heading}
        {count > 2 && (
          <button type="button" className={styles.nextPair} onClick={changePair}
            aria-label={last ? "Revoir les premiers produits" : "Voir les produits suivants"}
            aria-controls="etal-produits" data-ui-shape="control">
            {last ? <ChevronLeft aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
          </button>
        )}
      </div>
      <div ref={shelf} id="etal-produits" className={styles.productGrid}
        data-shop-horizontal-scroll
        onScroll={({ currentTarget: row }) => setLast(row.scrollLeft >= row.scrollWidth - row.clientWidth - 1)}>
        {children}
      </div>
    </>
  );
}
