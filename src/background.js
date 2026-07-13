(function initializeBackground(root, factory) {
  const helpers = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = helpers;
    return;
  }

  const extensionApi = root.browser || root.chrome;
  if (extensionApi) {
    helpers.register(extensionApi);
  }
})(globalThis, function createBackgroundHelpers() {
  "use strict";

  const SUPPRESSION_KEY = "detectionSuppressions";
  const SUPPRESSION_TTL_MS = 60000;
  const POST_LOAD_GRACE_MS = 5000;

  function isWebUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch (_error) {
      return false;
    }
  }

  function cookieRemovalUrl(cookie, currentUrl) {
    const pageUrl = new URL(currentUrl);
    const protocol = cookie.secure || pageUrl.protocol === "https:" ? "https:" : "http:";
    const hostname = String(cookie.domain || pageUrl.hostname).replace(/^\./, "");
    const path = String(cookie.path || "/").startsWith("/")
      ? String(cookie.path || "/")
      : `/${cookie.path}`;

    return `${protocol}//${hostname}${path}`;
  }

  function cookieKey(cookie) {
    return [
      cookie.storeId,
      cookie.domain,
      cookie.path,
      cookie.name,
      cookie.firstPartyDomain,
      JSON.stringify(cookie.partitionKey || null),
    ].join("|");
  }

  async function findCookieStoreId(extensionApi, tabId) {
    try {
      const stores = await extensionApi.cookies.getAllCookieStores();
      return stores.find((store) => store.tabIds?.includes(tabId))?.id;
    } catch (_error) {
      return undefined;
    }
  }

  async function getCookiesForUrl(extensionApi, url, storeId) {
    const baseQuery = { url };
    if (storeId !== undefined) {
      baseQuery.storeId = storeId;
    }

    let cookies;

    try {
      cookies = await extensionApi.cookies.getAll(baseQuery);
    } catch (_error) {
      cookies = await extensionApi.cookies.getAll({
        ...baseQuery,
        firstPartyDomain: null,
      });
    }

    try {
      const partitioned = await extensionApi.cookies.getAll({
        ...baseQuery,
        partitionKey: {},
      });
      cookies.push(...partitioned);
    } catch (_error) {
      // Older browser versions do not expose partitioned cookies through this query.
    }

    return Array.from(new Map(cookies.map((cookie) => [cookieKey(cookie), cookie])).values());
  }

  async function clearCookiesForTab(extensionApi, url, tabId) {
    if (!isWebUrl(url)) {
      throw new Error("Cookies can only be cleared on an HTTP or HTTPS page.");
    }

    const storeId = await findCookieStoreId(extensionApi, tabId);
    const cookies = await getCookiesForUrl(extensionApi, url, storeId);
    let cleared = 0;
    let failed = 0;

    await Promise.all(
      cookies.map(async (cookie) => {
        const details = {
          name: cookie.name,
          url: cookieRemovalUrl(cookie, url),
        };
        if (cookie.storeId !== undefined) {
          details.storeId = cookie.storeId;
        }
        if (cookie.partitionKey !== undefined) {
          details.partitionKey = cookie.partitionKey;
        }
        if (cookie.firstPartyDomain !== undefined) {
          details.firstPartyDomain = cookie.firstPartyDomain;
        }

        try {
          const result = await extensionApi.cookies.remove(details);
          if (result) {
            cleared += 1;
          } else {
            failed += 1;
          }
        } catch (_error) {
          failed += 1;
        }
      }),
    );

    return { cleared, failed };
  }

  function suppressionStorage(extensionApi) {
    return extensionApi.storage.session || extensionApi.storage.local;
  }

  async function readSuppressions(extensionApi) {
    const stored = await suppressionStorage(extensionApi).get({ [SUPPRESSION_KEY]: {} });
    return stored[SUPPRESSION_KEY] || {};
  }

  async function writeSuppressions(extensionApi, suppressions) {
    await suppressionStorage(extensionApi).set({ [SUPPRESSION_KEY]: suppressions });
  }

  async function suppressNextDetection(extensionApi, tabId) {
    if (!Number.isInteger(tabId)) {
      return;
    }

    const suppressions = await readSuppressions(extensionApi);
    suppressions[tabId] = { expiresAt: Date.now() + SUPPRESSION_TTL_MS };
    await writeSuppressions(extensionApi, suppressions);
  }

  async function clearDetectionSuppression(extensionApi, tabId) {
    const suppressions = await readSuppressions(extensionApi);
    if (!suppressions[tabId]) {
      return;
    }

    delete suppressions[tabId];
    await writeSuppressions(extensionApi, suppressions);
  }

  async function shortenDetectionSuppression(extensionApi, tabId) {
    const suppressions = await readSuppressions(extensionApi);
    if (!suppressions[tabId]) {
      return false;
    }

    suppressions[tabId].expiresAt = Date.now() + POST_LOAD_GRACE_MS;
    await writeSuppressions(extensionApi, suppressions);
    return true;
  }

  async function isDetectionSuppressed(extensionApi, tabId) {
    if (!Number.isInteger(tabId)) {
      return false;
    }

    const suppressions = await readSuppressions(extensionApi);
    const suppression = suppressions[tabId];
    if (!suppression) {
      return false;
    }

    if (suppression.expiresAt <= Date.now()) {
      delete suppressions[tabId];
      await writeSuppressions(extensionApi, suppressions);
      return false;
    }

    return true;
  }

  function register(extensionApi) {
    extensionApi.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === "CHECK_DETECTION_SUPPRESSION") {
        isDetectionSuppressed(extensionApi, sender.tab?.id)
          .then((suppress) => sendResponse({ suppress }))
          .catch(() => sendResponse({ suppress: false }));
        return true;
      }

      if (message?.type !== "CLEAR_SITE_COOKIES") {
        return undefined;
      }

      suppressNextDetection(extensionApi, message.tabId)
        .then(() => clearCookiesForTab(extensionApi, message.url, message.tabId))
        .then((result) => sendResponse({ ok: true, ...result }))
        .catch(async (error) => {
          await clearDetectionSuppression(extensionApi, message.tabId).catch(() => {});
          sendResponse({ ok: false, error: error.message });
        });

      return true;
    });

    extensionApi.tabs.onUpdated.addListener((tabId, changeInfo) => {
      if (changeInfo.status !== "complete") {
        return;
      }

      shortenDetectionSuppression(extensionApi, tabId)
        .then((shortened) => {
          if (shortened) {
            setTimeout(
              () => clearDetectionSuppression(extensionApi, tabId).catch(() => {}),
              POST_LOAD_GRACE_MS,
            );
          }
        })
        .catch(() => {});
    });

    extensionApi.tabs.onRemoved.addListener((tabId) => {
      clearDetectionSuppression(extensionApi, tabId).catch(() => {});
    });
  }

  return {
    POST_LOAD_GRACE_MS,
    SUPPRESSION_TTL_MS,
    clearCookiesForTab,
    clearDetectionSuppression,
    cookieRemovalUrl,
    getCookiesForUrl,
    isDetectionSuppressed,
    isWebUrl,
    register,
    shortenDetectionSuppression,
    suppressNextDetection,
  };
});
