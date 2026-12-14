"use client";
import { KqGameLoading } from "./KqGameLoading";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { KQ_TCO_ACCOUNT, KQ_TCO_MAGNESIUM_RECIPE, KQ_TCO_ROUTE, KQ_TCO_SOURCE, quoteKqTcoBrew, type KqTcoCommand, type KqTcoFloor, type KqTcoPosition, type KqTcoSnapshot } from "@/lib/kq-tco-workbench";
import { formatKqCash } from "@/lib/kanab-quest-equipment";
import board from "./KqWarehousePilotage.module.css";
import styles from "./KqTcoWorkbench.module.css";

const litres = (ml: number) => `${(ml / 1000).toLocaleString("fr-FR")} L`;
const states = { brewing: "En préparation", ready: "Prêt à récupérer", stored: "Prêt à utiliser", used: "Utilisé", expired: "Expiré" } as const;

export function KqTcoFloorPicker({ floor, position, working, onChoose }: {
  floor: KqTcoFloor; position?: KqTcoPosition | null; working: boolean;
  onChoose: (x: number, y: number) => void;
}) {
  const available = new Set(floor.openCells);
  const rows = [...new Set(floor.openCells.map(i => Math.floor(i / floor.columns)))];
  const [row, setRow] = useState(position?.y ?? rows[0]);
  const [column, setColumn] = useState(position?.x ?? 0);
  const y = rows.includes(row) ? row : rows[0];
  const columns = floor.openCells.filter(i => Math.floor(i / floor.columns) === y).map(i => i % floor.columns);
  const x = columns.includes(column) ? column : columns[0];
  const hasOption = x !== undefined && y !== undefined;
  const unchanged = position?.x === x && position?.y === y;
  return <section className={styles.card} aria-label="Choisir la case de la cuve">
    <p>Choisis une case libre. Le jeu vérifie aussi le passage avant d’enregistrer.</p>
    <div className={styles.floorGrid} style={{ "--tco-columns": floor.columns } as CSSProperties} aria-hidden="true">
      {Array.from({ length: floor.columns * floor.rows }, (_, i) => <span key={i}
        data-tco-filled={!available.has(i) || undefined}
        data-tco-installed={!!position && i === position.y * floor.columns + position.x || undefined}
        data-tco-selected={hasOption && i === y * floor.columns + x || undefined} />)}
    </div>
    {hasOption ? <>
      <div className={styles.coordinates}>
        <label>Rangée<select value={y} onChange={e => setRow(Number(e.currentTarget.value))}>
          {rows.map(v => <option key={v} value={v}>{v + 1}</option>)}
        </select></label>
        <label>Colonne<select value={x} onChange={e => setColumn(Number(e.currentTarget.value))}>
          {columns.map(v => <option key={v} value={v}>{v + 1}</option>)}
        </select></label>
      </div>
      <button type="button" className={board.control} disabled={working || unchanged} onClick={() => onChoose(x, y)}>
        {position ? "Déplacer à cette case" : "Installer à cette case"}
      </button>
    </> : <p>Aucune case libre. Réaménage le plan de l’entrepôt.</p>}
  </section>;
}
export function KqTcoWorkbench({ onChange, embedded = false }: { onChange: () => void; embedded?: boolean }) {
  const [open, setOpen] = useState(false), [snapshot, setSnapshot] = useState<KqTcoSnapshot | null>(null);
  const [working, setWorking] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [volume, setVolume] = useState(2000), [zone, setZone] = useState(""), [lot, setLot] = useState(""), [portion, setPortion] = useState(500);
  const [confirm, setConfirm] = useState<{ command: KqTcoCommand; label: string } | null>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const openConfirmation: typeof setConfirm = next => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirm(next);
  };
  useEffect(() => {
    if (confirm) confirmRef.current?.focus();
  }, [confirm]);
  const dismissConfirmation = () => {
    setConfirm(null);
    const previous = opener.current;
    window.requestAnimationFrame(() => { if (previous?.isConnected) previous.focus(); });
  };
  const confirmation = confirm && <div ref={confirmRef} tabIndex={-1} className={styles.confirm} role="group" aria-label="Confirmation TCO"
    onKeyDown={event => { if (event.key === "Escape" && !working) dismissConfirmation(); }}>
    <p>{confirm.label}</p>
    <div className={styles.actions}>
      <button type="button" className={board.control} disabled={working} onClick={async () => {
        if (await read(confirm.command)) {
          setConfirm(null);
          if (confirm.command.action === "install") setChoosing(false);
          window.requestAnimationFrame(() => {
            const next = confirm.command.action === "buy-part"
              ? primaryRef.current?.closest("[data-tco-state]")?.querySelector<HTMLButtonElement>("[data-tco-primary-replace]") : null;
            (next ?? primaryRef.current ?? opener.current)?.focus();
          });
        }
      }}>Confirmer</button>
      <button type="button" className={board.control} disabled={working} onClick={dismissConfirmation}>Annuler</button>
    </div>
  </div>;
  const account = useRef<string | null>(null);
  const pendingRequest = useRef<{ key: string; fingerprint: string } | null>(null);
  const busy = useRef(false);
  const read = useCallback(async (command?: KqTcoCommand) => {
    if (busy.current) return false;
    busy.current = true; setWorking(true); setError("");
    try {
      let init: RequestInit = { cache: "no-store" };
      if (command) {
        if (!account.current) throw new Error("Actualise l’atelier avant de confirmer.");
        const fingerprint = JSON.stringify(command);
        if (pendingRequest.current?.fingerprint !== fingerprint) pendingRequest.current = { key: crypto.randomUUID(), fingerprint };
        init = { ...init, method: "POST", headers: { "Content-Type": "application/json", [KQ_TCO_ACCOUNT]: account.current },
          body: JSON.stringify({ ...command, requestKey: pendingRequest.current.key }) };
      }
      const response = await fetch(KQ_TCO_ROUTE, init);
      const data = await response.json();
      const scope = response.headers.get(KQ_TCO_ACCOUNT);
      if (account.current && scope && account.current !== scope) {
        account.current = null; pendingRequest.current = null; setSnapshot(null);
        throw new Error("Le compte a changé. Actualise l’atelier.");
      }
      if (!response.ok) {
        if (response.status < 500) pendingRequest.current = null;
        throw new Error(data.error ?? "Atelier indisponible.");
      }
      account.current = scope; setSnapshot(data);
      if (command) { pendingRequest.current = null; setNotice(command.action === "buy-part" ? "Pièce ajoutée à la réserve." : command.action === "replace-part" ? "Pièce remplacée. Vérifie l’état de la cuve." : command.action === "brew" ? "Préparation lancée." : "Action enregistrée."); onChange(); }
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Atelier indisponible."); return false; }
    finally { setWorking(false); busy.current = false; }
  }, [onChange]);
  useEffect(() => {
    if (!open && !embedded) return;
    void read();
    const timer = window.setInterval(() => { if (!document.hidden) void read(); }, 30_000);
    return () => window.clearInterval(timer);
  }, [open, read, embedded]);
  const [withMagnesium,setWithMagnesium]=useState(false);
  const options = snapshot?.batches.filter(b => b.status === "stored") ?? [];
  const selected = options.find(b => b.id === lot) ?? options[0];
  const zones = snapshot?.zones ?? [];
  const target = zones.find(z => z.id === zone) ?? zones[0];
  const maxMl = target && selected ? Math.min(selected.remainingMl, target.area * 1000) : 0;
  const mineral=selected?.recipe===KQ_TCO_MAGNESIUM_RECIPE;
  const amount = mineral ? (maxMl>=1000?1000:0) : Math.min(portion, maxMl);
  const choose = (x: number, y: number) => {
    if (!snapshot?.floor) return;
    openConfirmation({ command: { action: "install", x, y, expectedLayoutRevision: snapshot.floor.revision, expectedPositionVersion: snapshot.floor.positionVersion },
      label: `${snapshot.position ? "Déplacer" : "Installer"} la cuve : rangée ${y + 1}, colonne ${x + 1} ?` });
  };
  const visible = embedded || open;
  const content = <div className={styles.inner}>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!snapshot && !error && <KqGameLoading>Lecture de l’atelier…</KqGameLoading>}
      {snapshot && <>
        {!snapshot.machine ? <>
          <h3>Kit Terralba · 11 L</h3>
          {/* eslint-disable-next-line @next/next/no-img-element -- Local pre-sized WebP, rendered identically in fixtures. */}
          <img className={styles.product} src="/placard/terralba/terralba-kit-tco-11l.webp" alt="Cuve seule du kit Terralba 11 L, seau noir à robinet." width="160" height="160" />
          <p>Cuve de 11 L, pompe à air de 432 L/h, filtre de 400 µm. Capacité de préparation en jeu : {litres(snapshot.rules.usefulMl)}.</p>
          <p>Stock inclus : {snapshot.rules.starterCompostG} g de lombricompost et {snapshot.rules.starterMolassesMl} mL de mélasse. <a href={KQ_TCO_SOURCE}>Voir la fiche du kit</a></p>
          <button type="button" className={board.control} disabled={working || snapshot.cashCents < snapshot.rules.priceCents} onClick={() => openConfirmation({
            command: { action: "purchase", expectedCents: snapshot.rules.priceCents }, label: `Acheter le kit pour ${formatKqCash(snapshot.rules.priceCents)} de jeu ?`,
          })}>Acheter · {formatKqCash(snapshot.rules.priceCents)}</button>
        </> : !snapshot.position ? <>
          <h3>Kit acheté · emplacement à choisir</h3>
          {snapshot.floor ? <KqTcoFloorPicker floor={snapshot.floor} working={working} onChoose={choose} />
            : <p>Enregistre le plan de l’entrepôt, puis actualise l’atelier.</p>}
        </> : (() => {
          const brewVolume=withMagnesium?2000:volume;
          const quote = quoteKqTcoBrew(snapshot.rules, brewVolume), machine = snapshot.machine;
          const busyLot = snapshot.batches.find(b => b.status === "brewing" || b.status === "ready");
          const worn = (snapshot.serviceParts ?? []).filter(part => part.cyclesLeft === 0);
          return <>
            <section className={styles.cuve} data-tco-state={busyLot?.status ?? (worn.length ? "blocked" : machine.dirty ? "dirty" : "ready")}>
              <div className={styles.cuveHeading}>
                <h3 ref={primaryRef} tabIndex={-1}>Cuve TCO · 11 L</h3>
                <span className={styles.state}>{busyLot ? states[busyLot.status] : worn.length ? "À réparer" : machine.dirty ? "À nettoyer" : "Prête"}</span>
              </div>
              {!!worn.length && !busyLot && <div className={styles.repairList}>
                <p>Remplace {worn.length > 1 ? "les pièces usées" : "la pièce usée"} pour relancer la cuve.</p>
                {worn.map(part => <div key={part.code} className={styles.repairRow} data-tco-part={part.code}>
                  <div><strong>{part.name}</strong><p>{part.spares ? `${part.spares} en réserve` : "Aucune pièce de rechange"}</p></div>
                  {part.spares ? <button type="button" className={board.control} disabled={working} data-tco-primary-replace
                    onClick={() => openConfirmation({ command: { action: "replace-part", code: part.code }, label: `Remplacer : ${part.name} ?` })}>Remplacer</button>
                    : <button type="button" className={board.control} disabled={working || snapshot.cashCents < part.priceCents}
                    onClick={() => openConfirmation({ command: { action: "buy-part", code: part.code, expectedCents: part.priceCents }, label: `Acheter ${part.name} pour ${formatKqCash(part.priceCents)} de jeu ? La pièce reste en réserve.` })}>Acheter · {formatKqCash(part.priceCents)}</button>}
                </div>)}
                {worn.some(part => !part.spares && snapshot.cashCents < part.priceCents) && <p>Budget insuffisant pour toutes les pièces nécessaires.</p>}
              </div>}
              {confirm?.command.action !== "brew" && confirmation}
              {busyLot && <div className={styles.batch}>
                <strong>{litres(busyLot.volumeMl)}{busyLot.recipe ? " · Magnésium" : ""}</strong>
                <p>{busyLot.status === "brewing" ? `Encore environ ${Math.max(1, Math.ceil((Date.parse(busyLot.readyAt) - Date.parse(snapshot.serverNow))/60000))} min` : "Récupère le lot avant de l’appliquer."}</p>
                {busyLot.status === "ready" && <button type="button" className={board.control} disabled={working}
                  onClick={() => void read({ action: "collect", lotId: busyLot.id })}>Récupérer le lot</button>}
              </div>}
              <dl className={styles.stock}>
                <div><dt>Lombricompost</dt><dd>{machine.compostG.toLocaleString("fr-FR")} g</dd></div>
                <div><dt>Mélasse</dt><dd>{machine.molassesMl.toLocaleString("fr-FR")} mL</dd></div>
              </dl>
            </section>
            {!busyLot && machine.dirty && <button type="button" className={board.control} disabled={working || snapshot.cashCents < snapshot.rules.cleanCents}
              onClick={() => openConfirmation({ command: { action: "clean", expectedCents: snapshot.rules.cleanCents }, label: `Nettoyer la cuve pour ${formatKqCash(snapshot.rules.cleanCents)} de jeu ?` })}>Nettoyer · {formatKqCash(snapshot.rules.cleanCents)}</button>}
            {!busyLot && !machine.dirty && worn.length === 0 && <div className={styles.recipe}>
              <h4>Préparer un lot</h4>
              {snapshot.freeEpsomPortions!==undefined&&<label>Recette<select value={withMagnesium?"mg":"standard"} onChange={e=>setWithMagnesium(e.currentTarget.value==="mg")}>
                <option value="standard">Classique</option><option value="mg">Avec magnésium</option>
              </select></label>}
              {!withMagnesium&&<label>Volume à préparer<select value={volume} onChange={e => setVolume(Number(e.currentTarget.value))}>{snapshot.rules.volumesMl.map(v => <option key={v} value={v}>{litres(v)}</option>)}</select></label>}
              {withMagnesium&&<p>Lot de 2 L de jeu. Consomme 2 portions de sel d’Epsom du stock de soins ({snapshot.freeEpsomPortions??0} libres). Peut aggraver un excès de sels.</p>}
              <p>{quote.compostG} g de lombricompost · {quote.molassesMl} mL de mélasse · <strong>{formatKqCash(quote.cents)}</strong></p>
              <button type="button" className={board.control} disabled={working || worn.length > 0 || machine.compostG < quote.compostG || machine.molassesMl < quote.molassesMl || snapshot.cashCents < quote.cents || (withMagnesium&&(snapshot.freeEpsomPortions??0)<2)}
                onClick={() => openConfirmation({ command: { action: "brew", volumeMl: brewVolume, expectedCents: quote.cents, ...(withMagnesium?{recipe:KQ_TCO_MAGNESIUM_RECIPE}:{}) }, label: `Lancer ${litres(brewVolume)} pour ${formatKqCash(quote.cents)} de jeu et consommer les ingrédients affichés ?` })}>Lancer la préparation</button>
              {confirm?.command.action === "brew" && confirmation}
            </div>}
            {snapshot.serviceParts && snapshot.serviceParts.length > 0 && <details className={styles.secondaryPanel}>
              <summary>Voir toutes les pièces</summary>
              {snapshot.serviceParts.filter(part => part.cyclesLeft > 0 || busyLot).map(part => <div key={part.code} className={styles.card} data-tco-part={part.code}>
                <strong>{part.name}</strong>
                <p>{part.spec} · {part.cyclesLeft ? `${part.cyclesLeft} cycles restants` : "À remplacer après le cycle"} · {part.spares} en réserve</p>
                <button type="button" className={board.control} disabled={working || snapshot.cashCents < part.priceCents || part.spares >= 8}
                  onClick={() => openConfirmation({ command: { action: "buy-part", code: part.code, expectedCents: part.priceCents },
                    label: `Acheter ${part.name} pour ${formatKqCash(part.priceCents)} de jeu ? La pièce reste en réserve.` })}>Acheter · {formatKqCash(part.priceCents)}</button>
              </div>)}
            </details>}
            {snapshot.floor && !busyLot && <details className={styles.secondaryPanel} open={choosing} onToggle={event => setChoosing(event.currentTarget.open)}>
              <summary>Emplacement de la cuve</summary>
              <p>Rangée {snapshot.position.y + 1} · Colonne {snapshot.position.x + 1}</p>
              {choosing && <KqTcoFloorPicker floor={snapshot.floor} position={snapshot.position} working={working} onChoose={choose} />}
            </details>}
            <details className={styles.secondaryPanel}>
              <summary>Recharger les ingrédients</summary>
              <p>{snapshot.freeCompostPortions} portions de 100 g de lombricompost Terralba libres dans ton stock.</p>
              <button type="button" className={board.control} disabled={working || snapshot.freeCompostPortions < 1}
                onClick={() => openConfirmation({ command: { action: "load-compost", portions: Math.min(8, snapshot.freeCompostPortions) },
                  label: `Transférer ${Math.min(8, snapshot.freeCompostPortions) * 100} g du stock de soins au poste TCO ?` })}>Transférer du lombricompost</button>
              <button type="button" className={board.control} disabled={working || snapshot.cashCents < snapshot.rules.molassesPackCents}
                onClick={() => openConfirmation({ command: { action: "buy-molasses", expectedCents: snapshot.rules.molassesPackCents },
                  label: `Acheter ${snapshot.rules.molassesPackMl} mL de mélasse pour ${formatKqCash(snapshot.rules.molassesPackCents)} de jeu ?` })}>Acheter la mélasse · {formatKqCash(snapshot.rules.molassesPackCents)}</button>
            </details>
            {selected && <div className={styles.card}>
              <h4>Appliquer un lot</h4>
              <label>Lot récupéré<select value={selected.id} onChange={e => setLot(e.currentTarget.value)}>{options.map(b => <option key={b.id} value={b.id}>{litres(b.remainingMl)} · {b.recipe?"Magnésium · ":"Classique · "} {Math.max(1, Math.ceil((Date.parse(b.useBy) - Date.parse(snapshot.serverNow))/60000))} min utiles</option>)}</select></label>
              <p>Qualité estimée : {selected.estimated}/100 · indice du jeu, pas une mesure.</p>
              {target ? <>
                <label>Zone<select value={target.id} onChange={e => setZone(e.currentTarget.value)}>{zones.map(z => <option key={z.id} value={z.id}>{z.id} · humidité {z.water} %</option>)}</select></label>
                {mineral ? <p>1 L par application. Le magnésium ne corrige qu’un manque de magnésium et peut aggraver un excès de sels.</p>:<label>Quantité<select value={amount} onChange={e => setPortion(Number(e.currentTarget.value))}>{Array.from({ length: Math.floor(maxMl / 250) }, (_, index) => (index + 1) * 250).map(v => <option key={v} value={v}>{litres(v)}</option>)}</select></label>}
                <p>{target.water > target.target - snapshot.watchGap ? "Humidité suffisante pour l’instant." : `Actuellement ${target.water} %, consigne ${target.target} %. ${mineral?"Apport d’eau et de magnésium.":"Apport d’eau."} Temps de travail : 30 min de jeu.`}</p>
                <button type="button" className={board.control} disabled={working || amount < 250 || target.water > target.target - snapshot.watchGap}
                  onClick={() => openConfirmation({ command: { action: "apply", lotId: selected.id, zoneId: target.id, volumeMl: amount },
                    label: `Appliquer ${litres(amount)} à ${target.id} ? Il restera ${litres(selected.remainingMl - amount)} dans ce lot.` })}>Appliquer à la zone</button>
              </> : <p>Aucune culture active accessible. Ton lot continue de vieillir.</p>}
            </div>}
            {snapshot.history.length > 0 && <details><summary>Dernières applications</summary><ul>{snapshot.history.map(e => <li key={e.at}>{e.zoneId} · {litres(e.appliedMl)}{e.recipe?" · Magnésium":""} · humidité {e.waterBefore} → {Number(e.waterAfter).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</li>)}</ul></details>}
            {snapshot.batches.some(b => b.status === "expired") && <p>Certains lots ont expiré et ne peuvent plus être appliqués.</p>}
          </>;
        })()}
      </>}
      {(!snapshot?.position || !snapshot.machine) && confirmation}
      <button type="button" className={board.control} disabled={working} onClick={() => void read()}>Actualiser</button>
    </div>;
  if (embedded) return <section className={styles.workbench}>{content}</section>;
  return <details className={styles.workbench} open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className={board.control}>Cuve de thé de compost</summary>
    {visible && content}
  </details>;
}
