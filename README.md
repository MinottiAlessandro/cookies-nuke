# Cookies Nuke

Cookies Nuke is a dependency-free Manifest V3 browser extension for Chromium and Firefox. It automatically accepts or refuses supported cookie consent banners according to one stored preference and can clear cookies applicable to the current website.

## Behavior

- **Accept** selects automatic acceptance and immediately scans the active page. Clicking it again disables automatic handling.
- **Refuse** selects automatic refusal and immediately scans the active page. Clicking it again disables automatic handling.
- **Semantic detection** enables the conservative fallback for unknown banners. It is off by default.
- **Clear cookies** removes cookies applicable to the active URL and reloads the tab. Automatic handling stays suspended for that reloaded document so a new consent choice is not made immediately. It does not clear local storage, IndexedDB, service workers, cache, or cookies belonging only to unrelated embedded sites.

No automatic action is selected on first install. Settings are kept in browser-local extension storage.

## Detection procedure

The content script starts at `document_start` in HTTP and HTTPS frames. It performs short scheduled scans for asynchronously loaded CMPs and observes relevant DOM additions for delayed banners and single-page applications.

1. Known CMP adapters search stable vendor roots and action selectors, including open shadow roots.
2. Direct accept or refuse actions are preferred.
3. A known adapter may open its preferences panel to find the vendor's explicit refuse-all action.
4. When enabled, semantic detection scores visible dialog-like containers using consent terminology, structure, positioning, and explicit multilingual action labels.
5. Semantic detection acts only on a direct action for the selected mode. It does not modify unknown purpose or vendor toggles.
6. Login, newsletter, checkout, payment, age-gate, password, and card-input signals disqualify or heavily penalize a candidate.
7. A clicked surface must disappear or become hidden. Click attempts are bounded to prevent loops.

The built-in adapters currently cover OneTrust, Cookiebot, Didomi, Usercentrics, Quantcast Choice, iubenda, Axeptio, Osano, CookieYes, Complianz, Klaro, tarteaucitron.js, Termly, Cookie Notice, GDPR Cookie Compliance, Borlabs Cookie, TrustArc, and Sourcepoint.

## Build and test

Requirements: Node.js 18 or newer. There are no package dependencies.

```sh
npm test
npm run build
npm run test:browser
```

The browser smoke test uses `CHROMIUM_BIN` or `chromium` and exercises known, semantic, and post-clear-suppressed banners in a real DOM.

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
