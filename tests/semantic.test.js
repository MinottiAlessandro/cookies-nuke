const assert = require("node:assert/strict");
const test = require("node:test");

const Semantic = require("../src/content/semantic.js");

function candidate(overrides = {}) {
  return {
    actions: ["Manage preferences", "Reject all", "Accept all cookies"],
    ariaModal: true,
    hasSensitiveInput: false,
    isFixed: true,
    role: "dialog",
    signature: "cookie-consent-banner",
    text: "We use cookies for analytics and advertising. Review your privacy choices.",
    ...overrides,
  };
}

test("classifies explicit multilingual actions", () => {
  assert.equal(Semantic.classifyActionLabel("Accept all cookies"), "accept");
  assert.equal(Semantic.classifyActionLabel("Rifiuta tutto"), "refuse");
  assert.equal(Semantic.classifyActionLabel("Alle akzeptieren"), "accept");
  assert.equal(Semantic.classifyActionLabel("Tout refuser"), "refuse");
  assert.equal(Semantic.classifyActionLabel("Manage preferences"), "preferences");
});

test("does not treat negated or unrelated labels as consent actions", () => {
  assert.equal(Semantic.classifyActionLabel("Do not accept all"), null);
  assert.equal(Semantic.classifyActionLabel("Accept invitation"), null);
  assert.equal(Semantic.classifyActionLabel("Continue"), null);
  assert.equal(Semantic.classifyActionLabel("Close"), null);
});

test("accepts a strong cookie-dialog candidate", () => {
  const result = Semantic.scoreCandidate(candidate(), "refuse");

  assert.equal(result.eligible, true);
  assert.equal(result.actionIndex, 1);
  assert.ok(result.score >= Semantic.MINIMUM_SCORE);
});

test("rejects sensitive and unrelated dialog candidates", () => {
  assert.equal(
    Semantic.scoreCandidate(candidate({ hasSensitiveInput: true }), "accept").eligible,
    false,
  );
  assert.equal(
    Semantic.scoreCandidate(
      candidate({
        actions: ["Accept"],
        signature: "newsletter-consent-login",
        text: "Accept our privacy policy to sign in.",
      }),
      "accept",
    ).eligible,
    false,
  );
  assert.equal(
    Semantic.scoreCandidate(
      candidate({
        actions: ["Accept"],
        signature: "legal-consent-dialog",
        text: "Please review the privacy policy and provide your consent.",
      }),
      "accept",
    ).eligible,
    false,
  );
  assert.equal(
    Semantic.scoreCandidate(
      candidate({
        actions: ["Accept"],
        signature: "cookie-age-gate",
        text: "This age check uses cookies.",
      }),
      "accept",
    ).eligible,
    false,
  );
});

test("requires an explicit action for the selected mode", () => {
  const result = Semantic.scoreCandidate(
    candidate({ actions: ["Cookie settings", "Accept all"] }),
    "refuse",
  );

  assert.equal(result.eligible, false);
});
