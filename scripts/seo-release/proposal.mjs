import { setTimeout as wait } from "node:timers/promises";
import { repository } from "./deployment.mjs";
import { assertSha, candidateBranch, candidateNeedsRefresh, primaryBranch, proposedSelection, selector } from "./policy.mjs";

const branchRef = `refs/heads/${candidateBranch}`;
const masterRef = `refs/heads/${primaryBranch}`;
const candidateRefPath = `git/ref/heads/${candidateBranch}`;
const masterRefPath = `git/ref/heads/${primaryBranch}`;
const author = "github-actions[bot]";

function pointsAt(ref, name, sha) {
  return ref.ref === name && ref.object?.sha === sha;
}

export function isNativeProposal(pr) {
  return pr.user?.login === author && pr.user.type === "Bot";
}

export function requireOpenProposal(pr, allowPilot = false) {
  if (!Number.isSafeInteger(pr.number) || pr.number < 1 || pr.state !== "open" || pr.draft !== false
    || pr.base?.repo?.full_name !== repository || pr.head?.repo?.full_name !== repository
    || pr.base.ref !== primaryBranch || pr.head.ref !== candidateBranch || (!isNativeProposal(pr) && !allowPilot)) {
    throw new Error("La PR doit être ouverte, prête et issue de la branche et du compte autorisés.");
  }
  assertSha(pr.head.sha);
}

export async function proposals(request) {
  const query = new URLSearchParams({ state: "all", base: primaryBranch, head: `${repository.split("/")[0]}:${candidateBranch}` });
  const result = await request(`pulls?${query}`);
  if (result.length > 1) throw new Error("Plusieurs PR existent pour cette variante.");
  return result[0];
}

async function buildCandidate(base, request, previous) {
  const parent = await request(`git/commits/${base}`);
  assertSha(parent.tree?.sha);
  const tree = await request("git/trees", { method: "POST", body: {
    base_tree: parent.tree.sha,
    tree: [{ path: selector, mode: "100644", type: "blob", content: proposedSelection() }],
  } });
  assertSha(tree.sha);
  const parents = previous ? [base, previous] : [base];
  const commit = await request("git/commits", { method: "POST", body: {
    tree: tree.sha,
    parents,
    message: "Ajouter le repère sur le rapport d’analyse",
  } });
  assertSha(commit.sha);
  if (previous && (commit.tree?.sha !== tree.sha || commit.parents?.map(({ sha }) => sha).join(" ") !== parents.join(" "))) {
    throw new Error("Arbre ou parents du nouveau candidat non confirmés.");
  }
  return commit.sha;
}

async function refreshProposal(base, request, pr) {
  requireOpenProposal(pr);
  const previous = pr.head.sha;
  // GitHub can retain the original PR base SHA after master advances.
  const [branch, master] = await Promise.all([request(candidateRefPath), request(masterRefPath)]);
  if (!pointsAt(master, masterRef, base)) {
    throw new Error("Master a changé. Une nouvelle validation est requise.");
  }
  if (!pointsAt(branch, branchRef, previous)) {
    throw new Error("La branche candidate doit désigner le SHA de la PR.");
  }
  if (!candidateNeedsRefresh(base, previous)) return { pr, created: false };

  const head = await buildCandidate(base, request, previous);
  const [fresh, currentCandidate, currentMaster] = await Promise.all([
    request(`pulls/${pr.number}`), request(candidateRefPath), request(masterRefPath),
  ]);
  requireOpenProposal(fresh);
  if (fresh.number !== pr.number || fresh.head.sha !== previous
    || !pointsAt(currentCandidate, branchRef, previous) || !pointsAt(currentMaster, masterRef, base)) {
    throw new Error("La PR, sa branche ou master a évolué avant la mise à jour.");
  }

  const updated = await request(`git/refs/heads/${candidateBranch}`, {
    method: "PATCH", body: { sha: head, force: false },
  });
  if (!pointsAt(updated, branchRef, head)) {
    throw new Error("Avance non forcée de la branche candidate non confirmée.");
  }
  for (const delay of [0, 250, 500, 1000]) {
    if (delay) await wait(delay);
    const updatedProposal = await request(`pulls/${pr.number}`);
    requireOpenProposal(updatedProposal);
    if (updatedProposal.number !== pr.number || ![previous, head].includes(updatedProposal.head.sha)) break;
    if (updatedProposal.head.sha === head) return { pr: updatedProposal, created: false, updated: true };
  }
  throw new Error("Nouveau SHA de la PR SEO non confirmé.");
}

export async function createProposal(base, request, validateExisting) {
  assertSha(base);
  const existing = await proposals(request);
  if (existing) {
    if (existing.state === "closed") return { pr: existing, created: false };
    return refreshProposal(base, request, existing);
  }

  const refs = await request(`git/matching-refs/heads/${candidateBranch}`);
  const previous = refs.find((entry) => entry.ref === branchRef);
  let head = previous?.object?.sha;
  if (previous) {
    assertSha(head);
    validateExisting(base, head);
  } else {
    head = await buildCandidate(base, request);
    const branch = await request("git/refs", { method: "POST", body: { ref: branchRef, sha: head } });
    if (!pointsAt(branch, branchRef, head)) throw new Error("Création de la branche candidate non confirmée.");
  }

  const pr = await request("pulls", { method: "POST", body: {
    title: "SEO · Ajouter le repère sur le rapport d’analyse",
    body: `Lot généré depuis le registre de contenus relus. Base \`${base}\`, candidat \`${head}\`.`,
    head: candidateBranch,
    base: primaryBranch,
  } });
  requireOpenProposal(pr);
  const master = await request(masterRefPath);
  if (pr.head.sha !== head || !pointsAt(master, masterRef, base)) throw new Error("Création de la PR SEO non confirmée.");
  return { pr, created: true };
}
