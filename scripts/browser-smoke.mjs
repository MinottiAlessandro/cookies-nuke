import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromium = process.env.CHROMIUM_BIN || "chromium";
const profile = mkdtempSync(path.join(os.tmpdir(), "cookies-nuke-browser-test-"));
let cases = 0;
const failures = [];

function runFixture(name, query, expectedResult) {
  const fixtureUrl = pathToFileURL(path.join(projectRoot, "tests", "browser", name));
  fixtureUrl.search = new URLSearchParams(query).toString();

  const result = spawnSync(
    chromium,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      `--user-data-dir=${profile}`,
      "--virtual-time-budget=15500",
      "--dump-dom",
      fixtureUrl.href,
    ],
    { encoding: "utf8" },
  );

  assert.equal(result.status, 0, result.stderr || `Chromium exited with ${result.status}`);
  cases++;
  const actual = result.stdout.match(/<body[^>]*data-result="([^"]*)"/)?.[1];
  if (actual !== expectedResult) {
    const errors = result.stdout.match(/<pre id="errors">([\s\S]*?)<\/pre>/)?.[1] || "";
    failures.push(`${name}${fixtureUrl.search} expected ${expectedResult}, got ${actual}\n${errors}`);
  }
}

try {
  runFixture("known.html", { action: "accept" }, "accept");
  runFixture("known.html", { action: "refuse" }, "refuse");
  runFixture("known.html", { action: "refuse", suppress: "1" }, "untouched");
  runFixture("semantic.html", { semantic: "1" }, "refuse");
  runFixture("semantic.html", { semantic: "0" }, "untouched");
  runFixture("detectors.html", {}, "passed");
  for (const scenario of ["shadow", "nested-shadow", "reveal", "enable", "direct", "unnamed"]) {
    runFixture("dynamic.html", { scenario }, "refuse");
  }
  runFixture("dynamic.html", { scenario: "preferences" }, "settings-refuse");
  runFixture("dynamic.html", { scenario: "ignored" }, "refuse-refuse");
  runFixture("dynamic.html", { scenario: "replace" }, "refuse-refuse");
  runFixture("dynamic.html", { scenario: "suppressed" }, "untouched");
  assert.equal(failures.length, 0, failures.join("\n"));
  console.log(`Browser smoke tests passed (${cases} cases).`);
} finally {
  rmSync(profile, { force: true, recursive: true });
}
