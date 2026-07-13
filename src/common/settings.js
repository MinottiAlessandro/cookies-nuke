(function initializeSettings(root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CookieNukeSettings = api;
  }
})(globalThis, function createSettingsApi() {
  "use strict";

  const ACTIONS = Object.freeze({
    ACCEPT: "accept",
    REFUSE: "refuse",
  });

  const DEFAULT_SETTINGS = Object.freeze({
    action: null,
    semanticDetection: false,
  });

  function sanitizeSettings(value) {
    const candidate = value && typeof value === "object" ? value : {};
    const validAction = Object.values(ACTIONS).includes(candidate.action);

    return {
      action: validAction ? candidate.action : DEFAULT_SETTINGS.action,
      semanticDetection:
        typeof candidate.semanticDetection === "boolean"
          ? candidate.semanticDetection
          : DEFAULT_SETTINGS.semanticDetection,
    };
  }

  function mergeSettings(current, update) {
    return sanitizeSettings({ ...sanitizeSettings(current), ...update });
  }

  function toggleAction(currentAction, requestedAction) {
    if (!Object.values(ACTIONS).includes(requestedAction)) {
      return DEFAULT_SETTINGS.action;
    }

    return currentAction === requestedAction ? DEFAULT_SETTINGS.action : requestedAction;
  }

  return {
    ACTIONS,
    DEFAULT_SETTINGS,
    mergeSettings,
    sanitizeSettings,
    toggleAction,
  };
});
