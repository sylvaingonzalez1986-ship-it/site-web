import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findDeployment, repository } from "./deployment.mjs";
import { readAttempts, recordAttempt } from "./preflight.mjs";
import {
  candidateBranch, candidateNeedsRefresh, enforceLimits, git, isPending, proposedSelection, publicationTag, readLedger,
  requireResolvedPublications, selectPublicationPath, selector, validateCandidate,
} from "./policy.mjs";
import { createProposal } from "./proposal.mjs";

test("uniquement une addition autorisée dans le sélecteur sur le SHA courant", () => {
  const fixture = mkdtempSync(join(tmpdir(), "seo-release-test-"));
  const previousDirectory = process.cwd();
  try {
    process.chdir(fixture);
    git("init", "--quiet", "--initial-branch=master");
    git("config", "user.email", "seo-test@example.invalid");
    git("config", "user.name", "SEO test");
    git("config", "commit.gpgsign", "false");
    mkdirSync(dirname(selector), { recursive: true });
    writeFileSync(selector, '{"variants":[]}\n');
    git("add", selector);
    git("commit", "--quiet", "-m", "Base");
    const base = git("rev-parse", "HEAD");
    git("switch", "--quiet", "-c", candidateBranch);
    git("tag", "seo-preflight/find-report/1/1", base);
    assert.deepEqual(readAttempts("1"), ["refs/tags/seo-preflight/find-report/1/1"]);
    assert.deepEqual(readAttempts("2"), []);
    const prepare = fileURLToPath(new URL("./prepare.mjs", import.meta.url));
    const generated = execFileSync(process.execPath, [prepare, base, "find-report"], { encoding: "utf8" }).trim();
    assert.doesNotThrow(() => validateCandidate(base, generated));
    assert.equal(isPending(base), true);
    assert.equal(isPending(generated), false);
    assert.equal(git("rev-parse", "HEAD"), base);
    assert.equal(git("status", "--porcelain"), "");
    const tag = publicationTag(new Date("2026-11-29T22:59:00.000Z"));
    git("tag", tag, generated);
    assert.deepEqual(readLedger(), [tag]);
    assert.throws(requireResolvedPublications, /Publication suspendue/);
    git("tag", tag.replace("seo-published/", "seo-production-resolved/"), generated);
    assert.doesNotThrow(requireResolvedPublications);

    const rollback = fileURLToPath(new URL("./rollback.mjs", import.meta.url));
    git("update-ref", "refs/remotes/origin/master", generated);
    const reverted = execFileSync(process.execPath, [rollback, base, generated], { encoding: "utf8" }).trim();
    assert.equal(git("rev-parse", `${reverted}^{tree}`), git("rev-parse", `${base}^{tree}`));
    assert.equal(git("rev-parse", `${reverted}^`), generated);
    git("update-ref", "refs/remotes/origin/master", reverted);
    assert.throws(() => execFileSync(process.execPath, [rollback, base, generated], { stdio: "pipe" }), /Master a évolué/);

    function candidate(source, withOtherFile = false) {
      git("reset", "--hard", base);
      writeFileSync(selector, source);
      git("add", selector);
      if (withOtherFile) {
        writeFileSync("extra.txt", "Out of scope");
        git("add", "extra.txt");
      }
      git("commit", "--quiet", "-m", "Candidat");
      return git("rev-parse", "HEAD");
    }

    const allowed = '{"variants":["find-report"]}\n';
    const head = candidate(allowed);
    assert.doesNotThrow(() => validateCandidate(base, head));
    assert.throws(() => validateCandidate(head, head), /premier parent/);
    assert.throws(() => validateCandidate(base, candidate(allowed, true)), /Seul le sélecteur/);
    assert.throws(() => validateCandidate(base, candidate('{"variants":["autre"]}')), /registre approuvé/);
    assert.throws(() => validateCandidate(base, candidate('{"variants":[],"variants":["find-report"]}')), /tableau variants/);
    assert.throws(() => validateCandidate(base, candidate('{"variants":["find-report"],"title":"Texte"}')), /tableau variants/);
  } finally {
    process.chdir(previousDirectory);
    rmSync(fixture, { recursive: true });
  }
});

