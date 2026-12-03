import Image from "next/image";
import type { Product } from "@/data/products";
import { getProductAromas } from "@/lib/product-aromas";
import styles from "./ProductAromas.module.css";

type Props = {
  product: Pick<Product, "id" | "description" | "category" | "isPack">;
  compact?: boolean;
};

export function ProductAromas({ product, compact = false }: Props) {
  const notes = getProductAromas(product, compact ? 2 : 3);
  if (!notes.length) return null;

  return (
    <div data-product-aromas={compact ? "compact" : "detail"} className={compact ? styles.compact : styles.detail}>
      {!compact && <h2 className={styles.title}>Arômes du lot</h2>}
      <ul className={styles.list} aria-label="Arômes du lot">
        {notes.map(({ icon, label }) => (
          <li key={icon} className={styles.note}>
            <Image src={`/placard/flavors-v1/${icon}.webp`} alt="" width={compact ? 24 : 38} height={compact ? 24 : 38} unoptimized />
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
