"use client";

import { Anchor, Compass, Fish, Flower2, Heart, MoonStar, Sailboat, Shell, Sprout, Star, Sun, Waves } from "lucide-react";
import { useId, type CSSProperties } from "react";
import type { KqShopLabel } from "@/lib/kq-shop-label";
import styles from "./KqShopLabel.module.css";

export type KqShopPackageMaterial = "kraft" | "printed" | "glass";
export type KqShopPackageProps = {
  material: KqShopPackageMaterial;
  grams: 5 | 10;
  variety: string;
  label?: KqShopLabel | null;
};

export const KQ_LABEL_PALETTES = [
  ["#004f49", "#ffc85a"], ["#8d3220", "#ffcf69"], ["#49336e", "#ffc364"],
  ["#113660", "#ffc56d"], ["#56213d", "#ffa6b7"], ["#58260e", "#ffdd50"],
] as const;
export const kqLabelScenePath = (scene: number) => `/placard/boutique/etiquettes/decor${scene}.webp`;
const legacySeals = [Sun, Sprout, Anchor, Heart, MoonStar, Flower2, Sailboat, Shell, Waves, Star, Compass, Fish];
const typefaces = ['"KQ Baloo 2", system-ui, sans-serif', 'Georgia, serif', '"Space Grotesk", system-ui, sans-serif'];
const jarShapes = [
  "M5 10Q150 20 295 10V104Q150 94 5 104Z",
  "M14 5H286Q286 14 295 14V100Q286 100 286 109H14Q14 100 5 100V14Q14 14 14 5Z",
  "M5 20Q5 5 20 5H280Q295 5 295 20V94Q295 109 280 109H20Q5 109 5 94Z",
];
const sachetShapes = [
  "M5 56Q5 30 47 17Q150 -7 253 17Q295 30 295 56V214Q295 238 263 243Q150 265 37 243Q5 238 5 214Z",
  "M27 5H273Q273 27 295 27V233Q273 233 273 255H27Q27 233 5 233V27Q27 27 27 5Z",
  "M20 5H280Q295 5 295 20V240Q295 255 280 255H20Q5 255 5 240V20Q5 5 20 5Z",
];
const innerShapes = [
  "M15 54Q15 39 52 27Q150 4 248 27Q285 39 285 54V137Q150 154 15 137Z",
  "M35 15H265Q265 35 285 35V143H15V35Q35 35 35 15Z",
  "M15 24Q15 15 24 15H276Q285 15 285 24V143H15Z",
];
export type KqLabelLine = 0 | 1 | 2;
type ArtworkProps = KqShopPackageProps & { label: KqShopLabel; flat?: boolean; onInkLine?: (line: KqLabelLine) => void };

