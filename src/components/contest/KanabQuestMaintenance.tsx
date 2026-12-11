import Image from "next/image";
import Link from "next/link";
import { Hammer, BookOpen } from "lucide-react";
import { KQ_MAINTENANCE_MESSAGE, KQ_MAINTENANCE_TITLE } from "@/lib/kq-maintenance";
import retro from "./ArenaRetro.module.css";
import styles from "./KanabQuestMaintenance.module.css";

export function KanabQuestMaintenance() {
  return <main className={`${retro.gameSurface} ${styles.main}`} data-kq-maintenance>
    <section className={styles.sheet} aria-labelledby="kq-maintenance-title">
      <span className={styles.tag}><Hammer size={17} aria-hidden="true"/> Travaux en cours</span>
      <h1 id="kq-maintenance-title">{KQ_MAINTENANCE_TITLE}</h1>
      <p className={styles.lead}>{KQ_MAINTENANCE_MESSAGE}</p>
      <figure className={styles.scene}>
        <Image src="/contest/map/arena-desk-sylvain-v6.webp" alt="Sylvain travaille sur le jeu à son bureau" width={1536} height={1024} sizes="(max-width: 700px) 90vw, 650px" preload />
        <svg viewBox="0 0 600 400" aria-hidden="true" focusable="false">
          <path d="M393 176 Q448 176 506 189 L504 263 Q446 265 388 244 Z" fill="#144039" stroke="#1b2926" strokeWidth="2"/>
          <path d="m401 186 33 2m4 0 15 1m-56 7 11 1m4 0 39 3m-51 8 20 1m6 1 27 3m6 0 13 1m-72 7 15 2m4 1 15 2m-38 4 25 4m4 1 31 4m5 1 16 1m-77 0 14 3"
                fill="none" strokeLinecap="round" strokeWidth="2.4" stroke="#91cfac"/>
          <path d="m452 191 12 1m-54 15 9 2m36 8 18 2m-36 13 17 2m-38 8 11 2" fill="none" strokeLinecap="round" strokeWidth="2.4" stroke="#efc451"/>
        </svg>
      </figure>
      <p className={styles.note}>Sylvain est au clavier pour préparer la prochaine version. Ta sauvegarde et tes cartes sont conservées.</p>
      <Link href="/arene/carnet" className={retro.sectionSign}><BookOpen size={17} aria-hidden="true"/> Ouvrir le Carnet</Link>
    </section>
  </main>;
}
