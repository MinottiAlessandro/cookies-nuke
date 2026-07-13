const assert = require("node:assert/strict");
const test = require("node:test");

const Background = require("../src/background.js");

test("recognizes only HTTP and HTTPS pages", () => {
  assert.equal(Background.isWebUrl("https://example.com/path"), true);
  assert.equal(Background.isWebUrl("http://localhost:8080"), true);
  assert.equal(Background.isWebUrl("about:addons"), false);
  assert.equal(Background.isWebUrl("chrome://extensions"), false);
});

test("builds removal URLs from cookie scope", () => {
  assert.equal(
    Background.cookieRemovalUrl(
      { domain: ".example.com", path: "/account", secure: true },
      "https://shop.example.com/cart",
    ),
    "https://example.com/account",
  );
});

test("clears applicable unpartitioned and partitioned cookies", async () => {
  const removed = [];
  let queryCount = 0;
  const extensionApi = {
    cookies: {
      getAllCookieStores: async () => [{ id: "store-1", tabIds: [7] }],
      getAll: async (query) => {
        queryCount += 1;
        if (query.partitionKey) {
          return [
            {
            domain: "example.com",
            firstPartyDomain: "www.example.com",
            name: "partitioned",
              partitionKey: query.partitionKey,
              path: "/",
              secure: true,
              storeId: "store-1",
            },
          ];
        }
        return [
          {
            domain: ".example.com",
            name: "session",
            path: "/",
            secure: true,
            storeId: "store-1",
          },
        ];
      },
      remove: async (details) => {
        removed.push(details);
        return details;
      },
    },
  };

  const result = await Background.clearCookiesForTab(
    extensionApi,
    "https://www.example.com/page",
    7,
  );

  assert.deepEqual(result, { cleared: 2, failed: 0 });
  assert.equal(queryCount, 2);
  assert.equal(removed.length, 2);
  assert.ok(removed.every((details) => details.storeId === "store-1"));
  assert.ok(removed.some((details) => details.partitionKey));
  assert.ok(removed.some((details) => details.firstPartyDomain === "www.example.com"));
});

test("stores and clears one-navigation detection suppression by tab", async () => {
  const state = {};
  const storageArea = {
    async get(defaults) {
      return { ...defaults, ...state };
    },
    async set(update) {
      Object.assign(state, update);
    },
  };
  const extensionApi = {
    storage: { local: storageArea, session: storageArea },
  };

  assert.equal(await Background.isDetectionSuppressed(extensionApi, 19), false);
  await Background.suppressNextDetection(extensionApi, 19);
  assert.equal(await Background.isDetectionSuppressed(extensionApi, 19), true);

  const originalExpiry = state.detectionSuppressions[19].expiresAt;
  assert.equal(await Background.shortenDetectionSuppression(extensionApi, 19), true);
  assert.ok(state.detectionSuppressions[19].expiresAt < originalExpiry);

  await Background.clearDetectionSuppression(extensionApi, 19);
  assert.equal(await Background.isDetectionSuppressed(extensionApi, 19), false);
});
