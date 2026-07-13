(function initializePopup(root) {
  "use strict";

  const extensionApi = root.browser || root.chrome;
  const Settings = root.CookieNukeSettings;
  const acceptButton = document.querySelector("#accept-button");
  const refuseButton = document.querySelector("#refuse-button");
  const clearButton = document.querySelector("#clear-button");
  const semanticToggle = document.querySelector("#semantic-toggle");
  const modeStatus = document.querySelector("#mode-status");
  const resultStatus = document.querySelector("#result-status");
  let currentSettings = Settings.DEFAULT_SETTINGS;

  function isWebUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (_error) {
      return false;
    }
  }

  async function activeTab() {
    const tabs = await extensionApi.tabs.query({ active: true, currentWindow: true });
    return tabs[0] || null;
  }

  function render() {
    const isAccept = currentSettings.action === Settings.ACTIONS.ACCEPT;
    const isRefuse = currentSettings.action === Settings.ACTIONS.REFUSE;
    acceptButton.setAttribute("aria-pressed", String(isAccept));
    refuseButton.setAttribute("aria-pressed", String(isRefuse));
    semanticToggle.checked = currentSettings.semanticDetection;
    modeStatus.textContent = isAccept
      ? "Accepting consent automatically"
      : isRefuse
        ? "Refusing consent automatically"
        : "Automatic action is off";
  }

  async function saveSettings(update) {
    currentSettings = Settings.mergeSettings(currentSettings, update);
    await extensionApi.storage.local.set(currentSettings);
    render();
  }

  async function runOnActiveTab() {
    const tab = await activeTab();
    if (!tab?.id || !isWebUrl(tab.url)) {
      return;
    }

    try {
      await extensionApi.tabs.sendMessage(tab.id, {
        type: "RUN_DETECTION",
        settings: currentSettings,
      });
    } catch (_error) {
      // Restricted browser pages do not have a content script.
    }
  }

  async function chooseAction(action) {
    resultStatus.textContent = "";
    await saveSettings({ action: Settings.toggleAction(currentSettings.action, action) });
    await runOnActiveTab();
  }

  acceptButton.addEventListener("click", () => chooseAction(Settings.ACTIONS.ACCEPT));
  refuseButton.addEventListener("click", () => chooseAction(Settings.ACTIONS.REFUSE));

  semanticToggle.addEventListener("change", async () => {
    await saveSettings({ semanticDetection: semanticToggle.checked });
    await runOnActiveTab();
  });

  clearButton.addEventListener("click", async () => {
    clearButton.disabled = true;
    resultStatus.textContent = "Clearing cookies...";

    try {
      const tab = await activeTab();
      if (!tab?.id || !isWebUrl(tab.url)) {
        throw new Error("Open a website to clear its cookies.");
      }

      try {
        await extensionApi.tabs.sendMessage(tab.id, { type: "SUSPEND_DETECTION" });
      } catch (_error) {
        // Restricted pages do not have a content script to suspend.
      }

      const response = await extensionApi.runtime.sendMessage({
        type: "CLEAR_SITE_COOKIES",
        tabId: tab.id,
        url: tab.url,
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Cookies could not be cleared.");
      }

      resultStatus.textContent =
        response.failed > 0
          ? `Cleared ${response.cleared}; ${response.failed} failed`
          : `Cleared ${response.cleared} ${response.cleared === 1 ? "cookie" : "cookies"}`;
      setTimeout(() => extensionApi.tabs.reload(tab.id), 450);
    } catch (error) {
      resultStatus.textContent = error.message;
      clearButton.disabled = false;
      await runOnActiveTab();
    }
  });

  extensionApi.storage.local
    .get(Settings.DEFAULT_SETTINGS)
    .then(async (stored) => {
      currentSettings = Settings.sanitizeSettings(stored);
      render();

      const tab = await activeTab();
      clearButton.disabled = !isWebUrl(tab?.url);
    })
    .catch(() => {
      currentSettings = Settings.DEFAULT_SETTINGS;
      render();
    });
})(globalThis);
