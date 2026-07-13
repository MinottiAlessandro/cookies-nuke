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
  let settings = Settings.DEFAULT_SETTINGS;
  let observer = null;
  let scheduledScan = null;
  let periodicTimers = [];
  let openedAdapters = new Set();
  let clickAttempts = new Map();
  let pendingConfirmation = null;
  let handled = false;
  let suspended = false;
  let lastUrl = location.href;

  function clearTimers() {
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
    clearTimers();
  }

  function resetPageState() {
    handled = false;
    pendingConfirmation = null;
    openedAdapters = new Set();
    clickAttempts = new Map();
    lastUrl = location.href;
  }

  function actionFingerprint(action) {
    return [action.adapterId, action.kind, action.selector, Dom.accessibleName(action.element)].join(":");
  }

  function completeHandling() {
    handled = true;
    pendingConfirmation = null;
    clearTimers();
  }

  function confirmAction() {
    if (!pendingConfirmation) {
      return;
    }

    const { root: consentRoot } = pendingConfirmation;
    if (!consentRoot?.isConnected || !Dom.isSurfaceVisible(consentRoot)) {
      completeHandling();
      return;
    }

    pendingConfirmation = null;
    scheduleScan(100);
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

    pendingConfirmation = {
      root: action.root,
      startedAt: Date.now(),
    };
    setTimeout(confirmAction, 900);
  }

  function scan() {
    scheduledScan = null;

    if (!settings.action || handled || pendingConfirmation) {
      return;
    }

    if (location.href !== lastUrl) {
      resetPageState();
    }

    const knownAction = Adapters.findAction(document, settings.action, openedAdapters);
    if (knownAction) {
      performAction(knownAction);
      return;
    }

    if (settings.semanticDetection) {
      const semanticAction = Semantic.findAction(document, settings.action);
      if (semanticAction) {
        performAction(semanticAction);
      }
    }
  }

  function scheduleScan(delay = 50) {
    if (!settings.action || handled || scheduledScan !== null) {
      return;
    }

    scheduledScan = setTimeout(scan, delay);
  }

  function observePage() {
    observer?.disconnect();
    observer = new MutationObserver((mutations) => {
      if (location.href !== lastUrl) {
        resetPageState();
        scheduleScan(0);
        return;
      }

      if (
        !handled &&
        mutations.some((mutation) =>
          Array.from(mutation.addedNodes).some((node) => Dom.looksRelevantNode(node)),
        )
      ) {
        scheduleScan(60);
      }
    });

    observer.observe(document, { childList: true, subtree: true });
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

  addEventListener("pageshow", () => beginDetection());
  addEventListener("popstate", () => {
    resetPageState();
    scheduleScan(0);
  });
  addEventListener("hashchange", () => {
    resetPageState();
    scheduleScan(0);
  });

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
