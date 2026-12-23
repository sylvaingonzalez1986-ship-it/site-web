"use client";

import { useEffect, useRef } from "react";
import styles from "./ArticleReader.module.css";

export function ReadingProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    const article = bar?.closest("article");
    if (!bar || !article) return;

    const header = document.querySelector("header[data-site-navigation]");
    let distance = 0;

    const update = () => {
      const progress = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 1;
      bar.style.transform = `scaleX(${progress})`;
    };

    const measure = () => {
      // The article ends before the sharing, rating and comment controls.
      distance = article.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      bar.style.top = `${header?.getBoundingClientRect().bottom ?? 0}px`;
      update();
    };

    const observer = new ResizeObserver(measure);
    observer.observe(article);
    if (header) observer.observe(header);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return <div ref={barRef} className={styles.progress} data-reading-progress aria-hidden="true" />;
}
