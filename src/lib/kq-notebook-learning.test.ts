import { describe, expect, it } from "vitest";
import {
  applyNotebookLearningAction, isProfileComplete, LEARNING_FAMILIES, LEARNING_PROFILES,
  learningQuizQuestions, learningQuizScore, notebookLearningKey, readNotebookLearning,
  readNotebookLearningProgress, type NotebookLearningAction,
} from "./kq-notebook-learning";
import { KQ_NOTEBOOK_PRACTICE_PROOF, notebookPracticeKey, notebookPracticeProofKey } from "./kq-notebook-practice";
import { contestDraftKey } from "./contest-notebook-draft";

const owner = "fiction-a-owner", other = "fiction-b-owner";
const memory = () => {
  const values = new Map<string,string>();
  return {values,getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
};
const correct = (storage:ReturnType<typeof memory>, attempt=0, score=10) => {
  const act = (action:NotebookLearningAction) => applyNotebookLearningAction(owner,action,storage);
  learningQuizQuestions(attempt).forEach((q,i)=>act({type:"quiz-answer",id:q.id,answer:i<score?q.correct:(q.correct+1)%3}));
  return act({type:"quiz-submit"});
};

describe("Carnet V2 — evidence on the owner/browser only",()=>{
  it("starts at zero without inventing account progress, and distinguishes unavailable",()=>{
    const s=memory();
    expect(readNotebookLearningProgress(owner,s)).toMatchObject({available:true,count:0,total:6});
    expect(readNotebookLearningProgress(owner,null)).toMatchObject({available:false,count:0});
    expect(readNotebookLearningProgress(owner,{getItem(){throw Error("blocked");},setItem(){throw Error("blocked");}}).available).toBe(false);
  });
  it("isolates old fictional proof and real notebook from new data",()=>{
    const s=memory();
    const realKey=contestDraftKey(owner,"fiction-a");
    s.setItem(realKey,"real-notebook-untouched");
    s.setItem(notebookPracticeKey(owner),"old-demonstration-draft");
    s.setItem(notebookPracticeProofKey(owner),KQ_NOTEBOOK_PRACTICE_PROOF);
    expect(readNotebookLearningProgress(owner,s).stages[1].done).toBe(true);
    applyNotebookLearningAction(owner,{type:"read",family:"citrus"},s);
    expect(readNotebookLearningProgress(other,s).stages[1].done).toBe(false);
    expect(readNotebookLearningProgress(other,s).stages[0].current).toBe(0);
    expect(s.getItem(realKey)).toBe("real-notebook-untouched");
    expect(s.getItem(notebookPracticeKey(owner))).toBe("old-demonstration-draft");
    expect(s.getItem(notebookPracticeProofKey(owner))).toBe(KQ_NOTEBOOK_PRACTICE_PROOF);
  });
  it("counts three distinct opened cards, never duplicated gestures",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    act({type:"read",family:"citrus"});
    act({type:"read",family:"citrus"});
    expect(act({type:"read",family:"woody"}).progress.stages[0]).toMatchObject({current:2,done:false});
    expect(act({type:"read",family:"floral"}).progress.stages[0]).toMatchObject({current:3,done:true});
    expect(readNotebookLearningProgress(owner,s).stages[0].done).toBe(true);
  });
  it("wrong choices never count, five correct distinct family answers validate",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    expect(act({type:"recognize",family:"citrus",answer:"floral"}).progress.stages[2].current).toBe(0);
    act({type:"recognize",family:"citrus",answer:"citrus"});
    act({type:"recognize",family:"citrus",answer:"floral"});
    expect(readNotebookLearning(owner,s).state.recognized.citrus).toBe("citrus");
    for(const f of LEARNING_FAMILIES) act({type:"recognize",family:f.id,answer:f.id});
    expect(readNotebookLearningProgress(owner,s).stages[2]).toMatchObject({current:5,done:true});
  });
  it("comparison requires three complete distinct profiles plus explicit display action",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    expect(isProfileComplete({dominant:"citrus",secondary:"citrus",strength:"light"})).toBe(false);
    for(const p of LEARNING_PROFILES.slice(0,2)) {
      act({type:"profile",id:p.id,field:"dominant",value:"citrus"});
      act({type:"profile",id:p.id,field:"secondary",value:"woody"});
      act({type:"profile",id:p.id,field:"strength",value:"medium"});
    }
    expect(act({type:"compare"}).progress.stages[3]).toMatchObject({current:2,done:false});
    act({type:"profile",id:"fiction-c",field:"dominant",value:"herbal"});
    act({type:"profile",id:"fiction-c",field:"secondary",value:"herbal"});
    expect(act({type:"profile",id:"fiction-c",field:"strength",value:"strong"}).progress.stages[3].current).toBe(2);
    expect(act({type:"profile",id:"fiction-c",field:"secondary",value:"floral"}).progress.stages[3]).toMatchObject({current:3,done:false});
    expect(act({type:"compare"}).progress.stages[3]).toMatchObject({current:4,done:true});
    expect(act({type:"compare"}).progress.stages[3].current).toBe(4);
    // Changing the compared evidence requires displaying comparison again.
    expect(act({type:"profile",id:"fiction-c",field:"strength",value:"light"}).progress.stages[3]).toMatchObject({current:3,done:false});
  });
  it("the ten different quiz questions need explicit complete submission and >= 8 correct",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    const q=learningQuizQuestions(0);
    expect(q.length).toBe(10); expect(new Set(q.map(item=>item.id)).size).toBe(10);
    for(const question of q.slice(0,9)) act({type:"quiz-answer",id:question.id,answer:question.correct});
    expect(act({type:"quiz-submit"}).state.quiz.submitted).toBe(false);
    act({type:"quiz-answer",id:q[9].id,answer:q[9].correct});
    expect(readNotebookLearningProgress(owner,s).stages[4].done).toBe(false);
    expect(act({type:"quiz-submit"}).progress.stages[4]).toMatchObject({current:8,done:true});
    expect(act({type:"quiz-submit"}).progress.stages[4].current).toBe(8);
    expect(act({type:"quiz-answer",id:q[0].id,answer:(q[0].correct+1)%3}).state.quiz.answers[q[0].id]).toBe(q[0].correct);
  });
  it("seven answers fail; a different replay with eight succeeds and a later lower score preserves best",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    expect(correct(s,0,7).progress.stages[4]).toMatchObject({current:7,done:false});
    expect(act({type:"quiz-restart"}).state.quiz).toMatchObject({attempt:1,submitted:false,answers:{}});
    expect(new Set(learningQuizQuestions(1).map(q=>q.id)).size).toBe(10);
    expect(learningQuizQuestions(1).map(q=>q.id)).not.toEqual(learningQuizQuestions(0).map(q=>q.id));
    expect(correct(s,1,8).progress.stages[4]).toMatchObject({current:8,done:true});
    act({type:"quiz-restart"});correct(s,2,2);
    const reading=readNotebookLearning(owner,s);
    expect(reading.progress.stages[4].done).toBe(true);
    expect(learningQuizScore(reading.state.bestQuiz!)).toBe(8);
    expect(learningQuizScore(reading.state.quiz)).toBe(2);
  });
  it("all five activities, and only all five, permit a sixth achievement",()=>{
    const s=memory(),act=(action:NotebookLearningAction)=>applyNotebookLearningAction(owner,action,s);
    for(const f of LEARNING_FAMILIES) {act({type:"read",family:f.id});act({type:"recognize",family:f.id,answer:f.id});}
    for(const p of LEARNING_PROFILES) {
      act({type:"profile",id:p.id,field:"dominant",value:"floral"});
      act({type:"profile",id:p.id,field:"secondary",value:"citrus"});
      act({type:"profile",id:p.id,field:"strength",value:"medium"});
    }
    act({type:"compare"});correct(s);
    expect(readNotebookLearningProgress(owner,s)).toMatchObject({count:4,total:6});
    expect(readNotebookLearningProgress(owner,s).stages[5].done).toBe(false);
    s.setItem(notebookPracticeProofKey(owner),"invalid");
    expect(readNotebookLearningProgress(owner,s).stages[1].done).toBe(false);
    s.setItem(notebookPracticeProofKey(owner),KQ_NOTEBOOK_PRACTICE_PROOF);
    expect(readNotebookLearningProgress(owner,s)).toMatchObject({count:6,total:6});
    expect(readNotebookLearningProgress(owner,s).stages[5]).toMatchObject({current:5,done:true});
    expect([...s.values.keys()].sort()).toEqual([notebookLearningKey(owner),notebookPracticeProofKey(owner)].sort());
  });
  it("invalid owner or malformed storage is unavailable, not overwritten",()=>{
    const s=memory();
    applyNotebookLearningAction(owner,{type:"read",family:"floral"},s);
    s.setItem(notebookLearningKey(other),s.getItem(notebookLearningKey(owner))!);
    expect(readNotebookLearningProgress(other,s).available).toBe(false);
    const invalid=s.getItem(notebookLearningKey(other));
    applyNotebookLearningAction(other,{type:"read",family:"woody"},s);
    expect(s.getItem(notebookLearningKey(other))).toBe(invalid);
    s.setItem(notebookLearningKey(owner),"{");
    expect(readNotebookLearningProgress(owner,s).available).toBe(false);
  });
  it("refuses false quiz receipts and unknown question IDs",()=>{
    const s=memory();
    const action=applyNotebookLearningAction(owner,{type:"quiz-answer",id:"not-a-question",answer:0},s);
    expect(action.state.quiz.answers).toEqual({});
    applyNotebookLearningAction(owner,{type:"read",family:"floral"},s);
    const raw=JSON.parse(s.getItem(notebookLearningKey(owner))!);
    raw.bestQuiz={attempt:0,answers:{anything:0}};
    s.setItem(notebookLearningKey(owner),JSON.stringify(raw));
    expect(readNotebookLearningProgress(owner,s).available).toBe(false);
  });
  it("a rejected browser write is not a successful persisted discovery",()=>{
    const s=memory();
    const reading=applyNotebookLearningAction(owner,{type:"read",family:"citrus"},{getItem:s.getItem,setItem(){throw Error("quota");}});
    expect(reading.available).toBe(false);
    expect(reading.progress.stages[0].current).toBe(0);
    expect(readNotebookLearningProgress(owner,s).stages[0].current).toBe(0);
  });
});
