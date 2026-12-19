import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { createInterface } from "node:readline";

// Run from the repository root. Only print project metadata from the RPC responses.
const cwd = process.cwd();
const skillRoot = resolve(cwd, ".agents/skills");
const expected = (await readdir(skillRoot, { withFileTypes: true }))
  .filter(entry => entry.isDirectory()).map(entry => entry.name);
const sources = resolve(cwd, ".agents/third-party");
const addy = JSON.parse(await readFile(resolve(sources, "addyosmani-agent-skills/manifest.json"), "utf8"));
for (const file of addy.files.filter(record => record.installedSha256)) {
  const content = await readFile(resolve(cwd, file.installed), "utf8");
  const sha256 = createHash("sha256").update(content.replace(/\r\n/g, "\n")).digest("hex");
  assert.equal(sha256, file.installedSha256, "Adaptation à vérifier " + file.installed);
}
const server = spawn("codex", ["app-server", "--stdio", "--strict-config"], {
  cwd, windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
});
const lines = createInterface({ input: server.stdout });
const replies = lines[Symbol.asyncIterator]();
let nextId = 0;
async function call(method, params) {
  const id = ++nextId;
  server.stdin.write(JSON.stringify({ id, method, params }) + "\n");
  for (;;) {
    const { done, value } = await replies.next();
    if (done) throw new Error("App Server fermé pendant " + method);
    const reply = JSON.parse(value);
    if (reply.id !== id) continue;
    if (reply.error) throw new Error(method + " RPC " + reply.error.code);
    return reply.result;
  }
}
const timeout = setTimeout(() => server.kill(), 60000);
try {
  await call("initialize", { clientInfo: { name: "lcb-project-check", version: "1" }, capabilities: {} });
  server.stdin.write('{"method":"initialized"}\n');
  const { config } = await call("config/read", { cwd, includeLayers: false });
  assert.equal(config.model, "gpt-6.3-astra");
  assert.equal(config.agents?.default_subagent_model, "gpt-6.2-sol");
  console.log("Configuration effective", config.model, config.agents.default_subagent_model);
  const { data: [catalog] } = await call("skills/list", { cwds: [cwd], forceReload: true });
  assert.equal(catalog.errors.length, 0, "Erreurs de découverte des skills");
  for (const name of expected) {
    const path = resolve(skillRoot, name, "SKILL.md");
    assert.ok(catalog.skills.some(skill => skill.enabled && skill.name === name &&
      resolve(skill.path) === path), "Skill local absent ou désactivé " + name);
  }
  console.log(expected.length + " skills projet actifs");
  const models = new Set();
  let cursor;
  do {
    const page = await call("model/list", { limit: 100, cursor });
    page.data.forEach(item => models.add(item.id));
    cursor = page.nextCursor;
  } while (cursor);
  for (const name of [config.model, config.agents.default_subagent_model]) {
    assert.ok(models.has(name), "Modèle absent du catalogue " + name);
    console.log("Modèle au catalogue (exécution non testée)", name);
  }
  const registry = spawnSync("codex", ["debug", "prompt-input"], {
    cwd, windowsHide: true, encoding: "utf8", timeout: 30000, maxBuffer: 16 * 1024 * 1024,
  });
  assert.equal(registry.status, 0, "Impossible de lire le registre des rôles");
  const profiles = (await readdir(resolve(cwd, ".codex/agents")))
    .filter(name => name.endsWith(".toml")).map(name => name.slice(0, -5));
  const agency = JSON.parse(await readFile(resolve(sources, "agency-agents/manifest.json"), "utf8"));
  for (const name of Object.keys(agency.roles)) assert.ok(profiles.includes(name), "Profil manquant " + name);
  for (const name of profiles) {
    assert.ok(registry.stdout.includes(name + ": {"), "Rôle absent du registre " + name);
  }
  console.log(profiles.length + " rôles projet dans le registre");
} finally {
  clearTimeout(timeout);
  lines.close();
  server.stdin.end();
  server.kill();
}
