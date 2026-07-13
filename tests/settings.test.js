const assert = require("node:assert/strict");
const test = require("node:test");

const Settings = require("../src/common/settings.js");

test("semantic detection is disabled by default", () => {
  assert.deepEqual(Settings.DEFAULT_SETTINGS, {
    action: null,
    semanticDetection: false,
  });
});

test("invalid stored settings are sanitized", () => {
  assert.deepEqual(Settings.sanitizeSettings({ action: "maybe", semanticDetection: "yes" }), {
    action: null,
    semanticDetection: false,
  });
});

test("settings updates preserve valid existing values", () => {
  assert.deepEqual(
    Settings.mergeSettings(
      { action: Settings.ACTIONS.REFUSE, semanticDetection: false },
      { semanticDetection: true },
    ),
    { action: Settings.ACTIONS.REFUSE, semanticDetection: true },
  );
});

test("clicking the selected action toggles automation off", () => {
  assert.equal(Settings.toggleAction(Settings.ACTIONS.ACCEPT, Settings.ACTIONS.ACCEPT), null);
  assert.equal(Settings.toggleAction(Settings.ACTIONS.REFUSE, Settings.ACTIONS.REFUSE), null);
  assert.equal(
    Settings.toggleAction(Settings.ACTIONS.ACCEPT, Settings.ACTIONS.REFUSE),
    Settings.ACTIONS.REFUSE,
  );
});
