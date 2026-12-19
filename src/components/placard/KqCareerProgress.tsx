"use client";

import { KqGameLoading } from "./KqGameLoading";
import { useContext } from "react";
import { QuarterAppearanceEditorContext, QuarterCharacterContext } from "../contest/QuarterCharacterContext";
import { ChevronDown, Sprout, UserRound } from "lucide-react";
import { CHANVRIER_STRENGTHS, type ChanvrierProfile } from "@/lib/arena-chanvrier";
import {
  CHANVRIER_CAREER_LEVEL_XP, CHANVRIER_CULTURE_XP, CHANVRIER_FAILED_STAGE_XP,
  CHANVRIER_PRACTICE_LABELS, CHANVRIER_PROCESSING_FAMILIES,
  getChanvrierEquipmentAccess, getChanvrierEquipmentPracticeRequirement,
  getChanvrierEquipmentRequiredLevel, getChanvrierEquipmentUpgradeRequiredLevel,
  getChanvrierExpansionRequiredLevel, type ChanvrierCareerSnapshot,
} from "@/lib/chanvrier-career";
import { KQ_EQUIPMENT_CATALOG } from "@/lib/kanab-quest-equipment";
import { ChanvrierAvatar } from "../contest/ChanvrierAvatar";
import { kqGradeName } from "@/lib/kq-career-honours";
import { KqCareerCrest } from "./KqCareerHonours";
import styles from "./KqCareerProgress.module.css";
import { useKqTutorialApi } from "./KqTutorialApiContext";
import { KqBarChart, KqProgressMeter } from "./KqVisuals";
import { KqHelpGrid, KqHelpNote, KqHelpSteps } from "./KqHelpDashboard";

const equipment = KQ_EQUIPMENT_CATALOG.filter(item => item.purchasable);
const milestones = CHANVRIER_CAREER_LEVEL_XP.map((xp, index) => {
  const level = index + 1;
  const unlocks = equipment.filter(item => getChanvrierEquipmentRequiredLevel(item.code) === level).map(item => item.name);
  for (const tents of [2, 3, 4, 5]) if (getChanvrierExpansionRequiredLevel(tents) === level) {
    unlocks.push(tents === 5 ? "Second entrepôt · de 5 à 8 tentes" : `${tents}e tente`);
  }
  if (getChanvrierEquipmentUpgradeRequiredLevel("LED-300", 4) === level) unlocks.push("Améliorations du matériel aux niveaux 4 à 6");
  if (getChanvrierEquipmentUpgradeRequiredLevel("LED-300", 7) === level) unlocks.push("Améliorations du matériel aux niveaux 7 à 10");
  if (level === 9) unlocks.push("Enseigne personnalisable dans le Quartier sur cet appareil");
  return { level, xp, unlocks };
});
const format = (value: number) => value.toLocaleString("fr-FR");

