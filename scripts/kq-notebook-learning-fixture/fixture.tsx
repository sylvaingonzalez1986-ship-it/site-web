import React from "react";
import {createRoot} from "react-dom/client";
import "@/app/globals.css";
import {KqNotebookLearning} from "@/components/contest/KqNotebookLearning";
import {LEARNING_FAMILIES, LEARNING_PROFILES, learningQuizQuestions, readNotebookLearningProgress} from "@/lib/kq-notebook-learning";
import {KQ_NOTEBOOK_PRACTICED,KQ_NOTEBOOK_PRACTICE_PROOF,notebookPracticeProofKey} from "@/lib/kq-notebook-practice";

const owner = new URLSearchParams(location.search).get("owner") ?? "fixture-owner";
Object.assign(window, {
  __learning: {
    families: LEARNING_FAMILIES.map(f=>f.id), profiles: LEARNING_PROFILES.map(p=>p.id), questions:learningQuizQuestions,
    progress:()=>readNotebookLearningProgress(owner),
    existingPracticeFixture:()=>{
      localStorage.setItem(notebookPracticeProofKey(owner),KQ_NOTEBOOK_PRACTICE_PROOF);
      window.dispatchEvent(new CustomEvent(KQ_NOTEBOOK_PRACTICED,{detail:{owner,proof:KQ_NOTEBOOK_PRACTICE_PROOF}}));
    },
  },
});
createRoot(document.getElementById("root")!).render(<KqNotebookLearning ownerId={owner}/>);
