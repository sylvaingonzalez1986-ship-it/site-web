"use client";

import { KqHelpDashboard, KqHelpGrid, KqHelpNote } from "./KqHelpDashboard";
import Image from "next/image";
import { useEffect, useId, useRef } from "react";
import { Check, ChevronLeft, ChevronRight, MapPin, Store } from "lucide-react";
import { KQ_BRITTANY_DEPARTMENTS, KQ_BRITTANY_MAP_SOURCE } from "@/data/kq-brittany-map";
import { kqFlavorArt } from "./KqBuddieFlavors";
import { KQ_FLAVORS, type KqFlavorCode } from "@/lib/kanab-quest-buddie-flavors";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import { KQ_PROSPECTING_DEPARTMENTS, KQ_PROSPECTING_INTEREST_LABELS, KQ_STAFF_CITIES, type KqProspectingProduct } from "@/lib/kanab-quest-prospecting";
import { getKqProspectedShops } from "@/lib/kanab-quest-prospected-shops";
import { kqTourMapPoint } from "@/lib/kanab-quest-tour-map";
import styles from "./KqStaffProspectingMap.module.css";
import { KqTourQuotePreview, type KqTourPreviewProps } from "./KqTourQuotePreview";

// Use the same geographic points as the route tracker. Signed labels are
// offset around closely spaced points; a line keeps their true anchor visible.
const mapBounds = { width: 900, height: 560, north: -100 };
const plateOffsets: Readonly<Record<string, readonly [number, number]>> = {
  brest: [-38, -1], quimper: [-36, 0], lorient: [-27, 24], vannes: [0, 29],
  morlaix: [-20, -23], lannion: [18, -35], "saint-brieuc": [-11, -9],
  "saint-malo": [3, -34], dinan: [-4, 0], pontivy: [-7, -13],
  redon: [0, -4], rennes: [-11, 0], fougeres: [42, -8], vitre: [41, 10],
  nantes: [3, 0], angers: [11, 0], caen: [-2, 0],
};
const mapCities = KQ_STAFF_CITIES.flatMap(city => {
  const centre = kqTourMapPoint(city.id);
  if (!centre) return [];
  const [offsetX, offsetY] = plateOffsets[city.id] ?? [0, 0];
  return [{ city, centre, x: centre.x + offsetX, y: centre.y + offsetY }];
});

export type KqStaffProspectingMapProps = {
  cityId: string;
  onCityChange: (id: string) => void;
  disabled?: boolean;
  prospecting: Record<string, number>;
  networkPartners: number;
  bookingOnly?: boolean;
  tourPreview?: Omit<KqTourPreviewProps, "cityId">;
};

function Flavors({ flavors, city = false }: { flavors: readonly KqFlavorCode[]; city?: boolean }) {
  return <ul className={styles.flavors} aria-label="Goûts recherchés" data-prospecting-flavors={city || undefined}>{flavors.map(code => <li key={code}><Image src={kqFlavorArt(KQ_FLAVORS[code])} alt="" width={36} height={36} sizes="36px" /><span>{KQ_FLAVORS[code].label}</span></li>)}</ul>;
}

function Products({ products, city = false }: { products: readonly KqProspectingProduct[]; city?: boolean }) {
  return <ul className={styles.products} aria-label="Intérêt par famille de produits" data-prospecting-products={city || undefined}>{products.map(product => <li key={product.family} data-product-family={product.family} data-product-interest={product.interest}><div><strong>{product.label}</strong><span>{KQ_PROSPECTING_INTEREST_LABELS[product.interest]}</span></div><small>{product.examples.join(" · ")}</small></li>)}</ul>;
}

