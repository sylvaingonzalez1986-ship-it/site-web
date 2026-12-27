"use client";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {type KqWorldLifeEntry,type KqWorldLifeSnapshot,confirmedKqWorldLifeChanges,nextKqWorldLifeBaseline,retainKqWorldLifeChanges} from "@/lib/kq-world-life";
import {KqPrintedArt,type KqPrintedArtKind} from "./KqPrintedArt";
import {useKqSceneMotion} from "./useKqSceneMotion";
import styles from "./KqWorldLifePanel.module.css";

const art:Record<KqWorldLifeEntry["kind"],KqPrintedArtKind> = {
  drying:"warehouse",storage:"harvest",mission:"missions",shop:"commerce",clients:"commerce"
};

/**
 * Passive read surface only. No polling, real notifications, localStorage, or
 * new reward API. Parent passes an accepted snapshot, or null while invalid/
 * refreshing. Remount/hidden→visible establish a baseline without celebrating
 * old receipts. Stable scope includes the active save identity.
 */
export function KqWorldLifePanel({snapshot,omitKeys=[]}:{snapshot:KqWorldLifeSnapshot|null;omitKeys?:readonly string[]}){
  const previous=useRef<KqWorldLifeSnapshot|null>(null);
  const seen=useRef<{scope:string;keys:Set<string>}>({scope:"",keys:new Set()});
  const [recent,setRecent]=useState<{scope:string;entries:KqWorldLifeEntry[]}|null>(null);
  const {ref,status}=useKqSceneMotion<HTMLDetailsElement>();
  useEffect(()=>{
    function reset(){previous.current=null;setRecent(null);}
    // Reset on every visibility transition, not just tab close.
    document.addEventListener("visibilitychange",reset);
    window.addEventListener("pageshow",reset);
    return()=>{document.removeEventListener("visibilitychange",reset);window.removeEventListener("pageshow",reset);};
  },[]);
  useEffect(()=>{
    // Defer the visual receipt until the accepted reading's commit is complete.
    // A newer reading or unmount cancels the queued presentation.
    let cancelled = false;
    queueMicrotask(() => {
      if(cancelled)return;
      if(!snapshot?.valid||document.hidden){previous.current=null;setRecent(null);return;}
      if(seen.current.scope!==snapshot.scope){seen.current={scope:snapshot.scope,keys:new Set()};previous.current=null;setRecent(null);}
      if(previous.current&&snapshot.sequence<=previous.current.sequence)return;
      const fresh=confirmedKqWorldLifeChanges(previous.current,snapshot).filter(entry=>!seen.current.keys.has(entry.key));
      const baseline=nextKqWorldLifeBaseline(previous.current,snapshot);
      previous.current=baseline;
      for(const entry of fresh) seen.current.keys.add(entry.key);
      // A failed/missing reading permanently discards notices from that source.
      // Filtering only during render would resurrect them on recovery.
      setRecent(old=>{
        const retained=old?.scope===snapshot.scope?retainKqWorldLifeChanges(old.entries,baseline):[];
        const entries=fresh.length?fresh:retained;
        if(!entries.length)return null;
        if(old?.scope===snapshot.scope&&entries.length===old.entries.length&&entries.every((entry,index)=>entry===old.entries[index]))return old;
        return {scope:snapshot.scope,entries};
      });
    });
    return () => { cancelled=true; };
  },[snapshot]);
  if(!snapshot?.valid)return null;
  const omitted=new Set(omitKeys);
  const available=snapshot.available.filter(entry=>!omitted.has(entry.key));
  const readyKeys=new Set(available.map(entry=>entry.key));
  const updates=retainKqWorldLifeChanges(recent?.scope===snapshot.scope?recent.entries:[],snapshot).filter(entry=>!omitted.has(entry.key));
  // Existing readiness and fresh updates are one row, never two. The actual
  // collection or operation remains in the normal module, not this panel.
  const freshKeys=new Set(updates.map(entry=>entry.key));
  const mix=[...updates.filter(entry=>!readyKeys.has(entry.key)),...available];
  const render=(entry:KqWorldLifeEntry)=><li className={styles.row} key={entry.key} data-kind={entry.kind} data-fresh={freshKeys.has(entry.key)||undefined}>
    <Link href={entry.href} prefetch={false} className={styles.link}>
      <KqPrintedArt kind={art[entry.kind]} variant="destination" className={styles.art}/>
      <span className={styles.copy}><strong>{entry.title}</strong><small>{entry.detail}</small></span>
      <span aria-hidden="true" className={styles.arrow}>›</span>
    </Link>
  </li>;
  return <details ref={ref} className={styles.panel} aria-label="Dans ton exploitation" data-kq-world-life data-motion-state={status} hidden={!mix.length}>
    <summary className={styles.toggle}>Dans ton exploitation · {mix.length}</summary>
    <p className={styles.announcement} role="status">{updates.length ? updates.map(entry=>`${entry.title} : ${entry.detail}`).join(". ") : ""}</p>
    <ul className={styles.list}>{mix.slice(0,3).map(render)}</ul>
    {mix.length>3&&<details className={styles.more}><summary>Voir les autres événements ({mix.length-3})</summary><ul className={styles.list}>{mix.slice(3).map(render)}</ul></details>}
  </details>;
}
