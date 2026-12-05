"use client";
import { useEffect, useId, useRef, useState } from "react";
import scenes from "@/lib/kq-social-beta/catalogue.json";
import styles from "./KqSocialBeta.module.css";

const endpoint = "/api/arena/placard/social-beta";
const axes = [...new Set(scenes.map(s => s.axis))];
const errors: Record<string, string> = {
  silent: "Personne n’a de commentaire utile sur ce message.",
  offline: "Les commentaires IA ne répondent pas pour le moment.",
  paused: "La limite de l’essai est atteinte. Réessaie plus tard.",
  duplicate: "Ce même message a déjà été essayé. Écris autre chose pour continuer.",
  invalid: "Ce message est vide ou trop long.",
};
type Line = { name: string; text: string; person?: string; model?: string; };
export function KqSocialBeta() {
  const id = useId();
  const [beta, setBeta] = useState<{ connected: boolean } | null>(null);
  const [axis, setAxis] = useState(axes[0]);
  const [sceneId, select] = useState(scenes[0].id);
  const scene = scenes.find(s => s.id === sceneId) ?? scenes[0];
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const inFlight = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async r => {
      if (!r.ok) return;
      const data: unknown = await r.json();
      if (data && typeof data === "object" && "enabled" in data && data.enabled === true &&
          "connected" in data && typeof data.connected === "boolean") setBeta({ connected: data.connected });
    }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  if (!beta) return null;
  const last = [...lines].reverse().find(line => line.person);
  function reset() { setText(""); setReply(""); setLines([]); setStatus(""); }
  async function send(follow: boolean) {
    if (!beta?.connected || inFlight.current || !text.trim() || (follow && (!reply.trim() || !last))) return;
    inFlight.current = true;
    setBusy(true); setStatus("");
    const post = text.trim();
    const answer = reply.trim();
    try {
      const r = await fetch(endpoint, { method: "POST", cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(follow ? { post, reply: answer, person: last?.person, previous: last?.text } : { post }),
        signal: AbortSignal.timeout(24000) });
      const data = await r.json();
      if (!r.ok) { setStatus(errors[data.kind] ?? errors.offline); return; }
      const userLine = { name: "Toi", text: follow ? answer : post };
      const next = data.kind === "reply" && typeof data.text === "string" && typeof data.person === "string"
        ? [userLine, { name: data.name, text: data.text, person: data.person, model: data.model }] : [userLine];
      setLines(previous => follow ? [...previous, ...next] : next);
      if (follow) setReply("");
      if (data.kind !== "reply") setStatus(errors[data.kind] ?? errors.offline);
    } catch { setStatus(errors.offline); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <section className={styles.card} aria-label="Personnages du fil en bêta">
    <button className={styles.main} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>
      {open ? "Fermer le fil bêta" : "Essayer les personnages · Bêta"}
    </button>
    <div id={id} hidden={!open}>
      <p>Essai privé. Rien n’est publié sur les réseaux ni ajouté à ta partie. Les textes envoyés pour l’essai sont traités par OpenAI : n’y mets pas de données personnelles.</p>
      {!beta.connected ? <p role="status">Les scènes sont disponibles. Les réponses IA attendent la connexion du serveur à OpenAI.</p> : null}
      <div className={styles.row} role="group" aria-label="Choisir un axe">{axes.map(name => <button key={name} type="button" disabled={busy} aria-pressed={name === axis} onClick={() => {setAxis(name);select(scenes.find(s => s.axis === name)!.id);reset();}}>{name}</button>)}</div>
      <label className={styles.field}>Sujet
        <select value={sceneId} disabled={busy} onChange={e => {select(e.target.value);reset();}}>
          {scenes.filter(s => s.axis === axis).map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <h4>{scene.title}</h4>
      <p>{scene.scene}</p>
      <div className={styles.row} aria-label="Utiliser une proposition">{scene.options.map((option, i) => <button key={option} disabled={busy} type="button" onClick={() => {reset();setText(option);}}>Texte {i+1}</button>)}</div>
      <label className={styles.field}>Ton post
        <textarea maxLength={560} value={text} placeholder="Utilise une proposition ou écris comme tu le sens." disabled={busy || lines.length > 0} onChange={e => setText(e.target.value)} />
      </label>
      {lines.length === 0 ? <button className={styles.main} type="button" disabled={busy || !beta.connected || !text.trim()} onClick={() => void send(false)}>Tester la réaction</button> : <button type="button" disabled={busy} onClick={reset}>Nouvel essai</button>}
      {lines.length ? <ol className={styles.thread} aria-label="Discussion">{lines.map((l,i) => <li key={i}><strong>{l.name}</strong>{l.person ? <small> Personnage fictif · IA{l.model ? " · "+l.model : ""}</small> : null}<p>{l.text}</p></li>)}</ol> : null}
      {last && lines.length < 8 ? <><label className={styles.field}>Répondre à {last.name}<textarea value={reply} maxLength={350} disabled={busy} onChange={e => setReply(e.target.value)} /></label>
        <button className={styles.main} disabled={busy || !reply.trim()} type="button" onClick={() => void send(true)}>Tester la réponse</button></> : null}
      <p role="status">{busy ? "Le personnage réagit…" : status}</p>
    </div>
  </section>;
}
