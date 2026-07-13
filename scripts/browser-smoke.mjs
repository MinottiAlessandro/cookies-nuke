import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromium = process.env.CHROMIUM_BIN || "chromium";
const profile = mkdtempSync(path.join(os.tmpdir(), "cookies-nuke-browser-test-"));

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
      "--virtual-time-budget=2500",
      "--dump-dom",
      fixtureUrl.href,
    ],
    { encoding: "utf8" },
  );

  assert.equal(result.status, 0, result.stderr || `Chromium exited with ${result.status}`);
  assert.match(
    result.stdout,
    new RegExp(`data-result=["']${expectedResult}["']`),
    `${name} did not produce ${expectedResult}`,
  );
}

try {
  runFixture("known.html", { action: "accept" }, "accept");
  runFixture("known.html", { action: "refuse" }, "refuse");
  runFixture("known.html", { action: "refuse", suppress: "1" }, "untouched");
  runFixture("semantic.html", { semantic: "1" }, "refuse");
  runFixture("semantic.html", { semantic: "0" }, "untouched");
  console.log("Browser smoke tests passed (5 cases).");
} finally {
  rmSync(profile, { force: true, recursive: true });
}