/** Controlled city selection. Costs and the prospecting command are confirmed by the parent form. */
export function KqStaffProspectingMap({ cityId, onCityChange, disabled = false, prospecting, networkPartners, tourPreview, bookingOnly = false }: KqStaffProspectingMapProps) {
  const titleId = useId(), mapHelpId = useId();
  const mapViewportRef = useRef<HTMLDivElement>(null);
  const mapBoardRef = useRef<HTMLDivElement>(null);
  const city = KQ_STAFF_CITIES.find(item => item.id === cityId);
  const named = getKqProspectedShops(prospecting, []);
  const namedCount = (id:string) => named.filter(shop=>shop.id.startsWith(id+":")).length;
  const department = city ? KQ_PROSPECTING_DEPARTMENTS.find(item => item.code === city.department) : undefined;
  const { width, height, north } = mapBounds;
  useEffect(() => {
    const viewport = mapViewportRef.current, board = mapBoardRef.current;
    const point = mapCities.find(entry => entry.city.id === cityId);
    if (!viewport || !board || !point) return;
    function revealCity() {
      if (!viewport || !board || !point) return;
      const x = point.x / width * board.clientWidth;
      const edge = 54;
      if (x - edge < viewport.scrollLeft || x + edge > viewport.scrollLeft + viewport.clientWidth) {
        viewport.scrollLeft = Math.max(0, x - viewport.clientWidth / 2);
      }
    }
    revealCity();
    const observer = new ResizeObserver(revealCity);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [cityId, width]);
  function selectCity(id: string) { if (!disabled && id !== cityId) onCityChange(id); }
  return <section className={styles.prospecting} data-staff-prospecting-map aria-labelledby={titleId}>
    <header className={styles.heading}><h4 id={titleId}>Choisir une destination</h4></header>
    <div className={styles.content} data-prospecting-city-details={city?.id ?? "none"} data-tutorial-observation={city && !disabled ? "staff-prospecting" : undefined}>
      <figure className={styles.mapSheet}>
        <div ref={mapViewportRef} className={styles.mapViewport} data-prospecting-map-viewport tabIndex={0} role="region" aria-label="Carte interactive des destinations de prospection" aria-describedby={mapHelpId} onKeyDown={event => {
          if (event.target !== event.currentTarget) return;
          const viewport = event.currentTarget;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); viewport.scrollLeft += event.key === "ArrowLeft" ? -160 : 160; }
          if (event.key === "Home" || event.key === "End") { event.preventDefault(); viewport.scrollLeft = event.key === "Home" ? 0 : viewport.scrollWidth; }
        }}>
          <div ref={mapBoardRef} className={styles.mapBoard}>
            <svg viewBox={`0 ${north} ${width} ${height}`} aria-hidden="true" className={styles.map}>
              {/* The extra coast is illustrative: only the Breton contours use the simplified IGN outlines. */}
              <path className={styles.neighborLand} d="M604 115 Q596 101 612 92 C638 75 633 57 627 40 Q621 18 623 -1 Q606 -20 604 -42 L598 -76 Q605 -90 629 -93 L669 -85 Q676 -63 689 -48 Q706 -35 716 -14 Q735 -7 775 -20 Q799 -54 832 -64 Q863 -66 900 -78 L900 460 L584 460 Q572 445 566 414 Q555 386 518 376 Q502 371 493 359 L514 298 L551 261 L596 210 Z" />
              <text x="80" y="-24" className={styles.sea}>Manche</text>
              <text x="94" y="376" className={styles.sea}>Océan Atlantique</text>
              {KQ_BRITTANY_DEPARTMENTS.map(shape => <g key={shape.code}><path d={shape.path} className={styles.department} data-prospecting-department={shape.code} data-selected={city?.department === shape.code} /><text x={shape.labelX} y={shape.labelY} className={styles.departmentCode} textAnchor="middle">{shape.code}</text></g>)}
              {mapCities.map(entry => <g key={entry.city.id} data-selected={entry.city.id === cityId}>
                <path d={`M${entry.centre.x} ${entry.centre.y}L${entry.x} ${entry.y}`} className={styles.leader} />
                <circle cx={entry.centre.x} cy={entry.centre.y} r={4} className={styles.cityDot} />
              </g>)}
              <g className={styles.north} transform="translate(831 66)"><path d="M0 35V5M-5 13L0 5L5 13" /><text x="0" y="0" textAnchor="middle">N</text></g>
            </svg>
            {mapCities.map(entry => {
              const item = entry.city, selected = item.id === cityId, count = namedCount(item.id);
              return <button key={item.id} type="button" className={styles.mapPin} data-prospecting-map-pin={item.id}
                style={{ left: entry.x / width * 100 + "%", top: (entry.y - north) / height * 100 + "%" }}
                aria-label={item.name + " · " + item.departmentName + (count ? " · "+count+" contact(s) nommé(s)" : "")} aria-pressed={selected} disabled={disabled}
                onClick={() => selectCity(item.id)}>
                {selected ? <Check size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}<span>{item.name}</span>{count>0&&<span className={styles.pinContact} data-map-contact-count={count} aria-hidden="true"><Store size={11}/>{count}</span>}
              </button>;
            })}
          </div>
        </div>
        <figcaption className={styles.mapCaption} id={mapHelpId}>
          <span>Touche une ville. Fais glisser la carte de côté ou utilise les flèches.</span>
          <div className={styles.mapControls}>
            <button type="button" aria-label="Déplacer la carte vers l’ouest" onClick={() => mapViewportRef.current?.scrollBy(-235, 0)}><ChevronLeft size={17} aria-hidden="true" /></button>
            <button type="button" aria-label="Déplacer la carte vers l’est" onClick={() => mapViewportRef.current?.scrollBy(235, 0)}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>
        </figcaption>
      </figure>
      {city ? <>
        <div className={styles.selection}><header className={styles.cityHeading}><MapPin size={22} aria-hidden="true" /><div><h5>{city.name}</h5><p>{city.department} · {city.departmentName}</p>{namedCount(city.id)>0&&<span className={styles.cityContacts}><Store size={16}/> {namedCount(city.id)} contact{namedCount(city.id)>1?"s":""} nommé{namedCount(city.id)>1?"s":""}</span>}</div></header>{bookingOnly ? <Image className={styles.tourArt} src="/placard/ui/prospection-tournee.webp" alt="" width={148} height={73} sizes="(max-width: 500px) 118px, 148px" /> : <dl className={styles.numbers}><div><dt>Frais de déplacement</dt><dd>{formatKqCash(city.travelCents)}</dd></div></dl>}</div>
        {tourPreview ? <KqTourQuotePreview cityId={city.id} onCityChange={selectCity} initiallyOpen={bookingOnly} {...tourPreview} /> : null}
        <details className={styles.marketProfile} data-prospecting-profile><summary>Connaître le marché local</summary><div className={styles.profileContent}>
          <dl className={styles.network}><div><dt>Partenariats signés ici</dt><dd>{(prospecting[city.id] ?? 0).toLocaleString("fr-FR")}</dd></div><div><dt>Réseau actuel de la ferme</dt><dd>{networkPartners.toLocaleString("fr-FR")} boutique{networkPartners > 1 ? "s" : ""}</dd></div></dl>
          <p className={styles.description}>{city.description}</p>
          <Flavors flavors={city.flavors} city />
          <Products products={city.products} city />
          {department ? <details className={styles.departmentDetails}><summary>Tendance départementale · {department.name}</summary><p>{department.description}</p><Flavors flavors={department.flavors} /><Products products={department.products} /></details> : null}
        </div></details>
      </> : <p>Choisis une ville pour voir les possibilités de tournée.</p>}
    </div>
    <details className={styles.about}><summary>À propos des marchés et de la carte</summary><KqHelpDashboard>
      <KqHelpGrid art="help-travel" items={[
        { label: "Villes", value: "Prospection renouvelable", detail: "Les visites réussies développent ton réseau. Le nombre de boutiques nommées varie selon la ville.", art: "help-travel" },
        { label: "Chances de réussite", value: "Aucun résultat garanti", detail: "Compétence, réputation et abonnés Instagram comptent.", art: "help-social" },
        { label: "Goûts et produits", value: "Profils fictifs du jeu", detail: "Sans bonus automatique ni prix garanti.", art: "help-quality" },
        { label: "Partenariats signés", value: "Total historique", detail: "Le réseau actuel évolue séparément.", art: "commerce" },
        { label: "Contours", value: <a href={KQ_BRITTANY_MAP_SOURCE.url} target="_blank" rel="noreferrer">{KQ_BRITTANY_MAP_SOURCE.label}</a>, detail: <a href={KQ_BRITTANY_MAP_SOURCE.licenceUrl} target="_blank" rel="noreferrer">{KQ_BRITTANY_MAP_SOURCE.licence}</a>, art: "help-travel" },
        { label: "Positions des villes", value: <a href={KQ_BRITTANY_MAP_SOURCE.centresUrl} target="_blank" rel="noreferrer">API Découpage administratif</a>, art: "quarter" },
      ]} />
      <KqHelpNote>Contours bretons simplifiés ; les régions voisines sont dessinées à titre de repère.</KqHelpNote>
    </KqHelpDashboard></details>
    <p className={styles.srOnly} role="status" aria-live="polite">{city ? city.name + " sélectionnée, " + city.departmentName + (bookingOnly ? "." : ". Trajet : " + formatKqCash(city.travelCents) + ".") : "Aucune ville sélectionnée."}</p>
  </section>;
}