test("deux tentatives durables pour un lot malgré le changement de base", async () => {
  const initialBase = "a".repeat(40);
  const laterBase = "b".repeat(40);
  const refs = [];
  const request = async (path, { method, body }) => {
    assert.equal(path, "git/refs");
    assert.equal(method, "POST");
    refs.push(body.ref);
    return { ref: body.ref, object: { sha: body.sha } };
  };

  const prefix = "refs/tags/seo-preflight/find-report/";
  assert.equal(await recordAttempt(initialBase, "1", refs, request), `${prefix}1/1`);
  assert.equal(await recordAttempt(laterBase, "1", refs, request), `${prefix}1/2`);
  await assert.rejects(recordAttempt(laterBase, "1", refs, request), /Deux tentatives/);
  assert.equal(refs.length, 2);
  assert.equal(await recordAttempt(laterBase, "2", refs, request), `${prefix}2/1`);
  await assert.rejects(recordAttempt(laterBase, "2", refs, async () => ({})), /non enregistrée/);
});

test("production d’une PR bornée, reprise d’une branche et conservation du statut fermé", async () => {
  const base = "a".repeat(40);
  const baseTree = "b".repeat(40);
  const tree = "c".repeat(40);
  const head = "d".repeat(40);
  const pr = {
    number: 42, draft: false, state: "open", user: { login: "github-actions[bot]", type: "Bot" },
    base: { sha: "e".repeat(40), ref: "master", repo: { full_name: repository } },
    head: { sha: head, ref: candidateBranch, repo: { full_name: repository } },
  };
  let prior;
  let existingRef;
  const writes = [];
  const request = async (path, options) => {
    if (options) writes.push([path, options]);
    if (path.startsWith("pulls?")) return prior ? [prior] : [];
    if (path.startsWith("git/matching-refs")) return existingRef ? [existingRef] : [];
    if (path === "git/ref/heads/master") return { ref: "refs/heads/master", object: { sha: base } };
    if (path === `git/commits/${base}`) return { tree: { sha: baseTree } };
    if (path === "git/trees") return { sha: tree };
    if (path === "git/commits") return { sha: head };
    if (path === "git/refs") return { ref: `refs/heads/${candidateBranch}`, object: { sha: head } };
    if (path === "pulls") return pr;
    assert.fail(`Requête non prévue ${path}`);
  };

  const created = await createProposal(base, request, () => assert.fail("Pas encore de branche"));
  assert.equal(created.created, true);
  assert.deepEqual(writes.map(([path, options]) => [path, options.method]), [
    ["git/trees", "POST"], ["git/commits", "POST"], ["git/refs", "POST"], ["pulls", "POST"],
  ]);
  assert.deepEqual(writes[0][1].body, {
    base_tree: baseTree,
    tree: [{ path: selector, mode: "100644", type: "blob", content: proposedSelection() }],
  });
  assert.deepEqual(writes[1][1].body.parents, [base]);
  assert.deepEqual(writes[2][1].body, { ref: `refs/heads/${candidateBranch}`, sha: head });

  writes.length = 0;
  existingRef = { ref: `refs/heads/${candidateBranch}`, object: { sha: head } };
  assert.equal((await createProposal(base, request, (...args) => assert.deepEqual(args, [base, head]))).created, true);
  assert.deepEqual(writes.map(([path]) => path), ["pulls"]);

  writes.length = 0;
  prior = { ...pr, state: "closed" };
  assert.deepEqual(await createProposal(base, request, () => assert.fail("PR déjà fermée")), { pr: prior, created: false });
  assert.deepEqual(writes, []);
});

