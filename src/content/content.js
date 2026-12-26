(function startCookieNuke(root) {
  "use strict";

  const extensionApi = root.browser || root.chrome;
  const Settings = root.CookieNukeSettings;
  const Dom = root.CookieNukeDom;
  const Adapters = root.CookieNukeAdapters;
  const Semantic = root.CookieNukeSemantic;

  if (!extensionApi || !Settings || !Dom || !Adapters || !Semantic) {
    return;
  }

  const RESCAN_DELAYS = [0, 250, 750, 1500, 3000, 6000, 12000];
  const MAX_FINAL_ATTEMPTS = 2;
  const OBSERVER_OPTIONS = {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: [
      "class", "id", "style", "hidden", "inert", "open", "disabled", "role",
      "aria-disabled", "aria-hidden", "aria-modal", "aria-label", "aria-labelledby",
      "data-action", "data-axeptio-action", "data-cky-tag", "data-cli_action",
      "data-id", "data-role", "data-testid", "data-tid", "value",
    ],
  };
  let settings = Settings.DEFAULT_SETTINGS;
  let observer = null;
  let observedRoots = new WeakSet();
  let scheduledScan = null;
  let periodicTimers = [];
  let openedAdapters = new Set();
  let clickAttempts = new Map();
  let confirmationTimer = null;
  let handled = false;
  let suspended = false;
  let lastUrl = location.href;

  function clearTimers() {
    clearTimeout(confirmationTimer);
    confirmationTimer = null;
    if (scheduledScan !== null) {
      clearTimeout(scheduledScan);
      scheduledScan = null;
    }
    for (const timer of periodicTimers) {
      clearTimeout(timer);
    }
    periodicTimers = [];
  }

  function stopWatching() {
    observer?.disconnect();
    observer = null;
    observedRoots = new WeakSet();
    clearTimers();
  }

  function resetPageState() {
    handled = false;
    openedAdapters = new Set();
    clickAttempts = new Map();
    lastUrl = location.href;
  }

  function actionFingerprint(action) {
    return [action.adapterId, action.kind, action.selector, Dom.accessibleName(action.element)].join(":");
  }

  function confirmAction(consentRoot, fingerprint) {
    confirmationTimer = null;
    if (consentRoot.isConnected && Dom.isSurfaceVisible(consentRoot)) {
      scheduleScan(100);
      return;
    }

    // Frameworks sometimes replace the entire banner while attaching handlers.
    // Only retry the same choice, under the original attempt limit.
    const replacement = findAction();
    if (replacement && actionFingerprint(replacement) === fingerprint) {
      performAction(replacement);
      return;
    }

    handled = true;
    clearTimers();
  }

  function performAction(action) {
    const fingerprint = actionFingerprint(action);
    const attemptCount = clickAttempts.get(fingerprint) || 0;

    if (action.kind !== "preferences" && attemptCount >= MAX_FINAL_ATTEMPTS) {
      return;
    }

    if (!Dom.safeClick(action.element)) {
      return;
    }

    clickAttempts.set(fingerprint, attemptCount + 1);

    if (action.kind === "preferences") {
      openedAdapters.add(action.adapterId);
      scheduleScan(300);
      return;
    }

    confirmationTimer = setTimeout(() => confirmAction(action.root, fingerprint), 900);
  }

  function findAction() {
    const roots = Dom.collectOpenRoots(document);
    for (const tree of roots) {
      if (!observedRoots.has(tree)) {
        observer.observe(tree, OBSERVER_OPTIONS);
        observedRoots.add(tree);
      }
    }

    const action = Adapters.findAction(roots, settings.action, openedAdapters);
    if (settings.semanticDetection && (!action || action.kind === "preferences")) {
      return Semantic.findAction(roots, settings.action) || action;
    }
    return action;
  }

  function canScan() {
    return settings.action && !suspended && !handled && confirmationTimer === null;
  }

  function scan() {
    scheduledScan = null;
    if (!canScan()) {
      return;
    }

    if (location.href !== lastUrl) {
      beginDetection();
      return;
    }

    const action = findAction();
    if (action) {
      performAction(action);
    }
  }

  function scheduleScan(delay = 50) {
    if (!canScan() || scheduledScan !== null) {
      return;
    }

    scheduledScan = setTimeout(scan, delay);
  }

  function observePage() {
    const selector = settings.semanticDetection
      ? Adapters.ROOT_SELECTOR + ", " + Semantic.CANDIDATE_SELECTOR
      : Adapters.ROOT_SELECTOR;

    function isSemanticAction(element) {
      return (
        settings.semanticDetection &&
        element?.matches(Semantic.INTERACTIVE_SELECTOR) &&
        Semantic.classifyActionLabel(Dom.accessibleName(element))
      );
    }

    function relevantChange(mutation) {
      const { target } = mutation;
      const element = target.nodeType === 1 ? target : target.host || target.parentElement;
      // An existing banner may gain text, finish loading its controls, or become visible.
      if (Dom.closestAcrossRoots(element, selector) || isSemanticAction(element)) {
        return true;
      }
      if (mutation.type === "attributes") {
        return (
          element !== document.body &&
          element !== document.documentElement &&
          (element.shadowRoot || element.querySelector(selector))
        );
      }
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) {
          continue;
        }
        if (
          node.shadowRoot ||
          node.matches(selector) ||
          node.querySelector(selector) ||
          isSemanticAction(node) ||
          Dom.looksRelevantNode(node)
        ) {
          return true;
        }
      }
      return false;
    }

    observer = new MutationObserver((mutations) => {
      if (location.href !== lastUrl) {
        beginDetection();
        return;
      }

      if (canScan() && scheduledScan === null && mutations.some(relevantChange)) {
        scheduleScan(60);
      }
    });
  }

  function beginDetection() {
    stopWatching();
    resetPageState();

    if (!settings.action || suspended) {
      return;
    }

    observePage();
    periodicTimers = RESCAN_DELAYS.map((delay) =>
      setTimeout(() => scheduleScan(0), delay),
    );
  }

  function applyStoredSettings(stored) {
    const nextSettings = Settings.sanitizeSettings(stored);
    const changed =
      nextSettings.action !== settings.action ||
      nextSettings.semanticDetection !== settings.semanticDetection;
    settings = nextSettings;

    if (changed) {
      beginDetection();
    }
  }

  extensionApi.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    applyStoredSettings({
      action: changes.action ? changes.action.newValue : settings.action,
      semanticDetection: changes.semanticDetection
        ? changes.semanticDetection.newValue
        : settings.semanticDetection,
    });
  });

  extensionApi.runtime.onMessage.addListener((message) => {
    if (message?.type === "SUSPEND_DETECTION") {
      suspended = true;
      stopWatching();
      return undefined;
    }

    if (message?.type !== "RUN_DETECTION") {
      return undefined;
    }

    suspended = false;
    if (message.settings) {
      settings = Settings.sanitizeSettings(message.settings);
    }
    beginDetection();
    return undefined;
  });

  addEventListener("pageshow", (event) => {
    if (event.persisted) {
      beginDetection();
    } else {
      scheduleScan(0);
    }
  });
  addEventListener("popstate", beginDetection);
  addEventListener("hashchange", beginDetection);

  async function checkDetectionSuppression() {
    if (typeof extensionApi.runtime.sendMessage !== "function") {
      return false;
    }

    try {
      const response = await extensionApi.runtime.sendMessage({
        type: "CHECK_DETECTION_SUPPRESSION",
      });
      return response?.suppress === true;
    } catch (_error) {
      return false;
    }
  }

  Promise.all([
    extensionApi.storage.local.get(Settings.DEFAULT_SETTINGS),
    checkDetectionSuppression(),
  ])
    .then(([stored, shouldSuppress]) => {
      settings = Settings.sanitizeSettings(stored);
      suspended = shouldSuppress;
      beginDetection();
    })
    .catch(() => {
      settings = Settings.DEFAULT_SETTINGS;
    });
})(globalThis);
