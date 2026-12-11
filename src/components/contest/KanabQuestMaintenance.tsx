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
        <Image src="/placard/maintenance/personnage-au-clavier-v1.webp" alt="Le personnage de Kanab Quest code sur son ordinateur" width={1200} height={800} sizes="(max-width: 700px) 90vw, 650px" preload />
      </figure>
      <p className={styles.note}>On peaufine la prochaine version. Ta sauvegarde et tes cartes sont conservées.</p>
      <Link href="/arene/carnet" className={retro.sectionSign}><BookOpen size={17} aria-hidden="true"/> Ouvrir le Carnet</Link>
    </section>
  </main>;
}
