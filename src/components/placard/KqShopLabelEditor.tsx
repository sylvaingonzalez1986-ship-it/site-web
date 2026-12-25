"use client";

import { BookOpen, Image as Landscape, Palette, PenLine, Redo2, Undo2, X, ZoomIn } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useKqLanguage } from "./KqLanguage";
import { normalizeKqShopLabel, type KqShopLabel } from "@/lib/kq-shop-label";
import { KQ_LABEL_PALETTES, KqShopLabelArtwork, KqShopPackage, kqLabelScenePath, type KqLabelLine, type KqShopPackageProps } from "./KqShopLabelArtwork";
import styles from "./KqShopLabel.module.css";

export { KqShopPackage } from "./KqShopLabelArtwork";

const copy = {
  fr: {
    title: "Éditeur d’étiquette", tabs: ["Décor", "Style", "Texte", "Album"],
    scenes: ["Le phare", "Le bocage", "Le large", "Brocéliande", "Pleine lune", "Les agrumes"],
    tones: ["Émeraude", "Corail", "Violette", "Océan", "Bruyère", "Miel"],
    cuts: ["Médaillon", "Billet", "Cartouche"], fonts: ["Ronde", "Gravure", "Moderne"],
    lines: ["Marque", "Variété sur l’étiquette", "Poids sur l’étiquette"],
    lot: "Lot réel", flat: "À plat", package: "Emballage", loupe: "Loupe", close: "Fermer sans imprimer", done: "Terminé", restoreBrand: "Rétablir la marque",
    undo: "Annuler la modification", redo: "Rétablir", hide: "Sans marque", auto: "Automatique",
    empty: "Aucune étiquette enregistrée.", apply: "Imprimer l’étiquette", applying: "Enregistrement…",
    failure: "L’étiquette n’a pas été enregistrée. Réessaie.", palette: "Palette", shape: "Découpe",
    font: "Police", inspire: "Inspire-moi", removeSeals: "Retirer les anciens sceaux", resume: "Reprendre le brouillon", hideLine: "Masquer la ligne",
  },
  en: {
    title: "Label editor", tabs: ["Artwork", "Style", "Text", "Album"],
    scenes: ["The lighthouse", "The hedgerows", "Open sea", "Brocéliande", "Full moon", "Citrus grove"],
    tones: ["Emerald", "Coral", "Violet", "Ocean", "Heather", "Honey"],
    cuts: ["Medallion", "Ticket", "Cartouche"], fonts: ["Rounded", "Engraved", "Modern"],
    lines: ["Brand", "Variety on the label", "Weight on the label"],
    lot: "Actual lot", flat: "Flat", package: "Package", loupe: "Zoom", close: "Close without printing", done: "Done", restoreBrand: "Restore brand",
    undo: "Undo edit", redo: "Redo", hide: "Hide brand", auto: "Automatic",
    empty: "No saved labels.", apply: "Print label", applying: "Saving…",
    failure: "The label could not be saved. Try again.", palette: "Palette", shape: "Shape",
    font: "Font", inspire: "Surprise me", removeSeals: "Remove legacy seals", resume: "Resume draft", hideLine: "Hide line",
  },
};
const tabIcons = [Landscape, Palette, PenLine, BookOpen];
type Tab = 0 | 1 | 2 | 3;
type Preview = "flat" | "package" | "loupe";
export type KqShopLabelEditorProps = Omit<KqShopPackageProps, "label"> & {
  initial: KqShopLabel;
  album: readonly KqShopLabel[];
  onApply: (value: KqShopLabel) => void | Promise<void>;
  onClose: () => void;
  onDraftChange?: (value: KqShopLabel) => void;
  savedDraft?: KqShopLabel | null;
};

