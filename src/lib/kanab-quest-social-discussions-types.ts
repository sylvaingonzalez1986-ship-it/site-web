export type KqDiscussionMessage = { authorId: string; text: string };

export type KqDiscussionThread = {
  id: string;
  arcId?: string;
  title: string;
  authorId: string;
  body: string;
  requires?: { threadId: string };
  lesson?: { id: string; title: string; href: string; quizId?: string; practiceFeedback?: KqDiscussionMessage };
  replies?: readonly KqDiscussionMessage[];
  choices: readonly { id: string; label: string; feedback: KqDiscussionMessage }[];
  recalls?: readonly (KqDiscussionMessage & { threadId: string; choiceId: string })[];
};

export type KqSocialDiscussionCorpus = {
  characters: readonly { id: string; name: string; role: string }[];
  arcs: readonly { id: string; title: string; topic?: string }[];
  threads: readonly KqDiscussionThread[];
};

export type KqDiscussionHistory = { threadId: string; choiceId: string | null; readAt: string; chosenAt: string | null };
export type KqDiscussionSnapshot = { version: 1; ownerId: string; history: KqDiscussionHistory[] };
export type KqDiscussionCommand = { threadId: string; choiceId: string | null };
