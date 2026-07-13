(function initializeSemanticDetector(root, factory) {
  const api = factory(
    typeof module === "object" && module.exports ? require("./dom.js") : root.CookieNukeDom,
  );

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.CookieNukeSemantic = api;
  }
})(globalThis, function createSemanticApi(Dom) {
  "use strict";

  const MINIMUM_SCORE = 9;
  const CANDIDATE_SELECTORS = [
    "dialog",
    "[role='dialog']",
    "[aria-modal='true']",
    "[id*='cookie' i]",
    "[class*='cookie' i]",
    "[id*='consent' i]",
    "[class*='consent' i]",
    "[id*='privacy' i]",
    "[class*='privacy' i]",
    "[id*='gdpr' i]",
    "[class*='gdpr' i]",
    "[id*='cmp' i]",
    "[class*='cmp' i]",
  ];
  const INTERACTIVE_SELECTOR =
    "button, [role='button'], input[type='button'], input[type='submit'], a[href]";
  const SIGNATURE_PATTERN = /cookie|consent|privacy|gdpr|cmp|tracking/i;
  const NEGATIVE_SIGNATURE_PATTERN = /login|sign.?in|newsletter|checkout|payment|age.?gate/i;

  const CONTEXT_TERMS = [
    "cookie",
    "cookies",
    "consent",
    "privacy",
    "tracking",
    "data partners",
    "consenso",
    "preferenze",
    "tracciamento",
    "consentement",
    "confidentialite",
    "vie privee",
    "traceurs",
    "zustimmung",
    "datenschutz",
    "einwilligung",
    "consentimiento",
    "privacidad",
    "consentimento",
    "privacidade",
    "toestemming",
    "voorkeuren",
    "pliki cookie",
    "prywatnosc",
    "zgoda",
    "samtykke",
    "privatliv",
    "kakor",
    "samtycke",
    "integritet",
    "informasjonskapsler",
    "personvern",
    "evasteet",
    "suostumus",
    "tietosuoja",
    "soubory cookie",
    "souhlas",
    "soukromi",
    "consimtamant",
    "confidentialitate",
    "sutik",
    "hozzajarulas",
    "adatvedelem",
    "cerez",
    "gizlilik",
    "συγκαταθεση",
    "απορρητο",
    "согласие",
    "конфиденциальность",
  ];
  const STRONG_CONTEXT_TERMS = [
    "cookie",
    "cookies",
    "tracking",
    "data partners",
    "tracciamento",
    "traceurs",
    "pliki cookie",
    "kakor",
    "informasjonskapsler",
    "evasteet",
    "soubory cookie",
    "sutik",
    "cerez",
  ];

  const ACTION_PHRASES = Object.freeze({
    accept: [
      "accept",
      "accept all",
      "accept all cookies",
      "allow all",
      "agree to all",
      "yes i agree",
      "accetta",
      "accetta tutto",
      "accetta tutti",
      "tout accepter",
      "accepter tout",
      "alle akzeptieren",
      "alles akzeptieren",
      "aceptar todo",
      "aceptar todas",
      "aceitar tudo",
      "alles toestaan",
      "alle cookies toestaan",
      "zaakceptuj wszystkie",
      "accepter alle",
      "godkend alle",
      "acceptera alla",
      "godta alle",
      "hyvaksy kaikki",
      "prijmout vse",
      "accepta toate",
      "osszes elfogadasa",
      "tumunu kabul et",
      "αποδοχη ολων",
      "принять все",
    ],
    refuse: [
      "reject",
      "reject all",
      "refuse all",
      "decline all",
      "deny all",
      "only necessary",
      "necessary only",
      "essential only",
      "accept essential only",
      "accept necessary only",
      "allow necessary only",
      "continue without accepting",
      "rifiuta",
      "rifiuta tutto",
      "solo necessari",
      "tout refuser",
      "refuser tout",
      "continuer sans accepter",
      "alle ablehnen",
      "alles ablehnen",
      "nur notwendige",
      "rechazar todo",
      "solo necesarias",
      "rejeitar tudo",
      "apenas necessarios",
      "alles weigeren",
      "alleen noodzakelijk",
      "odrzuc wszystkie",
      "tylko niezbedne",
      "afvis alle",
      "kun nodvendige",
      "neka alla",
      "endast nodvandiga",
      "avslå alle",
      "bare nodvendige",
      "hylkaa kaikki",
      "vain valttamattomat",
      "odmitnout vse",
      "respinge toate",
      "csak szukseges",
      "tumunu reddet",
      "yalnizca gerekli",
      "απορριψη ολων",
      "отклонить все",
    ],
    preferences: [
      "manage preferences",
      "cookie settings",
      "customize",
      "preferences",
      "impostazioni",
      "personalizza",
      "parametres",
      "personnaliser",
      "einstellungen",
      "auswahl",
      "configurar",
      "preferencias",
    ],
  });

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLocaleLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  const NORMALIZED_ACTION_PHRASES = Object.fromEntries(
    Object.entries(ACTION_PHRASES).map(([kind, phrases]) => [
      kind,
      phrases.map(normalizeText),
    ]),
  );
  const NORMALIZED_CONTEXT_TERMS = CONTEXT_TERMS.map(normalizeText);
  const NORMALIZED_STRONG_CONTEXT_TERMS = STRONG_CONTEXT_TERMS.map(normalizeText);
  const ALLOWED_SUFFIXES = new Set([
    "button",
    "choice",
    "choices",
    "cookie",
    "cookies",
    "option",
    "options",
    "purpose",
    "purposes",
  ]);

  function matchesActionPhrase(label, phrase) {
    if (label === phrase) {
      return true;
    }

    if (!label.startsWith(`${phrase} `)) {
      return false;
    }

    const suffix = label.slice(phrase.length + 1).split(" ");
    return suffix.length <= 2 && suffix.every((token) => ALLOWED_SUFFIXES.has(token));
  }

  function classifyActionLabel(value) {
    const label = normalizeText(value);
    if (!label || label.length > 80) {
      return null;
    }

    for (const kind of ["refuse", "accept", "preferences"]) {
      if (NORMALIZED_ACTION_PHRASES[kind].some((phrase) => matchesActionPhrase(label, phrase))) {
        return kind;
      }
    }

    return null;
  }

  function contextHitCount(text) {
    const normalized = normalizeText(text);
    return NORMALIZED_CONTEXT_TERMS.reduce(
      (count, term) => count + (normalized.includes(term) ? 1 : 0),
      0,
    );
  }

  function strongContextHitCount(text) {
    const normalized = normalizeText(text);
    return NORMALIZED_STRONG_CONTEXT_TERMS.reduce(
      (count, term) => count + (normalized.includes(term) ? 1 : 0),
      0,
    );
  }

  function scoreCandidate(snapshot, desiredAction) {
    const contextHits = contextHitCount(snapshot.text);
    const strongContextHits = strongContextHitCount(snapshot.text);
    const classifiedActions = snapshot.actions.map(classifyActionLabel);
    const desiredIndex = classifiedActions.indexOf(desiredAction);

    const hasNegativeSignature = NEGATIVE_SIGNATURE_PATTERN.test(snapshot.signature);
    const hasStrongConsentSignature = /cookie|gdpr|cmp/i.test(snapshot.signature);

    if (
      snapshot.hasSensitiveInput ||
      contextHits === 0 ||
      (strongContextHits === 0 && !hasStrongConsentSignature) ||
      desiredIndex === -1 ||
      hasNegativeSignature
    ) {
      return { actionIndex: -1, eligible: false, score: 0 };
    }

    let score = 3 + Math.min(contextHits - 1, 2);
    if (snapshot.role === "dialog" || snapshot.ariaModal) {
      score += 3;
    }
    if (snapshot.isFixed) {
      score += 2;
    }
    if (SIGNATURE_PATTERN.test(snapshot.signature)) {
      score += 2;
    }
    if (classifiedActions.filter(Boolean).length >= 2) {
      score += 1;
    }
    score += 4;

    return {
      actionIndex: desiredIndex,
      eligible: score >= MINIMUM_SCORE,
      score,
    };
  }

  function candidateSnapshot(element) {
    const style = Dom.styleFor(element);
    const actions = Dom.queryAcrossRoots(element, INTERACTIVE_SELECTOR)
      .filter(Dom.isClickable)
      .slice(0, 80);
    const signature = [
      element.id,
      typeof element.className === "string" ? element.className : "",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      actionElements: actions,
      snapshot: {
        actions: actions.map(Dom.accessibleName),
        ariaModal: element.getAttribute?.("aria-modal") === "true",
        hasSensitiveInput:
          Dom.queryAcrossRoots(
            element,
            "input[type='password'], input[autocomplete^='cc-'], input[name*='card' i]",
          ).length > 0,
        isFixed: style?.position === "fixed" || style?.position === "sticky",
        role: element.getAttribute?.("role") || element.tagName?.toLowerCase() || "",
        signature,
        text: (element.innerText || element.textContent || "").slice(0, 7000),
      },
    };
  }

  function findAction(document, mode) {
    let bestMatch = null;

    for (const candidate of Dom.queryAcrossRoots(document, CANDIDATE_SELECTORS)) {
      if (!Dom.isSurfaceVisible(candidate)) {
        continue;
      }

      const { actionElements, snapshot } = candidateSnapshot(candidate);
      const result = scoreCandidate(snapshot, mode);
      if (!result.eligible || (bestMatch && result.score <= bestMatch.score)) {
        continue;
      }

      bestMatch = {
        adapterId: "semantic",
        adapterName: "Semantic detection",
        element: actionElements[result.actionIndex],
        kind: mode,
        root: candidate,
        score: result.score,
        selector: normalizeText(snapshot.actions[result.actionIndex]),
      };
    }

    return bestMatch;
  }

  return {
    ACTION_PHRASES,
    MINIMUM_SCORE,
    classifyActionLabel,
    contextHitCount,
    findAction,
    normalizeText,
    scoreCandidate,
    strongContextHitCount,
  };
});
