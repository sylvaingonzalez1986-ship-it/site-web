"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import { identity, KQ_LANGUAGE_KEY, makeTranslator, preferredLanguage, type KqLanguage, type Messages } from "@/lib/kq-i18n/language";
import { files } from "@/lib/kq-i18n/files";
import core from "@/lib/kq-i18n/en/core.json";
import { localizeSurface } from "@/lib/kq-i18n/surface";
import styles from "./KqLanguage.module.css";

type Section = keyof typeof files;
let memory: KqLanguage | undefined;
const listeners = new Set<() => void>();
const pending = new Map<Section, Promise<void>>();
const loaded = new Map<Section, Messages>();
const requested = new Set<Section>();
const failed = new Set<Section>();
let revision = 0;
let cached: ReturnType<typeof makeTranslator> | undefined;
function english() {
  cached ??= makeTranslator(...Array.from(loaded.values()), core);
  return cached;
}
const notify = () => { revision++; listeners.forEach(fn => fn()); };
function storageChanged(event: StorageEvent) {
  if (event.key === KQ_LANGUAGE_KEY || event.key === null) {
    memory = undefined;
    notify();
  }
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1) window.addEventListener("storage", storageChanged);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) window.removeEventListener("storage", storageChanged);
  };
}
function language() {
  let saved: string | null = memory ?? null;
  try { saved ??= window.localStorage.getItem(KQ_LANGUAGE_KEY); } catch { /* Private browsing. */ }
  return preferredLanguage(saved, navigator.languages?.length ? navigator.languages : [navigator.language]);
}
function request(section: Section) {
  requested.add(section);
  if (loaded.has(section) || pending.has(section)) return;
  failed.delete(section);
  const job = fetch("/placard/i18n/" + files[section] + ".json", { credentials: "omit" })
    .then(async response => {
      if (!response.ok) throw new Error("Missing game language pack");
      const data: Messages = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid game language pack");
      loaded.set(section, data);
      cached = undefined;
    })
    .catch(() => { failed.add(section); })
    .finally(() => { pending.delete(section); notify(); });
  pending.set(section, job);
}
function choose(next: KqLanguage) {
  const needsUpdate = next !== language() || (next === "en" && failed.size > 0);
  memory = next;
  try { window.localStorage.setItem(KQ_LANGUAGE_KEY, next); } catch { /* Keep it for this visit. */ }
  if (!needsUpdate) return;
  if (next === "en") {
    request("game");
    for (const section of requested) request(section);
  }
  notify();
}

const getSnapshot = () => language() + ":" + revision;
const getServerSnapshot = () => "fr:0";
const Language = createContext({ lang: "fr" as KqLanguage, t: identity, incomplete: false });

export function useKqLanguage(section?: Section) {
  const value = useContext(Language);
  useEffect(() => {
    if (section && value.lang === "en") request(section);
  }, [value.lang, section]);
  return value;
}

export function KqLanguageScope({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const value = useMemo(() => {
    const lang: KqLanguage = snapshot.startsWith("en:") ? "en" : "fr";
    const t = lang === "en" ? english() : identity;
    return { lang, t, incomplete: lang === "en" && failed.size > 0 };
  }, [snapshot]);
  useEffect(() => {
    if (value.lang !== "en") return;
    request("game");
    function retry() { for (const part of failed) request(part); }
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [value.lang]);
  useLayoutEffect(() => {
    if (root.current && value.lang === "en") return localizeSurface(root.current, value.t);
  }, [value]);
  return <Language.Provider value={value}>
    <div ref={root} lang={value.lang} className={styles.scope} data-kq-language={value.lang}>
      {children}
    </div>
  </Language.Provider>;
}

export function KqLanguageSwitch() {
  const { lang, incomplete } = useKqLanguage();
  return <span className={styles.switcher} translate="no" data-kq-language-switch="" role="group"
    aria-label={lang === "fr" ? "Langue du jeu" : "Game language"}>
    {(["fr", "en"] as const).map(code => <button key={code} type="button" lang={code}
      aria-label={code === "fr" ? "Français" : "English"} title={code === "fr" ? "Français" : "English"}
      aria-pressed={lang === code} onClick={() => choose(code)}>
      {code.toUpperCase()}
    </button>)}
    {incomplete && <small role="status">Some text is in French. Tap EN to retry.</small>}
  </span>;
}
