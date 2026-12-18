import {SOIL_CHAPTERS,SOIL_LESSON_SOURCES} from "./kanab-quest-school-soil-lessons";
import type {CannabisReferenceArticle} from "./kanab-quest-cannabis-reference-types";

const lesson = SOIL_CHAPTERS.find(c=>c.id==="amendments")!.lessons.find(l=>l.id==="soil-amendments-2")!;
export const KQ_MULCH_SOURCES=SOIL_LESSON_SOURCES.filter(s=>lesson.visual.sourceIds.includes(s.id));
/** Embed the same lesson in the bac and in the reference catalogue. */
export const KQ_MULCH_COURSE: CannabisReferenceArticle = {
 id:lesson.id,topicId:"cultivation",title:lesson.title,lead:lesson.question,
 image:{src:"/placard/school/cultivation/greenhouse-v1.webp",alt:"",caption:"Illustration du rayon Culture, sol et nutrition."},
 diagram:{kind:"evidence",title:"Ce que le couvert peut changer",nodes:lesson.visual.nodes,caption:lesson.visual.caption,sourceIds:lesson.visual.sourceIds},
 sections:[
  {id:"principes",title:"Protection et vie du sol",paragraphs:lesson.essential.map(p=>p.text),sourceIds:lesson.visual.sourceIds},
  {id:"mecanique",title:"Dans le jeu",basis:"game",paragraphs:["Dans le jeu, le paillage freine le dessèchement tant qu’il protège le bac. Les couverts organiques ne rendent pas tous les mêmes nutriments au même moment. Les points restitués au bac sont des conventions de jeu, distinctes de la réserve de compost et de l’absorption par la plante.",
   "Quand le bac autorise le changement, tu peux retirer un couvert avant d’en poser un autre ; certains bacs ne le permettent qu’entre deux cultures. Acheter économise du temps de travail par rapport à la collecte. Le même matériau agit de la même façon quelle que soit sa provenance."],sourceIds:[]},
 ],sourceIds:lesson.visual.sourceIds,relatedArticleIds:["formation-preparer-substrat","formation-arroser-nourrir-attendre"],glossaryIds:[],legacyPassages:[],
};
