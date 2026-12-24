import { afterEach, expect, it, vi } from "vitest";
import NotebookLearningPage from "./page";

const {session,access,notebookEnabled} = vi.hoisted(()=>({session:vi.fn(),access:vi.fn(),notebookEnabled:vi.fn()}));
vi.mock("@/lib/customer-backend",()=>({getCurrentCustomerSessionByBackend:session}));
vi.mock("@/lib/kanab-quest-player-request-access",()=>({isKqPlayerIdentityEnabled:access}));
vi.mock("@/lib/contest-notebook-access",()=>({isContestNotebookEnabledServer:notebookEnabled}));
vi.mock("@/components/contest/KqNotebookLearning",()=>({KqNotebookLearning:()=>null}));
afterEach(()=>{session.mockReset();access.mockReset();notebookEnabled.mockReset();});

it("requires a verified account and never takes owner from URL",async()=>{
  session.mockResolvedValue(null);
  await expect(NotebookLearningPage()).rejects.toMatchObject({digest:"NEXT_REDIRECT;replace;/compte/connexion?next=%2Farene%2Fcarnet%2Fapprendre;307;"});
  expect(session).toHaveBeenCalledWith("identity");
  expect(access).not.toHaveBeenCalled();
});
it("denies unavailable game access before rendering the local exercises",async()=>{
  const identity={customerId:"owner",customer:{email:"fixture@example.invalid"}};
  session.mockResolvedValue(identity);access.mockResolvedValue(false);
  await expect(NotebookLearningPage()).rejects.toMatchObject({digest:"NEXT_HTTP_ERROR_FALLBACK;404"});
  expect(access).toHaveBeenCalledWith(identity);expect(notebookEnabled).not.toHaveBeenCalled();
});
it("uses the verified owner and distinguishes disabled actual notebook",async()=>{
  const identity={customerId:"fiction-owner",customer:{email:"fixture@example.invalid"}};
  session.mockResolvedValue(identity);access.mockResolvedValue(true);notebookEnabled.mockReturnValue(false);
  expect((await NotebookLearningPage()).props).toMatchObject({ownerId:"fiction-owner",practiceAvailable:false});
});
