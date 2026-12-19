// Run from the repository root after editing a translation file in place.
// No network or translation service is required.
import { createHash } from "node:crypto";
import { readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const directory = "public/placard/i18n";
const manifest = "src/lib/kq-i18n/files.ts";
const check = process.argv.includes("--check");
const names = await readdir(directory);
const files = {};
const changes = [];
for (const section of ["game", "library", "social"]) {
  const prefix = "en-" + section + "-";
  const matches = names.filter(name => name.startsWith(prefix) && name.endsWith(".json"));
  if (matches.length !== 1) throw Error("Expected one English pack for " + section);
  const oldPath = join(directory, matches[0]);
  const content = await readFile(oldPath);
  const catalog = JSON.parse(content.toString("utf8"));
  if (!catalog || Array.isArray(catalog) || typeof catalog !== "object") throw Error("Invalid pack " + section);
  const hash = createHash("sha256").update(content).digest("hex").slice(0, 10);
  files[section] = prefix + hash;
  const newPath = join(directory, files[section] + ".json");
  if (oldPath !== newPath) changes.push([oldPath, newPath]);
  console.log(section, Object.keys(catalog).length, hash);
}
const next = "// Content hashes let an updated game and cached language packs coexist.\nexport const files = "
  + JSON.stringify(files, null, 2) + " as const;\n";
const current = (await readFile(manifest, "utf8")).replaceAll("\r\n", "\n");
if (check) {
  if (changes.length || current !== next) throw Error("Run node scripts/kq-language-packs.mjs to update pack names");
} else {
  for (const [from, to] of changes) await rename(from, to);
  if (current !== next) await writeFile(manifest, next);
}
