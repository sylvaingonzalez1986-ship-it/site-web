"use client";

import { useState } from "react";
import Image from "next/image";
import { ProductVideoModal } from "./ProductVideoModal";
import { ProductImageZoom } from "./ProductImageZoom";
import styles from "./ProductImageGallery.module.css";
import photoStyles from "./ProductPhoto.module.css";

type ProductImageGalleryProps = {
  images: string[];
  videoUrl?: string;
  productName: string;
  badge?: string;
  bonusPoints?: number;
  compact?: boolean;
};

export function ProductImageGallery({
  images,
  videoUrl,
  productName,
  badge,
  bonusPoints,
  compact = false,
}: ProductImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [videoOpen, setVideoOpen] = useState(false);
  const mediaItems = images.map((src) => ({ type: "image" as const, src }));
  const current = mediaItems[selectedIndex] ?? mediaItems[0];
  const currentSrc = current?.src ?? images[0] ?? "";
  const safeBonusPoints =
    Number.isFinite(Number(bonusPoints)) && Number(bonusPoints) > 0
      ? Math.floor(Number(bonusPoints))
      : 0;

  return (
    <div className={`${styles.gallery} ${compact ? styles.compact : ""}`}>
      {videoUrl && (
        <ProductVideoModal
          open={videoOpen}
          videoUrl={videoUrl}
          productName={productName}
          onClose={() => setVideoOpen(false)}
        />
      )}
      <div className={`${styles.main} ${photoStyles.frame}`} data-product-photo="gallery">
        <div className={photoStyles.window}>
          <Image
            src={currentSrc}
            alt={productName}
            fill
            priority
            sizes={compact ? "(max-width: 768px) 44vw, 42vw" : "(max-width: 768px) 100vw, 50vw"}
            className={`${compact ? "object-contain" : "object-cover"} ${photoStyles.image}`}
          />
        </div>
        <ProductImageZoom src={currentSrc} productName={productName} />
        {badge && (
          <span className={styles.badge}>
            {badge}
          </span>
        )}
        {safeBonusPoints > 0 && (
          <span className={styles.points}>
            +{safeBonusPoints} pts {"\u2605"}
          </span>
        )}
      </div>

      {mediaItems.length > 1 && (
        <div className={styles.thumbs}>
          {mediaItems.map((item, idx) => (
            <button
              key={item.src}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`${styles.thumb} ${photoStyles.frame} ${photoStyles.thumbnail} ${idx === selectedIndex ? styles.thumbActive : ""}`}
              data-product-photo="thumbnail"
              aria-pressed={idx === selectedIndex}
            >
              <span className={photoStyles.window}>
                <Image
                  src={item.src}
                  alt={`${productName} - vue ${idx + 1}`}
                  fill
                  sizes="80px"
                  className={`object-cover ${photoStyles.image}`}
                />
              </span>
            </button>
          ))}
        </div>
      )}

      {videoUrl && (
        <button data-ui-commerce="primary" data-ui-shape="control"
          type="button"
          onClick={() => setVideoOpen(true)}
          className="btn-cartoon btn-primary mt-1 inline-flex w-full items-center justify-center gap-2"
        >
          <span aria-hidden="true">▶</span>
          Regarder en video
        </button>
      )}
    </div>
  );
}
