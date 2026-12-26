(function initializeAdapters(root, factory) {
  const api = factory(
    typeof module === "object" && module.exports ? require("./dom.js") : root.CookieNukeDom,
  );

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CookieNukeAdapters = api;
  }
})(globalThis, function createAdaptersApi(Dom) {
  "use strict";

  const ADAPTERS = Object.freeze([
    {
      id: "onetrust",
      name: "OneTrust",
      roots: ["#onetrust-banner-sdk", "#onetrust-pc-sdk"],
      accept: ["#onetrust-accept-btn-handler"],
      refuse: ["#onetrust-reject-all-handler", ".ot-pc-refuse-all-handler"],
      preferences: ["#onetrust-pc-btn-handler"],
    },
    {
      id: "cookiebot",
      name: "Cookiebot",
      roots: ["#CybotCookiebotDialog"],
      accept: ["#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll"],
      refuse: [
        "#CybotCookiebotDialogBodyButtonDecline",
        "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
      ],
      preferences: ["#CybotCookiebotDialogBodyLevelButtonCustomize"],
    },
    {
      id: "didomi",
      name: "Didomi",
      roots: ["#didomi-host", "#didomi-popup", ".didomi-popup-container"],
      accept: ["#didomi-notice-agree-button", "[data-testid='notice-agree-button']"],
      refuse: [
        "#didomi-notice-disagree-button",
        "[data-testid='notice-disagree-button']",
        ".didomi-continue-without-agreeing",
      ],
      preferences: ["#didomi-notice-learn-more-button", "[data-testid='notice-learn-more-button']"],
    },
    {
      id: "usercentrics",
      name: "Usercentrics",
      roots: ["#usercentrics-root", "[data-testid='uc-default-wall']"],
      accept: ["[data-testid='uc-accept-all-button']", "button[data-action='onAcceptAll']"],
      refuse: ["[data-testid='uc-deny-all-button']", "button[data-action='onDenyAll']"],
      preferences: ["[data-testid='uc-customize-button']"],
    },
    {
      id: "quantcast",
      name: "Quantcast Choice",
      roots: ["#qc-cmp2-container", ".qc-cmp2-container"],
      accept: ["[data-testid='qc-cmp2-ui-button-accept-all']"],
      refuse: ["[data-testid='qc-cmp2-ui-button-reject-all']"],
      preferences: ["[data-testid='qc-cmp2-ui-button-more-options']"],
    },
    {
      id: "iubenda",
      name: "iubenda",
      roots: [".iubenda-cs-container", "#iubenda-cs-banner"],
      accept: [".iubenda-cs-accept-btn"],
      refuse: [".iubenda-cs-reject-btn"],
      preferences: [".iubenda-cs-customize-btn"],
    },
    {
      id: "axeptio",
      name: "Axeptio",
      roots: ["#axeptio_overlay", "#axeptio_widget"],
      accept: ["[data-axeptio-action='acceptAll']"],
      refuse: ["[data-axeptio-action='rejectAll']"],
      preferences: ["[data-axeptio-action='showConsent']"],
    },
    {
      id: "osano",
      name: "Osano",
      roots: [".osano-cm-window", ".osano-cm-dialog"],
      accept: [".osano-cm-accept-all"],
      refuse: [".osano-cm-denyAll", ".osano-cm-deny-all"],
      preferences: [".osano-cm-manage"],
    },
    {
      id: "cookieyes",
      name: "CookieYes",
      roots: [".cky-consent-container", ".cky-modal"],
      accept: [".cky-btn-accept", "[data-cky-tag='accept-button']"],
      refuse: [".cky-btn-reject", "[data-cky-tag='reject-button']"],
      preferences: [".cky-btn-customize", "[data-cky-tag='settings-button']"],
    },
    {
      id: "funding-choices",
      name: "Google Funding Choices",
      roots: [".fc-consent-root"],
      accept: [".fc-cta-consent"],
      refuse: [".fc-cta-do-not-consent"],
    },
    {
      id: "shopify",
      name: "Shopify",
      roots: ["#shopify-pc__banner"],
      accept: ["#shopify-pc__banner__btn-accept"],
      refuse: ["#shopify-pc__banner__btn-decline"],
    },
    {
      id: "hubspot",
      name: "HubSpot",
      roots: ["#hs-eu-cookie-confirmation"],
      accept: ["#hs-eu-confirmation-button"],
      refuse: ["#hs-eu-decline-button"],
    },
    {
      id: "osano-cookieconsent",
      name: "Osano Cookie Consent",
      roots: [".cc-window"],
      accept: [".cc-allow"],
      refuse: [".cc-deny"],
    },
    {
      id: "vanilla-cookieconsent",
      name: "vanilla-cookieconsent",
      roots: ["#cc-main"],
      accept: [".cm__btn[data-role='all']", ".pm__btn[data-role='all']"],
      refuse: [".cm__btn[data-role='necessary']", ".pm__btn[data-role='necessary']"],
    },
    {
      id: "complianz",
      name: "Complianz",
      roots: [".cmplz-cookiebanner", "#cmplz-cookiebanner-container"],
      accept: [".cmplz-accept"],
      refuse: [".cmplz-deny"],
      preferences: [".cmplz-view-preferences"],
    },
    {
      id: "klaro",
      name: "Klaro",
      roots: [".klaro .cookie-notice", ".klaro .cookie-modal"],
      accept: [".cm-btn-accept-all"],
      refuse: [".cm-btn-decline"],
      preferences: [".cm-link.cn-learn-more"],
    },
    {
      id: "tarteaucitron",
      name: "tarteaucitron.js",
      roots: ["#tarteaucitronRoot", "#tarteaucitronAlertBig"],
      accept: ["#tarteaucitronAllAllowed"],
      refuse: ["#tarteaucitronAllDenied", "#tarteaucitronAllDenied2"],
      preferences: ["#tarteaucitronPersonalize2"],
    },
    {
      id: "termly",
      name: "Termly",
      roots: ["#termly-code-snippet-support", "[data-id='termly-banner']"],
      accept: ["[data-tid='banner-accept']"],
      refuse: ["[data-tid='banner-decline']"],
      preferences: ["[data-tid='banner-preferences']"],
    },
    {
      id: "cookie-notice",
      name: "Cookie Notice",
      roots: ["#cookie-notice", "#cookie-law-info-bar"],
      accept: ["#cn-accept-cookie", "[data-cli_action='accept']"],
      refuse: ["#cn-refuse-cookie", "[data-cli_action='reject']"],
      preferences: [".cli_settings_button"],
    },
    {
      id: "moove",
      name: "GDPR Cookie Compliance",
      roots: ["#moove_gdpr_cookie_info_bar", "#moove_gdpr_cookie_modal"],
      accept: [".moove-gdpr-infobar-allow-all"],
      refuse: [".moove-gdpr-infobar-reject-btn", ".moove-gdpr-modal-reject-all"],
      preferences: [".change-settings-button"],
    },
    {
      id: "borlabs",
      name: "Borlabs Cookie",
      roots: ["#BorlabsCookieBox", "#BorlabsCookieBoxWidget"],
      accept: [".borlabs-cookie-accept-all", "._brlbs-btn-accept-all"],
      refuse: [".borlabs-cookie-accept-only-essential", "._brlbs-btn-accept-only-essential"],
      preferences: [".borlabs-cookie-preference", "._brlbs-btn-switch-to-preference"],
    },
    {
      id: "trustarc",
      name: "TrustArc",
      roots: ["#truste-consent-track", "#trustarc-banner-overlay"],
      accept: ["#truste-consent-button", ".trustarc-agree-btn"],
      refuse: [".declineAllButton", "#truste-consent-required"],
      preferences: ["#truste-show-consent", ".trustarc-settings-btn"],
    },
    {
      id: "sourcepoint",
      name: "Sourcepoint",
      roots: ["[id^='sp_message_container_']", ".sp_message_container"],
      accept: [
        ".sp_choice_type_ACCEPT_ALL",
        ".sp_choice_type_11",
        "[data-testid='accept-all']",
      ],
      refuse: [
        ".sp_choice_type_REJECT_ALL",
        ".sp_choice_type_13",
        "[data-testid='reject-all']",
      ],
      preferences: ["[data-testid='manage-preferences']"],
    },
  ]);

  const ROOT_SELECTOR = ADAPTERS.flatMap((adapter) => adapter.roots).join(", ");

  function validateAdapters(adapters = ADAPTERS) {
    const ids = new Set();
    const errors = [];

    for (const adapter of adapters) {
      if (!adapter.id || ids.has(adapter.id)) {
        errors.push(`Adapter id is missing or duplicated: ${adapter.id || "<missing>"}`);
      }
      ids.add(adapter.id);

      for (const key of ["roots", "accept", "refuse"]) {
        if (!Array.isArray(adapter[key]) || adapter[key].length === 0) {
          errors.push(`${adapter.id}.${key} must contain at least one selector`);
        }
      }
    }

    return errors;
  }

  function findAction(context, mode, openedAdapters = new Set()) {
    // Search the page once. Keep adapter priority, but prefer any direct action
    // over opening a settings panel.
    const candidates = Dom.queryAcrossRoots(context, ROOT_SELECTOR);
    if (!candidates.length) {
      return null;
    }

    let fallback = null;
    for (const adapter of ADAPTERS) {
      const consentRoots = candidates.filter((element) => element.matches(adapter.roots.join(", ")));

      for (const consentRoot of consentRoots) {
        const actionSelectors = mode === "accept" ? adapter.accept : adapter.refuse;
        const action = Dom.findFirstClickable(consentRoot, actionSelectors);

        if (action) {
          return {
            adapterId: adapter.id,
            adapterName: adapter.name,
            element: action,
            kind: mode,
            root: consentRoot,
            selector: actionSelectors.find((selector) => action.matches?.(selector)) || actionSelectors[0],
          };
        }
      }

      if (fallback || mode !== "refuse" || openedAdapters.has(adapter.id) || !adapter.preferences) {
        continue;
      }

      for (const consentRoot of consentRoots) {
        const preferences = Dom.findFirstClickable(consentRoot, adapter.preferences);
        if (preferences) {
          fallback = {
            adapterId: adapter.id,
            adapterName: adapter.name,
            element: preferences,
            kind: "preferences",
            root: consentRoot,
            selector:
              adapter.preferences.find((selector) => preferences.matches?.(selector)) ||
              adapter.preferences[0],
          };
          break;
        }
      }
    }

    return fallback;
  }

  return {
    ADAPTERS,
    ROOT_SELECTOR,
    findAction,
    validateAdapters,
  };
});