export function KqShopLabelEditor({ initial, album, material, grams, variety, onApply, onClose, onDraftChange, savedDraft }: KqShopLabelEditorProps) {
  const { lang } = useKqLanguage();
  const t = lang === "en" ? copy.en : copy.fr;
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const fields = useRef<Array<HTMLInputElement | null>>([]);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const past = useRef<KqShopLabel[]>([]);
  const future = useRef<KqShopLabel[]>([]);
  const typingGroup = useRef<KqLabelLine | null>(null);
  const applying = useRef(false);
  const [book, setBook] = useState(initial);
  const [tab, setTab] = useState<Tab>(2);
  const [preview, setPreview] = useState<Preview>("flat");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const [resume, setResume] = useState(() => !!savedDraft && JSON.stringify(savedDraft) !== JSON.stringify(initial));

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previouslyFocused = document.activeElement;
    const vv = window.visualViewport;
    node.showModal();
    let frame = 0;
    let heightBeforeFocus = Math.round(vv?.height ?? window.innerHeight);
    let fallbackTimer: number | undefined;
    function layout(reveal = false) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!node) return;
        const height = Math.round(vv?.height ?? window.innerHeight);
        const width = Math.round(vv?.width ?? window.innerWidth);
        const active = document.activeElement;
        const focused = active instanceof HTMLInputElement && fields.current.includes(active);
        if (!focused) heightBeforeFocus = height;
        const pan = Math.round(vv?.offsetTop ?? 0);
        const useFallback = focused && heightBeforeFocus - height < 90 && window.matchMedia("(pointer: coarse)").matches;
        node.dataset.ink = focused ? "active" : "";
        const effectiveHeight = useFallback ? Math.min(height, Math.max(184, Math.round(height * .53))) : height;
        node.style.setProperty("--label-viewport-height", `${effectiveHeight}px`);
        node.style.setProperty("--label-viewport-width", `${width}px`);
        node.style.setProperty("--label-viewport-top", `${pan}px`);
        node.style.setProperty("--label-viewport-left", `${Math.round(vv?.offsetLeft ?? 0)}px`);
        // When zoom or the on-screen keyboard leaves no room between header
        // and footer, use one continuous scroll instead of clipping the editor.
        const header = node.querySelector("header"), footer = node.querySelector("footer");
        const stacked = effectiveHeight < (header?.getBoundingClientRect().height ?? 0) + (footer?.getBoundingClientRect().height ?? 0) + 145;
        node.dataset.inkFlow = stacked ? "true" : "false";
        if (reveal && focused) {
          const scroller = stacked ? node : node.querySelector<HTMLElement>("[data-ink-scroll]");
          const row = active.closest<HTMLElement>("[data-ink-row]");
          if (scroller && row) {
            const pane = scroller.getBoundingClientRect();
            const rowBounds = row.getBoundingClientRect();
            const rect = rowBounds.height < pane.height - 16 ? rowBounds : active.getBoundingClientRect();
            if (rect.bottom > pane.bottom - 8) scroller.scrollTop += rect.bottom - pane.bottom + 8;
            else if (rect.top < pane.top + 8) scroller.scrollTop -= pane.top + 8 - rect.top;
          }
        }
      });
    }
    const resize = () => layout(true);
    const pan = () => layout();
    const focus = () => {
      layout(true);
      window.clearTimeout(fallbackTimer);
      fallbackTimer = window.setTimeout(resize, 280);
    };
    layout();
    vv?.addEventListener("resize", resize);
    vv?.addEventListener("scroll", pan);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    node.addEventListener("focusin", focus);
    node.addEventListener("focusout", focus);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(fallbackTimer);
      vv?.removeEventListener("resize", resize);
      vv?.removeEventListener("scroll", pan);
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      node.removeEventListener("focusin", focus);
      node.removeEventListener("focusout", focus);
      node.close();
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  function showBook(next: KqShopLabel) {
    setBook(next);
    setProblem(false);
    onDraftChange?.(next);
  }

  function change(patch: Partial<KqShopLabel>, line?: KqLabelLine) {
    // Do not trim or normalize a controlled field during typing: iOS keeps
    // both caret and composition in this input. Normalize at commit instead.
    const next = line === undefined ? normalizeKqShopLabel({ ...book, ...patch }) : { ...book, ...patch };
    if (!next || JSON.stringify(next) === JSON.stringify(book)) return;
    if (line === undefined || typingGroup.current !== line) {
      past.current.push(book);
      if (past.current.length > 48) past.current.shift();
    }
    typingGroup.current = line ?? null;
    future.current = [];
    setResume(false);
    showBook(next);
  }

  function undo(redo = false) {
    const current = redo ? future.current : past.current;
    const next = current.pop();
    if (!next) return;
    (redo ? past.current : future.current).push(book);
    typingGroup.current = null;
    showBook(next);
  }

  function pickTab(value: Tab) {
    setTab(value);
    typingGroup.current = null;
  }

  function onTabKey(event: KeyboardEvent, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % 4 : event.key === "ArrowLeft" ? (index + 3) % 4 :
      event.key === "Home" ? 0 : event.key === "End" ? 3 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    pickTab(next as Tab);
    tabs.current[next]?.focus();
  }

  function pickInk(line: KqLabelLine) {
    if (tab !== 2) flushSync(() => pickTab(2));
    fields.current[line]?.focus({ preventScroll: true });
  }

  function enter(event: KeyboardEvent<HTMLInputElement>, line: KqLabelLine) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (line < 2) fields.current[line + 1]?.focus({ preventScroll: true });
    else event.currentTarget.blur();
  }

  async function apply() {
    if (applying.current) return;
    applying.current = true;
    setBusy(true);
    setProblem(false);
    try {
      const value = normalizeKqShopLabel(book);
      if (value) await onApply(value);
    } catch {
      setProblem(true);
    } finally {
      applying.current = false;
      setBusy(false);
    }
  }

  const p = { material, grams, variety, label: book };
  const displayValues = [book.noBrand ? "" : book.name, book.variety ?? variety, book.weight ?? `${grams} g`];
  const numbers = [book.font, book.lineFonts[0], book.lineFonts[1]];
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={`${id}-title`}
    onCancel={event => {
      event.preventDefault();
      const active = document.activeElement;
      if (active instanceof HTMLInputElement && fields.current.includes(active)) active.blur();
      else if (!applying.current) onClose();
    }}>
    <div className={styles.frame}>
      <header className={styles.header}>
        <div><h2 id={`${id}-title`}>{t.title}</h2><p>{t.lot} · {variety} · {grams} g</p></div>
        <button type="button" className={`${styles.control} ${styles.done}`} onPointerDown={event => event.preventDefault()} onClick={() => {
          if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        }}>{t.done}</button>
        <button type="button" className={styles.control} aria-label={t.close} onClick={onClose} disabled={busy}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className={styles.body} data-ink-scroll>
        <section className={styles.preview} data-preview-mode={preview}>
          <div className={styles.previewArt}>
            {preview === "package" ? <KqShopPackage {...p} onInkLine={pickInk} /> : <KqShopLabelArtwork {...p} flat onInkLine={pickInk} />}
          </div>
          <div className={styles.toolbar}>
            {(["flat", "package", "loupe"] as const).map(mode => <button key={mode} type="button" className={styles.control}
              aria-pressed={mode === preview} onClick={() => setPreview(mode)}>{mode === "loupe" && <ZoomIn size={16} aria-hidden="true" />}{t[mode]}</button>)}
          </div>
        </section>
        <section className={styles.tools}>
          <div role="tablist" data-kq-palette="choices" aria-label={t.title} className={styles.tabs}>
            {([0, 1, 2, 3] as const).map(i => {
              const name = t.tabs[i];
              const Icon = tabIcons[i];
              return <button type="button" key={name} ref={node => { tabs.current[i] = node; }}
                role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`} aria-selected={tab === i}
                tabIndex={tab === i ? 0 : -1} className={styles.control} onClick={() => pickTab(i)} onKeyDown={event => onTabKey(event, i)}><Icon size={17} aria-hidden="true" />{name}</button>;
            })}
          </div>
          {t.tabs.map((name, i) => <div key={name} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={tab !== i} className={styles.panel}>
            {i === 0 && <div className={styles.sceneList}>
              {t.scenes.map((scene, index) => <button type="button" key={scene} className={styles.scene}
                aria-pressed={book.scene === index} onClick={() => change({ scene: index })}>
                <span className={styles.scenery} style={{ backgroundImage: `url('${kqLabelScenePath(index)}')` }} aria-hidden="true" /><span>{scene}</span>
              </button>)}
            </div>}
            {i === 1 && <>
              <fieldset><legend>{t.palette}</legend><div className={styles.toolbar}>
                {t.tones.map((tone, index) => <button type="button" key={tone} aria-label={tone} title={tone} aria-pressed={book.tone === index}
                  className={styles.swatch} style={{ backgroundColor: KQ_LABEL_PALETTES[index][0], color: KQ_LABEL_PALETTES[index][1] }}
                  onClick={() => change({ tone: index })}>Aa</button>)}
              </div></fieldset>
              <fieldset><legend>{t.shape}</legend><div className={styles.toolbar}>
                {t.cuts.map((cut, index) => <button type="button" key={cut} aria-pressed={book.cut === index} className={styles.control} onClick={() => change({ cut: index })}>{cut}</button>)}
              </div></fieldset>
              <div className={styles.toolbar}><button type="button" className={styles.control}
                onClick={() => change({ scene: (book.scene + 1) % 6, tone: (book.tone + 5) % 6, cut: (book.cut + 1) % 3, font: (book.font + 1) % 3, seals: [] })}>{t.inspire}</button>
              {book.seals.length > 0 && <button type="button" className={styles.control} onClick={() => change({ seals: [] })}>{t.removeSeals}</button>}</div>
            </>}
            {i === 2 && <div className={styles.fields}>
              {t.lines.map((line, index) => <div key={line} className={styles.field} data-ink-row>
                <label htmlFor={`${id}-ink-${index}`}>{line}</label>
                <div className={styles.inputRow}>
                  <input id={`${id}-ink-${index}`} ref={node => { fields.current[index] = node; }}
                    enterKeyHint={index === 2 ? "done" : "next"} maxLength={index === 2 ? 18 : 24} value={displayValues[index]}
                    autoComplete="off" autoCorrect="off" spellCheck={false}
                    onKeyDown={event => enter(event, index as KqLabelLine)} onFocus={() => { typingGroup.current = null; }}
                    onChange={event => change(index === 0 ? { name: event.target.value, noBrand: false } :
                      index === 1 ? { variety: event.target.value } : { weight: event.target.value }, index as KqLabelLine)} />
                  <select aria-label={`${t.font} · ${line}`} value={numbers[index]} onChange={event => {
                    const value = Number(event.target.value);
                    change(index === 0 ? { font: value } : { lineFonts: index === 1 ? [value, book.lineFonts[1]] : [book.lineFonts[0], value] });
                  }}>{t.fonts.map((font, value) => <option value={value} key={font}>{font}</option>)}</select>
                </div>
                {index === 0 ? <div className={styles.toolbar}>
                  <label className={styles.check}><input type="checkbox" checked={book.noBrand} onChange={event => change({ noBrand: event.target.checked })} />{t.hide}</label>
                  <button type="button" className={styles.inline} onClick={() => change({ name: initial.name, noBrand: initial.noBrand })}>{t.restoreBrand}</button>
                </div> :
                  <div className={styles.toolbar}>
                    <button type="button" className={styles.inline} onClick={() => change(index === 1 ? { variety: null } : { weight: null })}>{t.auto}</button>
                    <button type="button" className={styles.inline} onClick={() => change(index === 1 ? { variety: "" } : { weight: "" })}>{t.hideLine}</button>
                  </div>}
              </div>)}
            </div>}
            {i === 3 && (album.length ? <div className={styles.album}>{album.map((entry, index) => <button type="button" key={index} className={styles.scene} onClick={() => change(entry)}>
              <KqShopLabelArtwork {...p} label={entry} flat /><span>{entry.noBrand ? t.scenes[entry.scene] : entry.name || t.scenes[entry.scene]}</span>
            </button>)}</div> : <p>{t.empty}</p>)}
          </div>)}
          {resume && savedDraft && <button type="button" className={styles.control} onClick={() => change(savedDraft)}>{t.resume}</button>}
        </section>
      </div>
      {problem && <p className={styles.problem} role="alert">{t.failure}</p>}
      <footer className={styles.footer}>
        <button type="button" className={styles.control} aria-label={t.undo} title={t.undo} disabled={!past.current.length || busy} onClick={() => undo()}><Undo2 size={20} aria-hidden="true" /></button>
        <button type="button" className={styles.control} aria-label={t.redo} title={t.redo} disabled={!future.current.length || busy} onClick={() => undo(true)}><Redo2 size={20} aria-hidden="true" /></button>
        <button type="button" className={styles.control} data-primary disabled={busy} onClick={apply}>{busy ? t.applying : t.apply}</button>
      </footer>
    </div>
  </dialog>;
}
