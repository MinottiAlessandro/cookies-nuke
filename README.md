# Cookies Nuke

Cookies Nuke is a dependency-free Manifest V3 browser extension for Chromium and Firefox. It automatically accepts or refuses supported cookie consent banners according to one stored preference and can clear cookies applicable to the current website.

## Behavior

- **Accept** selects automatic acceptance and immediately scans the active page. Clicking it again disables automatic handling.
- **Refuse** selects automatic refusal and immediately scans the active page. Clicking it again disables automatic handling.
- **Semantic detection** enables the conservative fallback for unknown banners. It is off by default. If a banner stays open, enable this alongside Accept or Refuse to try the fallback on the active page.
- **Clear cookies** removes cookies applicable to the active URL and reloads the tab. Automatic handling stays suspended for that reloaded document so a new consent choice is not made immediately. It does not clear local storage, IndexedDB, service workers, cache, or cookies belonging only to unrelated embedded sites.

No automatic action is selected on first install. Settings are kept in browser-local extension storage.

## Detection procedure

The content script starts at `document_start` in HTTP and HTTPS frames. It scans periodically for the first 12 seconds and watches the document and discovered open shadow roots for relevant changes. This covers banners that appear later, become visible, or enable their buttons after loading.

1. Known adapters search for vendor containers in one pass and look for the selected action inside them.
2. With semantic detection enabled, the extension also looks for explicit multilingual choices and checks their enclosing dialog or banner for consent language. This can identify a fixed or sticky banner even when it lacks a recognizable class or ID.
3. The semantic detector skips conflicting labels, sensitive forms, and unrelated prompts such as logins and checkouts. It treats choices like “Accept only necessary cookies” as refusal and leaves ambiguous controls such as “Close” alone.
4. Direct actions take priority. For Refuse, a known adapter may open its preferences panel to look for an explicit refuse-all action. The extension leaves unknown purpose and vendor toggles unchanged.
5. After clicking, the extension checks whether the banner disappeared. It can retry the same choice if the page replaced the banner or ignored the click. Attempts are bounded to prevent loops.

The built-in adapters currently cover OneTrust, Cookiebot, Didomi, Usercentrics, Quantcast Choice, iubenda, Axeptio, Osano, CookieYes, Google Funding Choices, Shopify, HubSpot, Osano Cookie Consent, vanilla-cookieconsent, Complianz, Klaro, tarteaucitron.js, Termly, Cookie Notice, GDPR Cookie Compliance, Borlabs Cookie, TrustArc, and Sourcepoint.

## Build and test

Requirements: Node.js 18 or newer. There are no package dependencies.

```sh
npm test
npm run build
npm run test:browser
```

The browser smoke test uses `CHROMIUM_BIN` or `chromium`. Local fixtures cover vendor selectors, multilingual actions, unrelated prompts, delayed and replaced banners, open shadow roots, click limits, and post-clear suppression.

Generated extensions are written to:

- `dist/chromium`
- `dist/firefox`

For Chromium, open `chrome://extensions`, enable developer mode, choose **Load unpacked**, and select `dist/chromium`.

For Firefox, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist/firefox/manifest.json`.

## Adding an adapter

Add a definition to `src/content/adapters.js` with a unique id, a narrow consent-surface root, and explicit accept/refuse selectors. Preference selectors are optional and are used only for refusal. Avoid positional selectors, generated class names, and unscoped text matching. Add a fixture or regression assertion before broadening a selector.

## Limits

No extension can reliably handle every website. Closed shadow roots, restricted browser pages, inaccessible documents, canvas-rendered controls, and novel multi-step flows may remain unsupported. The engine intentionally leaves uncertain dialogs untouched instead of risking an unrelated click.

Broad HTTP and HTTPS host access is required to detect banners and use the cookies API across websites. The extension contains no remote code and makes no network requests of its own.