test("même PR native après évolution de master, sans modification supplémentaire", async (context) => {
  const fixture = mkdtempSync(join(tmpdir(), "seo-refresh-test-"));
  const previousDirectory = process.cwd();
  context.after(() => {
    process.chdir(previousDirectory);
    rmSync(fixture, { recursive: true });
  });
  process.chdir(fixture);
  git("init", "--quiet", "--initial-branch=master");
  git("config", "user.email", "seo-test@example.invalid");
  git("config", "user.name", "SEO test");
  git("config", "commit.gpgsign", "false");
  mkdirSync(dirname(selector), { recursive: true });
  writeFileSync(selector, '{"variants":[]}\n');
  writeFileSync("master.txt", "Ancienne base");
  git("add", ".");
  git("commit", "--quiet", "-m", "Ancien master");
  const previousBase = git("rev-parse", "HEAD");
  const prepare = fileURLToPath(new URL("./prepare.mjs", import.meta.url));
  const previous = execFileSync(process.execPath, [prepare, previousBase, "find-report"], { encoding: "utf8" }).trim();
  writeFileSync("master.txt", "Modification légitime dans master");
  git("add", "master.txt");
  git("commit", "--quiet", "-m", "Nouveau master");
  const base = git("rev-parse", "HEAD");
  const baseTree = git("rev-parse", `${base}^{tree}`);
  const branchRef = `refs/heads/${candidateBranch}`;
  let pr = {
    number: 5, draft: false, state: "open", user: { login: "github-actions[bot]", type: "Bot" },
    base: { sha: previousBase, ref: "master", repo: { full_name: repository } },
    head: { sha: previous, ref: candidateBranch, repo: { full_name: repository } },
  };
  let refHead = previous;
  let pendingRead;
  const writes = [];
  function gitWithInput(args, input) {
    return execFileSync("git", args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  }
  const request = async (path, options) => {
    if (options) writes.push([path, options]);
    if (path.startsWith("pulls?")) return [pr];
    if (path === "pulls/5") {
      if (!pendingRead) return pr;
      const stale = pendingRead;
      pendingRead = undefined;
      return stale;
    }
    if (path === "git/ref/heads/master") return { ref: "refs/heads/master", object: { sha: base } };
    if (path === `git/ref/heads/${candidateBranch}`) return { ref: branchRef, object: { sha: refHead } };
    if (path === `git/commits/${base}`) return { tree: { sha: baseTree } };
    if (path === "git/trees") {
      assert.deepEqual(options.body, {
        base_tree: baseTree,
        tree: [{ path: selector, mode: "100644", type: "blob", content: proposedSelection() }],
      });
      git("read-tree", baseTree);
      const { content, mode, path: file } = options.body.tree[0];
      const blob = gitWithInput(["hash-object", "-w", "--stdin"], content);
      git("update-index", "--cacheinfo", mode, blob, file);
      return { sha: git("write-tree") };
    }
    if (path === "git/commits") {
      const { tree, parents, message } = options.body;
      assert.deepEqual(parents, [base, previous]);
      return {
        sha: git("commit-tree", tree, "-p", base, "-p", previous, "-m", message),
        parents: parents.map((sha) => ({ sha })),
        tree: { sha: tree },
      };
    }
    if (path === `git/refs/heads/${candidateBranch}`) {
      assert.equal(options.method, "PATCH");
      assert.equal(options.body.force, false);
      const { sha } = options.body;
      assert.equal(git("merge-base", refHead, sha), refHead);
      refHead = sha;
      pendingRead = pr;
      pr = { ...pr, head: { ...pr.head, sha } };
      return { ref: branchRef, object: { sha } };
    }
    assert.fail(`Requête non prévue ${path}`);
  };

  const result = await createProposal(base, request, validateCandidate);
  assert.deepEqual(result, { pr, created: false, updated: true });
  assert.deepEqual(writes.map(([path, { method }]) => [path, method]), [
    ["git/trees", "POST"], ["git/commits", "POST"], [`git/refs/heads/${candidateBranch}`, "PATCH"],
  ]);
  assert.deepEqual(validateCandidate(base, refHead), [base, previous]);
  assert.equal(git("show", `${refHead}:master.txt`), git("show", `${base}:master.txt`));
  assert.equal(git("diff", "--name-only", base, refHead), selector);

  const release = fileURLToPath(new URL("./release.mjs", import.meta.url));
  const mockGitHub = `globalThis.fetch = async (url) => {
    const path = new URL(url).pathname.split("/").slice(4).join("/");
    if (path === "pulls") return Response.json([${JSON.stringify(pr)}]);
    if (path === "branches/master") return Response.json({ commit: { sha: "${base}" }, protected: false });
    if (path === "rules/branches/master") return Response.json([]);
    throw new Error("Requête inattendue " + path);
  };`;
  const importMock = `data:text/javascript,${encodeURIComponent(mockGitHub)}`;
  const planned = execFileSync(process.execPath, ["--import", importMock, release, "plan"], {
    encoding: "utf8", env: {
      ...process.env, GITHUB_REPOSITORY: repository, GITHUB_SHA: base, GITHUB_REF: "refs/heads/master",
      GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_TOKEN: "mock", SEO_RELEASE_COST_CEILING_EUR: "0",
      GITHUB_OUTPUT: "", GITHUB_STEP_SUMMARY: "",
    },
  });
  assert.match(planned, new RegExp(`PR #5[.] Candidat ${refHead}, base ${base}[.]`));

  writes.length = 0;
  assert.deepEqual(await createProposal(base, request, validateCandidate), { pr, created: false });
  assert.deepEqual(writes, []);
  await assert.rejects(createProposal(base, async (path, options) => {
    if (path.startsWith("pulls?")) return [{ ...pr, draft: true }];
    return request(path, options);
  }, validateCandidate), /ouverte, prête/);
  await assert.rejects(createProposal(base, async (path, options) => {
    if (path.startsWith("pulls?")) return [{ ...pr, user: { login: "contributor", type: "User" } }];
    return request(path, options);
  }, validateCandidate), /compte autorisés/);
  await assert.rejects(createProposal(base, async (path, options) => {
    if (path === `git/ref/heads/${candidateBranch}`) return { ref: branchRef, object: { sha: previous } };
    return request(path, options);
  }, validateCandidate), /SHA de la PR/);
  assert.deepEqual(writes, []);

  function commit(tree, ...parents) {
    return git("commit-tree", tree, ...parents.flatMap((sha) => ["-p", sha]), "-m", "Fixture");
  }
  const candidateTree = git("rev-parse", `${refHead}^{tree}`);
  const previousTree = git("rev-parse", `${previous}^{tree}`);
  const previousBaseTree = git("rev-parse", `${previousBase}^{tree}`);
  const unrelatedBase = commit(previousBaseTree, previousBase);
  const divergent = commit(previousTree, unrelatedBase);
  assert.throws(() => candidateNeedsRefresh(base, divergent), /ancêtre strict/);
  assert.throws(() => validateCandidate(base, commit(candidateTree, base, commit(candidateTree, base))), /ancêtre strict/);
  assert.throws(() => validateCandidate(base, commit(candidateTree, base, previous, divergent)), /Parents du candidat/);

  const emptyTree = gitWithInput(["mktree"], "");
  const extendedTree = gitWithInput(["mktree"], `${git("ls-tree", previousTree)}\n040000 tree ${emptyTree}\textra\n`);
  const unsafePrevious = commit(extendedTree, previousBase);
  assert.throws(() => validateCandidate(base, commit(candidateTree, base, unsafePrevious)), /Seul le sélecteur/);

  const reservation = publicationTag(new Date("2026-11-29T22:59:00.000Z"));
  git("tag", reservation, previous);
  assert.throws(() => candidateNeedsRefresh(base, previous), /tentative de publication/);
  assert.throws(() => validateCandidate(base, refHead, { requireUnattempted: true }), /tentative de publication/);
  git("tag", "-d", reservation);

  const rollback = fileURLToPath(new URL("./rollback.mjs", import.meta.url));
  for (const published of [refHead, commit(candidateTree, base, refHead)]) {
    git("update-ref", "refs/remotes/origin/master", published);
    const reverted = execFileSync(process.execPath, [rollback, base, published], { encoding: "utf8" }).trim();
    assert.equal(git("rev-parse", `${reverted}^{tree}`), baseTree);
    assert.equal(git("rev-parse", `${reverted}^`), published);
  }

  const updatedHead = refHead;
  refHead = previous;
  pr = { ...pr, head: { ...pr.head, sha: previous } };
  let masterReads = 0;
  await assert.rejects(createProposal(base, async (path, options) => {
    if (path === "git/ref/heads/master" && ++masterReads === 2) {
      return { ref: "refs/heads/master", object: { sha: unrelatedBase } };
    }
    return request(path, options);
  }, validateCandidate), /master a évolué avant la mise à jour/);
  assert.deepEqual(writes.map(([path]) => path), ["git/trees", "git/commits"]);
  assert.equal(refHead, previous);

  let newBase = base;
  let head = updatedHead;
  for (let count = 2; count < 16; count += 1) {
    newBase = commit(baseTree, newBase);
    head = commit(candidateTree, newBase, head);
  }
  assert.doesNotThrow(() => validateCandidate(newBase, head));
  const nextBase = commit(baseTree, newBase);
  assert.throws(() => candidateNeedsRefresh(nextBase, head), /Historique du candidat SEO trop long/);
  assert.throws(() => validateCandidate(nextBase, commit(candidateTree, nextBase, head)), /Historique du candidat SEO trop long/);
});

test("plafonds ISO selon Paris et délai par page à la milliseconde", () => {
  const sundayParis = new Date("2026-11-29T22:59:00.000Z");
  const mondayParis = new Date("2026-11-29T23:00:00.000Z");
  const sunday = publicationTag(sundayParis);
  const other = sunday.replace("analyse-laboratoire-cbd", "autre-page");
  assert.throws(() => enforceLimits([other], sundayParis), /contenu nouveau/);
  assert.doesNotThrow(() => enforceLimits([other], mondayParis));
  assert.throws(() => enforceLimits([sunday], mondayParis), /28 jours/);
  assert.throws(() => enforceLimits([other, other.replace("59-00", "58-00")], sundayParis), /deux lots/);
  assert.throws(() => enforceLimits([sunday], new Date("2026-12-27T22:58:59.999Z")), /28 jours/);
  assert.doesNotThrow(() => enforceLimits([sunday], new Date("2026-12-27T22:59:00.000Z")));
  assert.throws(() => enforceLimits(["seo-published/incorrect"], mondayParis), /inattendue/);
  assert.throws(() => enforceLimits([sunday], new Date("2026-11-29T22:58:59.999Z")), /Date invalide/);
});

test("avance exacte sans règles et fusion native seulement sous règle stricte", () => {
  const sha = "a".repeat(40);
  const branch = { commit: { sha }, protected: false };
  const strict = {
    type: "required_status_checks",
    parameters: { strict_required_status_checks_policy: true, required_status_checks: [{ context: "test" }] },
  };
  assert.equal(selectPublicationPath(sha, branch, []), "advance");
  assert.equal(selectPublicationPath(sha, { ...branch, protected: true }, [{ type: "pull_request" }, strict]), "merge");
  assert.throws(() => selectPublicationPath(sha, branch, [strict]), /Protection/);
  assert.throws(() => selectPublicationPath(sha, { ...branch, protected: true }, []), /Protection/);
  assert.throws(() => selectPublicationPath("b".repeat(40), branch, []), /Master a changé/);
});

test("attestation Vercel du SHA exact sur le projet observé", async (context) => {
  const sha = "a".repeat(40);
  const creator = { login: "vercel[bot]", type: "Bot" };
  const origin = "https://site-782sb0bqw-sylvains-projects-d3690ef6.vercel.app";
  const deployment = { id: 42, sha, ref: sha, environment: "Preview", creator };
  const status = { state: "success", environment: "Preview", creator, environment_url: origin };
  context.mock.method(globalThis, "fetch", async (url) => {
    const result = new URL(url).pathname.endsWith("/statuses") ? [status] : [deployment];
    return Response.json(result);
  });
  assert.deepEqual(await findDeployment(sha, "Preview", candidateBranch, "mock"), { id: 42, origin });
  status.state = "inactive";
  await assert.rejects(findDeployment(sha, "Preview", candidateBranch, "mock"), /introuvable/);
  status.state = "success";
  status.environment_url = "https://site-git-candidat-sylvains-projects-d3690ef6.vercel.app";
  await assert.rejects(findDeployment(sha, "Preview", candidateBranch, "mock"), /URL de déploiement/);
  deployment.sha = "b".repeat(40);
  await assert.rejects(findDeployment(sha, "Preview", candidateBranch, "mock"), /introuvable/);
});
