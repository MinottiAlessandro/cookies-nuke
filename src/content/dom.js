(function initializeDomHelpers(root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CookieNukeDom = api;
  }
})(globalThis, function createDomHelpers() {
  "use strict";

  const RELEVANT_NODE_PATTERN =
    /cookie|consent|privacy|gdpr|cmp|onetrust|didomi|usercentrics|cookiebot|iubenda|axeptio|quantcast/i;

  function safeQueryAll(context, selector) {
    if (!context || typeof context.querySelectorAll !== "function") {
      return [];
    }

    try {
      return Array.from(context.querySelectorAll(selector));
    } catch (_error) {
      return [];
    }
  }

  function collectOpenRoots(context, maxElements = 12000) {
    const roots = [context];
    const pending = [context];
    let visited = 0;

    while (pending.length > 0 && visited < maxElements) {
      const current = pending.shift();

      if (current?.nodeType === 1 && current.shadowRoot && !roots.includes(current.shadowRoot)) {
        roots.push(current.shadowRoot);
        pending.push(current.shadowRoot);
      }

      const elements = safeQueryAll(current, "*");

      for (const element of elements) {
        visited += 1;
        if (element.shadowRoot && !roots.includes(element.shadowRoot)) {
          roots.push(element.shadowRoot);
          pending.push(element.shadowRoot);
        }
        if (visited >= maxElements) {
          break;
        }
      }
    }

    return roots;
  }

  function matches(element, selector) {
    if (!element || typeof element.matches !== "function") {
      return false;
    }

    try {
      return element.matches(selector);
    } catch (_error) {
      return false;
    }
  }

  function closestAcrossRoots(element, selector) {
    for (let node = element; node; node = node.getRootNode?.().host) {
      const match = node.closest?.(selector);
      if (match) {
        return match;
      }
    }
    return null;
  }

  function queryAcrossRoots(context, selectors) {
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    const matchesFound = [];
    const seen = new Set();

    // A scan can share one discovery pass across the observer and both detectors.
    const roots = Array.isArray(context) ? context : collectOpenRoots(context);
    for (const searchRoot of roots) {
      for (const selector of selectorList) {
        if (searchRoot.nodeType === 1 && matches(searchRoot, selector) && !seen.has(searchRoot)) {
          seen.add(searchRoot);
          matchesFound.push(searchRoot);
        }

        for (const element of safeQueryAll(searchRoot, selector)) {
          if (!seen.has(element)) {
            seen.add(element);
            matchesFound.push(element);
          }
        }
      }
    }

    return matchesFound;
  }

  function styleFor(element) {
    const view = element?.ownerDocument?.defaultView;
    if (!view || typeof view.getComputedStyle !== "function") {
      return null;
    }

    try {
      return view.getComputedStyle(element);
    } catch (_error) {
      return null;
    }
  }

  function isElementVisible(element) {
    if (!element || !element.isConnected || element.hidden) {
      return false;
    }

    const style = styleFor(element);
    if (
      style &&
      (style.display === "none" ||
        style.visibility === "hidden" ||
        style.visibility === "collapse" ||
        Number.parseFloat(style.opacity || "1") === 0)
    ) {
      return false;
    }

    if (typeof element.checkVisibility === "function") {
      try {
        if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
          return false;
        }
      } catch (_error) {
        // Fall back to geometry on browsers without options support.
      }
    }

    if (typeof element.getBoundingClientRect !== "function") {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const view = element.ownerDocument?.defaultView;
    const viewportWidth = view?.innerWidth || element.ownerDocument?.documentElement?.clientWidth || 0;
    const viewportHeight = view?.innerHeight || element.ownerDocument?.documentElement?.clientHeight || 0;

    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.right > 0 &&
      rect.bottom > 0 &&
      (viewportWidth === 0 || rect.left < viewportWidth) &&
      (viewportHeight === 0 || rect.top < viewportHeight)
    );
  }

  function isClickable(element) {
    if (!isElementVisible(element) || element.disabled || matches(element, ":disabled")) {
      return false;
    }

    return !closestAcrossRoots(element, "[inert], [hidden], [aria-hidden='true'], [aria-disabled='true']");
  }

  function findFirstClickable(context, selectors) {
    return queryAcrossRoots(context, selectors).find(isClickable) || null;
  }

  function isSurfaceVisible(element) {
    if (isElementVisible(element)) {
      return true;
    }

    return queryAcrossRoots(
      element,
      "button, [role='button'], dialog, [role='dialog'], [aria-modal='true']",
    ).some(isElementVisible);
  }

  function controlText(element) {
    // The value of a <button> is form data, not its visible label.
    const text = element.tagName === "INPUT" ? element.value : element.innerText || element.textContent;
    return text?.trim() || "";
  }

  function accessibleName(element) {
    if (!element) {
      return "";
    }

    const ids = element.getAttribute?.("aria-labelledby")?.trim();
    if (ids) {
      const tree = element.getRootNode?.();
      const label = ids
        .split(/\s+/)
        .map((id) => tree?.getElementById?.(id)?.textContent)
        .join(" ")
        .trim();
      if (label) {
        return label;
      }
    }

    return (
      element.getAttribute?.("aria-label")?.trim() ||
      controlText(element) ||
      element.getAttribute?.("title")?.trim() ||
      ""
    );
  }

  function safeClick(element) {
    if (!isClickable(element)) {
      return false;
    }

    try {
      element.click();
      return true;
    } catch (_error) {
      return false;
    }
  }

  function looksRelevantNode(node) {
    if (!node || node.nodeType !== 1) {
      return false;
    }

    const element = node;
    const signature = [
      element.id,
      typeof element.className === "string" ? element.className : "",
      element.getAttribute?.("role"),
      element.getAttribute?.("aria-label"),
      element.tagName,
    ]
      .filter(Boolean)
      .join(" ");

    if (
      element.tagName === "DIALOG" ||
      element.getAttribute?.("aria-modal") === "true" ||
      RELEVANT_NODE_PATTERN.test(signature)
    ) {
      return true;
    }

    const shortText = (element.textContent || "").slice(0, 500);
    return RELEVANT_NODE_PATTERN.test(shortText);
  }

  return {
    accessibleName,
    closestAcrossRoots,
    collectOpenRoots,
    controlText,
    findFirstClickable,
    isClickable,
    isElementVisible,
    isSurfaceVisible,
    looksRelevantNode,
    queryAcrossRoots,
    safeClick,
    safeQueryAll,
    styleFor,
  };
});
