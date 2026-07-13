const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function manifest(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "manifests", `${name}.json`), "utf8"),
  );
}

test("browser manifests expose the same behavior and minimum permissions", () => {
  const chromium = manifest("chromium");
  const firefox = manifest("firefox");

  for (const current of [chromium, firefox]) {
    assert.equal(current.manifest_version, 3);
    assert.equal(current.version, "1.0.0");
    assert.deepEqual(current.permissions.sort(), ["cookies", "storage"]);
    assert.deepEqual(current.host_permissions, ["http://*/*", "https://*/*"]);
    assert.equal(current.content_scripts[0].all_frames, true);
    assert.equal(current.content_scripts[0].run_at, "document_start");
  }

  assert.equal(chromium.background.service_worker, "background.js");
  assert.deepEqual(firefox.background.scripts, ["background.js"]);
  assert.deepEqual(
    firefox.browser_specific_settings.gecko.data_collection_permissions.required,
    ["none"],
  );
});
