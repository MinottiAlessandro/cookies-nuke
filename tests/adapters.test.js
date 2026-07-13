const assert = require("node:assert/strict");
const test = require("node:test");

const Adapters = require("../src/content/adapters.js");

test("all known CMP adapters have valid selectors and unique ids", () => {
  assert.deepEqual(Adapters.validateAdapters(), []);
  assert.ok(Adapters.ADAPTERS.length >= 15);
});

test("core CMP families are explicitly supported", () => {
  const ids = new Set(Adapters.ADAPTERS.map((adapter) => adapter.id));

  for (const id of ["onetrust", "cookiebot", "didomi", "usercentrics", "quantcast"]) {
    assert.ok(ids.has(id), `Missing adapter: ${id}`);
  }
});