export function KqShopLabelArtwork({ material, grams, variety, label, flat = false, onInkLine }: ArtworkProps) {
  const id = `kq-label-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const jar = material === "glass" && !flat;
  const [base, sun] = KQ_LABEL_PALETTES[label.tone] ?? KQ_LABEL_PALETTES[0];
  const n = label.noBrand ? "" : label.name;
  const v = label.variety ?? variety;
  const w = label.weight ?? `${grams} g`;
  const shape = (jar ? jarShapes : sachetShapes)[label.cut] ?? (jar ? jarShapes[0] : sachetShapes[0]);
  const inner = jar ? "M14 20H131V94H14Z" : innerShapes[label.cut] ?? innerShapes[0];
  const words = (value: string, x: number, y: number, size: number, line: KqLabelLine, limit: number) => {
    if (!value) return null;
    const font = line === 0 ? label.font : label.lineFonts[line - 1];
    const extent = Math.max(1, Array.from(value).reduce((sum, c) => sum + (/[MWŒÆ@]/.test(c) ? .91 : /[liIrt .,']/u.test(c) ? .32 : /[A-ZÇÔÉÀÈ]/u.test(c) ? .70 : .57), 0));
    const fs = Math.min(size, limit / extent);
    return <text data-label-line={line} x={x} y={y - (size - fs) * .34} textAnchor="middle" fill={line === 0 ? "#fffae8" : sun}
      fontFamily={typefaces[font] ?? typefaces[0]} fontStyle={font === 1 ? "italic" : undefined} fontWeight={800} fontSize={fs}
      textLength={value.length > 6 || fs < size ? Math.min(limit, Math.round(extent * fs)) : undefined}
      lengthAdjust="spacingAndGlyphs">{value}</text>;
  };
  const rects = jar ? [[136,16,152,42],[136,58,152,22],[136,80,152,26]] : [[12,146,276,47],[38,193,224,25],[48,218,204,23]];
  const design = <g transform={flat ? undefined : jar ? "translate(39 97) scale(.34 .36)" : "translate(39 46) scale(.34 .39)"}>
    <path d={shape} fill={base} stroke="#14332e" strokeWidth="7" strokeLinejoin="round" />
    <path d={shape} fill="none" stroke="#fff8d5" strokeWidth="3.4" strokeLinejoin="round" />
    <defs><clipPath id={id}><path d={inner} /></clipPath></defs>
    <image href={kqLabelScenePath(label.scene)} x={12} y={jar ? 14 : 7} width={jar ? 122 : 276} height={jar ? 86 : 151} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${id})`} />
    <path d={inner} fill="none" stroke={sun} strokeWidth="3.4" strokeLinejoin="round" />
    {jar ? <>{words(n,210,47,24,0,145)}<path d="M151 57H270" stroke={sun} strokeWidth="1.7" />{words(v,210,75,15,1,143)}{words(w,210,93,15,2,143)}</> :
      <>{words(n,150,185,39,0,247)}
        <path d={`M28 193H272${w && w.length <= 4 ? "M83 228H116M184 228H217" : ""}`} fill="none" stroke={sun} strokeWidth="2.3" strokeLinecap="round" />
        {[42,258].map(x => <path key={x} fill={sun} d={`M${x} 199l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z`} />)}
        {words(v,150,214,21,1,184)}{words(w,150,236,16,2,w.length > 4 ? 192 : 56)}</>}
    <g pointerEvents="none" transform={jar ? "translate(9 26.3) scale(.43 .418)" : undefined}>
      {label.seals.map((seal, index) => {
        const Icon = legacySeals[seal.mark];
        if (!Icon) return null;
        return <g key={index} transform={`translate(${seal.x} ${seal.y}) rotate(${seal.r}) scale(${seal.size / 32})`}>
          <circle r={30} fill={sun} stroke="#123632" strokeWidth="2.8" />
          <circle r={24.8} fill={base} stroke="#fff4cc" strokeWidth="2" />
          <Icon x={-17} y={-17} width={34} height={34} color={sun} strokeWidth={2.5} />
        </g>;
      })}
    </g>
    {onInkLine && rects.map(([x,y,width,height], i) => <rect key={i} x={x} y={y} width={width} height={height} rx={7} fill="transparent"
      aria-hidden="true" className={styles.inkTarget} onClick={() => onInkLine(i as KqLabelLine)} />)}
  </g>;
  return <svg className={flat ? styles.flatLabel : styles.packageOverlay} viewBox={flat ? "-4 -4 308 268" : "0 0 180 180"}
    role={flat ? "img" : undefined} aria-hidden={!flat || undefined} aria-label={flat ? [n,v,w].filter(Boolean).join(" · ") : undefined}>{design}</svg>;
}

export function KqShopPackage({ material, grams, variety, label, onInkLine }: KqShopPackageProps & { onInkLine?: ArtworkProps["onInkLine"] }) {
  return <span className={styles.package} style={{ "--package-art": `url('/placard/boutique/packaging-${material}-v2.webp')` } as CSSProperties}
    role="img" aria-label={`${variety} · ${grams} g`}>
    {label && <KqShopLabelArtwork material={material} grams={grams} variety={variety} label={label} onInkLine={onInkLine} />}
  </span>;
}