export function KqCareerProgress({ career, profile: savedProfile, compact = false }: {
  career?: ChanvrierCareerSnapshot | null;
  profile?: ChanvrierProfile | null;
  compact?: boolean;
}) {
  const { isTutorial } = useKqTutorialApi();
  const character = useContext(QuarterCharacterContext);
  const editor = useContext(QuarterAppearanceEditorContext);
  const profile = isTutorial ? savedProfile : character ?? savedProfile;
  const strength = CHANVRIER_STRENGTHS.find(item => item.code === profile?.strength);
  const nextMilestone = career ? milestones.find(item => item.level > career.level && item.unlocks.length) : undefined;
  const pendingPractice = career ? equipment.map(item => ({ item, access: getChanvrierEquipmentAccess(career, item.code) }))
    .filter(({ access }) => access.requiredLevel !== null && access.requiredLevel <= career.level && access.practiceLotsRemaining > 0) : [];
  const levelXp = career ? CHANVRIER_CAREER_LEVEL_XP[career.level - 1] : 0;
  const earnedInLevel = career ? career.xp - levelXp : 0;
  const neededInLevel = career?.nextLevelXp === null ? 0 : (career?.nextLevelXp ?? 0) - levelXp;

  return <section className={styles.career} data-compact={compact || undefined} aria-label="Progression du Chanvrier" data-career-progress>
    <div className={styles.overview}>
      <div className={styles.identity}>
        <div className={styles.portrait} data-career-portrait>
          {profile ? <ChanvrierAvatar profile={profile} view="portrait" className={styles.avatar} /> : <UserRound aria-label={isTutorial ? "Personnage de démonstration" : "Portrait indisponible"} />}
        </div>
        <div className={styles.identityText}>
          <small>{isTutorial ? "Parcours de démonstration" : profile?.gender === "female" ? "Ton métier de Chanvrière" : "Ton métier de Chanvrier"}</small>
          <strong translate="no" className={styles.nickname}>{profile?.nickname ?? (isTutorial ? "Chanvrier d’essai" : "Ton chanvrier")}</strong>
          {editor && character && !isTutorial && <button type="button" className={styles.editAppearance} onClick={editor.open}>Modifier mon personnage</button>}
          <div className={styles.identityMeta}>
            {career && <strong><KqCareerCrest level={career.level} /> {kqGradeName(career.level, profile?.gender)}</strong>}
            {career ? <span className={styles.level}>Niveau {career.level}<span> / {CHANVRIER_CAREER_LEVEL_XP.length}</span></span> : null}
            {strength ? <span className={styles.strength}>{strength.name}</span> : null}
          </div>
        </div>
      </div>
      {career ? <div className={styles.progression}>
        <KqProgressMeter label={career.nextLevel === null ? "Niveau métier maximal" : `Vers le niveau ${career.nextLevel}`}
          value={career.nextLevel === null ? 1 : earnedInLevel} max={career.nextLevel === null ? 1 : neededInLevel}
          valueLabel={career.nextLevel === null ? `${format(career.xp)} XP cumulés` : `${format(earnedInLevel)} / ${format(neededInLevel)} XP`}
          tone={career.nextLevel === null ? "gold" : "teal"} />
        <div className={styles.progressCaption}>
          <span>{career.nextLevel === null ? "Les conditions de pratique restent nécessaires." : `encore ${format(career.xpToNextLevel)} XP`}</span>
          <small>{format(career.xp)} {isTutorial ? "XP de démonstration" : "XP permanents"}</small>
        </div>
        {nextMilestone ? <p className={styles.next}><Sprout size={15} aria-hidden="true" /><span>{kqGradeName(nextMilestone.level, profile?.gender)} · niveau {nextMilestone.level} : <strong>{nextMilestone.unlocks[0]}</strong>{nextMilestone.unlocks.length > 1 ? ` et ${nextMilestone.unlocks.length - 1} autres déblocages` : ""}.</span></p>
          : pendingPractice.length ? <p className={styles.next}><Sprout size={15} aria-hidden="true" /><span>{pendingPractice.length} machine{pendingPractice.length > 1 ? "s" : ""} demande{pendingPractice.length > 1 ? "nt" : ""} encore de la pratique.</span></p>
          : <p className={styles.next}><Sprout size={15} aria-hidden="true" /><span>Tous les prérequis de métier et de pratique sont atteints.</span></p>}
      </div> : <KqGameLoading className={styles.loading}>Chargement de la progression du Chanvrier…</KqGameLoading>}
    </div>
    {isTutorial ? <p className={styles.tutorial}>Niveau prêté pour cet exercice. La progression de ton compte reste inchangée.</p> : null}
    {career ? <details className={styles.details} data-career-details>
      <summary><span>Déblocages et règles d’XP</span><ChevronDown size={17} aria-hidden="true" /></summary>
      <div className={styles.detailContent}>
        <div className={styles.learning}>
          <section>
            <h3>Comment gagner de l’expérience ?</h3>
            <KqHelpGrid art="help-training" items={[
              { label: "Culture terminée", value: `+${CHANVRIER_CULTURE_XP} XP`, detail: "Même gain pour une ou plusieurs tentes.", art: "help-culture" },
              { label: "Culture morte", value: `+${CHANVRIER_FAILED_STAGE_XP} XP / étape`, detail: "Étapes validées uniquement.", art: "help-care" },
              { label: "Abandon volontaire", value: "0 XP" },
            ]} />
            <KqHelpNote>XP métier permanents ; ils ne paient pas les cartes. Les XP de mission, la réserve de culture, la réputation commerciale et la cote de duel suivent des parcours distincts.</KqHelpNote>
            <span className={styles.cultureCount}>{format(career.completedCultures)} culture{career.completedCultures > 1 ? "s" : ""} terminée{career.completedCultures > 1 ? "s" : ""}</span>
          </section>
          <section>
            <h3>Ta pratique d’atelier</h3>
            <KqHelpNote>Transformation → pratique d’atelier, sans XP métier.</KqHelpNote>
            <KqBarChart title="Lots transformés par filière" emptyLabel="Aucune transformation enregistrée." items={CHANVRIER_PROCESSING_FAMILIES.map(family => ({ label: CHANVRIER_PRACTICE_LABELS[family], value: career.processingPractice[family], displayValue: `${format(career.processingPractice[family])} lots`, tone: "teal" }))} />
            <ul className={styles.practiceRequirements}>{equipment.filter(item => getChanvrierEquipmentPracticeRequirement(item.code)).map(item => {
              const requirement = getChanvrierEquipmentPracticeRequirement(item.code)!;
              const lots = career.processingPractice[requirement.family];
              return <li key={item.code}><KqProgressMeter label={item.name} value={lots} max={requirement.minimumLots}
                valueLabel={`${format(lots)} / ${requirement.minimumLots} lots`}
                hint={`${CHANVRIER_PRACTICE_LABELS[requirement.family]} · ${lots >= requirement.minimumLots ? "Pratique acquise" : `Encore ${requirement.minimumLots - lots} lot${requirement.minimumLots - lots > 1 ? "s" : ""}`}`}
                tone={lots >= requirement.minimumLots ? "gold" : "teal"} /></li>;
            })}</ul>
          </section>
        </div>
        <section className={styles.roadmap}>
          <h3>Prochain palier matériel et parcours complet</h3>
          <KqHelpSteps art="help-training" steps={[
            { label: "Niveau requis", detail: "Pour acheter ou améliorer." },
            { label: "Pratique requise", detail: "Selon la machine.", art: "help-workshop" },
            { label: "Budget suffisant", detail: "Achat toujours payant.", art: "help-accounts" },
          ]} />
          <ol>{milestones.map(milestone => <li key={milestone.level} data-current={milestone.level === career.level || undefined} data-reached={milestone.level < career.level || undefined}>
            <div className={styles.milestoneHeading}><strong>Niveau {milestone.level} · {kqGradeName(milestone.level, profile?.gender)}</strong><span>{format(milestone.xp)} XP cumulés{milestone.level === career.level ? " · Ton niveau" : milestone.level < career.level ? " · Atteint" : ""}</span></div>
            <p>{milestone.unlocks.length ? milestone.unlocks.join(" · ") : "Une étape de maîtrise avant le prochain équipement."}</p>
          </li>)}</ol>
        </section>
      </div>
    </details> : null}
  </section>;
}
