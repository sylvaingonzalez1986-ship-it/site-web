import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyKqSocialCommand, createKqSocialSnapshot, getKqSocialAdventure, isKqSocialSnapshot } from "./kanab-quest-social";
import { getKqSocialFeedOutcome } from "./kanab-quest-social-feed";
import { hasKqFilPost, kqFilChildren, kqFilText, kqFilTopics } from "./kq-social-unified";
import type { KqSocialCommand, KqSocialSnapshot } from "./kanab-quest-social-types";
const now = Date.parse("2026-12-05T16:00:00Z");
const base = (state: KqSocialSnapshot) => ({ modelVersion:2 as const, requestKey:randomUUID(), expectedRevision:state.revision });
const run = (state:KqSocialSnapshot,cmd:KqSocialCommand,at=now) => applyKqSocialCommand(state,cmd,at,0,50,false,false,false,false,{unified:true});
describe("fil social unifié",()=>{
  it("colle les réponses au bon post après relecture de l’état, sans avancer le chapitre ni consommer le post suivant",()=>{
    const initial=createKqSocialSnapshot(now);
    initial.platforms.instagram.followers=70; initial.socialFollowers=70; initial.audienceFollowers=70;
    const [topic,remaining]=kqFilTopics();
    const text="On ne fait pas de grosse promo, on tient nos prix toute l’année.";
    const first=run(initial,{...base(initial),action:"fil-publish",platform:"instagram",topicId:topic.id,text});
    const post=first.history[0];
    const restored=JSON.parse(JSON.stringify(first)) as KqSocialSnapshot;
    expect(isKqSocialSnapshot(restored)).toBe(true);
    expect(getKqSocialFeedOutcome(restored.history[0])?.text).toBe(text);
    expect(kqFilTopics(restored.filSeen).map(s=>s.id)).toContain(remaining.id);
    expect(first.energy).toBe(88);
    expect(first.platforms.instagram.followers).toBe(70);
    expect(first.sponsors).toEqual(initial.sponsors);
    const x={...base(restored),action:"fil-publish" as const,platform:"x" as const,topicId:remaining.id,text};
    expect(()=>run(restored,x)).toThrow(/sujet du jour/);
    let next=restored;
    for(let i=0;i<3;i++)next=run(next,{...base(next),action:"fil-reply",rootId:post.id,text:"Je parle du prix payé, pas du prix barré."});
    expect(kqFilChildren(next.history,post.id)).toHaveLength(3);
    expect(next.energy).toBe(76);
    expect(next.platforms.instagram.chapter).toBe(0);
    expect(()=>run(next,{...base(next),action:"fil-reply",rootId:post.id,text:"Autre réponse"})).toThrow(/plus de réponses/);
    expect(()=>run(next,{...base(next),action:"fil-reply",rootId:randomUUID(),text:"Autre réponse"})).toThrow(/plus de réponses/);
    expect(run(next,{...x,...base(next)},Date.parse("2026-12-05T23:00:00Z")).filDay).toBe("2026-12-06");
  });
  it("préserve les scénarios existants, bloque le double sujet et n’injecte pas leurs commentaires dans un texte libre",()=>{
    const initial=createKqSocialSnapshot(now);
    const old=getKqSocialAdventure(initial,"instagram");
    const command={...base(initial),action:"choose" as const,platform:"instagram" as const,scenarioId:old.scene.id,
      choiceId:old.scene.choices[0].id,narrativeVersion:3 as const,subjectId:old.subject!.id,contextKey:old.contextKey};
    const classic=run(initial,command);
    expect(classic.history[0].scenarioId).toBe(old.scene.id);
    expect(classic.history[0].filIntegrated).toBe(true);
    expect(hasKqFilPost(classic,"2026-12-05")).toBe(true);
    const next=run(initial,{...command,filText:"La pluie revient vendredi. Je rentre ce qui est prêt jeudi."});
    expect(getKqSocialFeedOutcome(next.history[0])?.comments).toEqual([]);
    expect(getKqSocialFeedOutcome(next.history[0])?.text).toMatch(/pluie/);
    expect(()=>applyKqSocialCommand(initial,{...command,filText:"Ceci n’est pas admis hors recette."},now)).toThrow(/disponible/);
  });
  it("ne consomme aucun sujet pour des champs invalides ou un module désactivé",()=>{
    const initial=createKqSocialSnapshot(now), topic=kqFilTopics()[0];
    expect(kqFilText(" ")).toBeNull(); expect(kqFilText("🥾".repeat(300))).toBeNull();
    const c={...base(initial),action:"fil-publish" as const,platform:"x" as const,topicId:topic.id,text:"Mon post"};
    expect(()=>applyKqSocialCommand(initial,c,now)).toThrow(/disponible/);
    expect(()=>run(initial,{...c,topicId:"not-in-catalogue"})).toThrow(/sujet a changé/);
    expect(initial.filSeen).toBeUndefined();
  });
});
