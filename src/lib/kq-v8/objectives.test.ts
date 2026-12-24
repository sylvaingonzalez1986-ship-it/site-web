import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("rejoue les onze preuves de progression avec les véritables dépôts du moteur", () => {
  const result = spawnSync(process.execPath, ["--test", resolve(process.cwd(), "src/lib/kq-v8/tests-objectives.mjs")], {
    encoding: "utf8", timeout: 10_000, env: {...process.env,KQ_BUDDIE_SIGNATURE_FIRST_DAY:"2026-12-23"},
  });
  expect(result.error).toBeUndefined();
  expect(result.status, result.stdout + result.stderr).toBe(0);
  expect(result.stdout).toMatch(/(?:pass 11|# pass 11)/);
});
