# Changelog

## Unreleased

- Detect banners and buttons revealed after startup, including inside open shadow roots.
- Add adapters for Google Funding Choices, Shopify, HubSpot, Osano Cookie Consent, and vanilla-cookieconsent. Expand Didomi and CookieYes support.
- Recognize more multilingual consent choices and unnamed fixed banners with semantic detection enabled. Skip conflicting labels and sensitive forms.
- Prefer direct choices before opening settings, retry replaced banners within the click limit, and preserve post-clear suppression on same-page navigation.

## 1.0.0 - 2026-07-13

- Add Chromium and Firefox Manifest V3 builds.
- Add automatic Accept and Refuse modes with toggle-to-disable behavior.
- Add dedicated handling for major consent management platforms.
- Add optional conservative semantic detection, disabled by default.
- Add current-site cookie clearing with post-reload detection suppression.
- Add local-only settings, privacy documentation, and automated browser tests.
