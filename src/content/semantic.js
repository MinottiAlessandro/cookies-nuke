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
  const CANDIDATE_SELECTOR = [
    "dialog",
    "[role='dialog']",
    "[role='alertdialog']",
    "[aria-modal='true']",
    "[aria-label*='cookie' i]",
    "[aria-label*='consent' i]",
    "[data-testid*='cookie' i]",
    "[data-testid*='consent' i]",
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
  ].join(", ");
  const INTERACTIVE_SELECTOR =
    "button, [role='button'], input[type='button'], input[type='submit'], a[href], a[tabindex]";
  const SENSITIVE_SELECTOR =
    "input[type='password'], input[type='email'], input[autocomplete~='username' i], " +
    "input[autocomplete*='cc-' i], input[name*='card' i]";
  const SIGNATURE_PATTERN = /cookie|consent|privacy|gdpr|cmp|tracking/i;
  const NEGATIVE_SIGNATURE_PATTERN =
    /login|sign.?in|sign.?up|newsletter|checkout|payment|age.?gate|terms.?of.?service|terms.?and.?conditions/i;

  const STRONG_CONTEXT_TERMS = [
    "cookie",
    "cookies",
    "tracking technologies",
    "tracking preferences",
    "tracking cookies",
    "tracking partners",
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
    "store and or access information on a device",
    "store and or access information on your device",
    "store and access information on your device",
    "memorizzare e o accedere a informazioni su un dispositivo",
    "stocker et ou acceder a des informations sur un appareil",
  ];
  const CONTEXT_TERMS = [
    ...STRONG_CONTEXT_TERMS,
    "tracking",
    "consent",
    "privacy",
    "consenso",
    "preferenze",
    "consentement",
    "confidentialite",
    "vie privee",
    "zustimmung",
    "datenschutz",
    "einwilligung",
    "consentimiento",
    "privacidad",
    "consentimento",
    "privacidade",
    "toestemming",
    "voorkeuren",
    "prywatnosc",
    "zgoda",
    "samtykke",
    "privatliv",
    "samtycke",
    "integritet",
    "personvern",
    "suostumus",
    "tietosuoja",
    "souhlas",
    "soukromi",
    "consimtamant",
    "confidentialitate",
    "hozzajarulas",
    "adatvedelem",
    "gizlilik",
    "συγκαταθεση",
    "απορρητο",
    "согласие",
    "конфиденциальность",
  ];
  const ACTION_PHRASES = Object.freeze({
    accept: [
      "accept",
      "accept all",
      "accept all cookies",
      "accept and continue",
      "accept & continue",
      "accept all and continue",
      "i accept",
      "allow cookies",
      "allow all",
      "agree",
      "i agree",
      "agree and continue",
      "agree to all",
      "consent to all",
      "yes i agree",
      "accetta",
      "accetto",
      "acconsento",
      "accetta tutto",
      "accetta tutti",
      "accetta i cookie",
      "accetta tutti i cookie",
      "accetta e continua",
      "accetta e chiudi",
      "tout accepter",
      "accepter tout",
      "accepter tous les cookies",
      "accepter et continuer",
      "alle akzeptieren",
      "alles akzeptieren",
      "alle cookies akzeptieren",
      "alle zulassen",
      "aceptar todo",
      "aceptar todas",
      "aceptar todas las cookies",
      "aceitar tudo",
      "aceitar todos os cookies",
      "alles toestaan",
      "alles accepteren",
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
      "refuse",
      "refuse all",
      "decline",
      "decline all",
      "deny",
      "deny all",
      "disagree and close",
      "disagree & close",
      "only necessary",
      "only essential",
      "necessary only",
      "essential only",
      "accept essential only",
      "accept necessary only",
      "allow necessary only",
      "continue without accepting",
      "continue without agreeing",
      "continue without consent",
      "rifiuta",
      "rifiuto",
      "rifiuta tutto",
      "rifiuta tutti",
      "rifiuta tutti i cookie",
      "rifiuta e chiudi",
      "rifiuta e continua",
      "non accetto",
      "non acconsento",
      "continua senza accettare",
      "prosegui senza accettare",
      "continua senza acconsentire",
      "continua senza prestare il consenso",
      "solo necessari",
      "solo essenziali",
      "tout refuser",
      "refuser tout",
      "refuser tous les cookies",
      "continuer sans accepter",
      "alle ablehnen",
      "alles ablehnen",
      "alle cookies ablehnen",
      "nur notwendige",
      "nur notwendige cookies akzeptieren",
      "nur erforderliche cookies",
      "rechazar todo",
      "rechazar todas",
      "rechazar todas las cookies",
      "solo necesarias",
      "rejeitar tudo",
      "rejeitar todos os cookies",
      "apenas necessarios",
      "alles weigeren",
      "alles afwijzen",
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
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  const ACTION_BY_LABEL = new Map(
    Object.entries(ACTION_PHRASES).flatMap(([kind, phrases]) =>
      phrases.map((phrase) => [normalizeText(phrase), kind]),
    ),
  );
  // Match the whole choice. In particular, "accept only ..." is a refusal.
  const REFUSAL_PATTERNS = [
    /^(?:(?:accept|allow|use|keep) )?only (?:strictly )?(?:necessary|essential|required)(?: cookies?)?$/,
    /^only (?:accept|allow|use|keep) (?:strictly )?(?:necessary|essential|required)(?: cookies?)?$/,
    /^(?:(?:accept|allow|use|keep) )?(?:strictly )?(?:necessary|essential|required)(?: cookies?)? only$/,
    /^(?:reject|refuse|decline|deny) (?:all )?(?:optional|non ?essential|non ?necessary) cookies?$/,
    /^(?:accetta |consenti )?solo (?:i )?(?:cookie )?(?:strettamente )?(?:necessari|essenziali)$/,
  ];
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

  function classifyActionLabel(value) {
    let label = normalizeText(value);
    if (!label || label.length > 80) {
      return null;
    }

    if (REFUSAL_PATTERNS.some((pattern) => pattern.test(label))) {
      return "refuse";
    }

    for (let suffixes = 0; suffixes <= 2; suffixes++) {
      if (ACTION_BY_LABEL.has(label)) {
        return ACTION_BY_LABEL.get(label);
      }
      const lastSpace = label.lastIndexOf(" ");
      if (lastSpace === -1 || !ALLOWED_SUFFIXES.has(label.slice(lastSpace + 1))) {
        break;
      }
      label = label.slice(0, lastSpace);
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

    const isDialog = snapshot.role === "dialog" || snapshot.role === "alertdialog" || snapshot.ariaModal;
    const hasSignature = SIGNATURE_PATTERN.test(snapshot.signature);
    const choiceCount = new Set(classifiedActions.filter(Boolean)).size;
    const hasStrongConsentSignature = /cookie|gdpr|cmp/i.test(snapshot.signature);

    if (
      snapshot.hasSensitiveInput ||
      contextHits === 0 ||
      (strongContextHits === 0 && !hasStrongConsentSignature) ||
      desiredIndex === -1 ||
      NEGATIVE_SIGNATURE_PATTERN.test(snapshot.signature) ||
      (!isDialog && !hasSignature && choiceCount < 2)
    ) {
      return { actionIndex: -1, eligible: false, score: 0 };
    }

    let score = 3 + Math.min(contextHits - 1, 2);
    if (isDialog) {
      score += 3;
    }
    if (snapshot.isFixed) {
      score += 2;
    }
    if (hasSignature) {
      score += 2;
    }
    if (choiceCount >= 2) {
      score += 1;
    }
    score += 4;

    return {
      actionIndex: desiredIndex,
      eligible: score >= MINIMUM_SCORE,
      score,
    };
  }

  function signatureFor(element) {
    return [
      element.id,
      typeof element.className === "string" ? element.className : "",
      element.getAttribute("data-testid"),
      element.getAttribute("aria-label"),
    ].filter(Boolean).join(" ");
  }

  function isFixed(element) {
    const position = Dom.styleFor(element)?.position;
    return position === "fixed" || position === "sticky";
  }

  // Start at an explicit control so a banner needs no particular class name.
  // Never combine controls from different dialogs or use the entire page as context.
  function candidateAncestors(control) {
    const candidates = [];
    let node = control;
    while ((node = node.parentElement || node.getRootNode().host)) {
      if (node.matches("body, html")) {
        break;
      }
      const dialog = node.matches("dialog, [role='dialog'], [role='alertdialog'], [aria-modal='true']");
      if (
        NEGATIVE_SIGNATURE_PATTERN.test(signatureFor(node)) ||
        ((dialog || node.matches("form")) && node.querySelector(SENSITIVE_SELECTOR))
      ) {
        return [];
      }
      if (node.matches(CANDIDATE_SELECTOR) || isFixed(node)) {
        candidates.push(node);
      }
      if (dialog) {
        break;
      }
    }
    return candidates;
  }

  function findAction(context, mode) {
    const candidates = new Map();
    for (const element of Dom.queryAcrossRoots(context, INTERACTIVE_SELECTOR)) {
      const label = Dom.accessibleName(element);
      const kind = classifyActionLabel(label);
      if (!kind || !Dom.isClickable(element)) {
        continue;
      }

      const visibleLabel = Dom.controlText(element);
      if (visibleLabel !== label) {
        const visibleKind = classifyActionLabel(visibleLabel);
        if (visibleKind && visibleKind !== kind) {
          continue;
        }
      }

      for (const container of candidateAncestors(element)) {
        if (!candidates.has(container)) {
          candidates.set(container, []);
        }
        candidates.get(container).push({ element, label });
      }
    }

    let bestMatch = null;
    for (const [container, controls] of candidates) {
      const text = container.innerText || container.textContent || "";
      const result = scoreCandidate({
        actions: controls.map((control) => control.label),
        ariaModal: container.getAttribute("aria-modal") === "true",
        hasSensitiveInput: Dom.queryAcrossRoots(container, SENSITIVE_SELECTOR).length > 0,
        isFixed: isFixed(container),
        role: container.getAttribute("role") || container.tagName.toLowerCase(),
        signature: signatureFor(container),
        text: [container.getAttribute("aria-label"), text.slice(0, 7000)].join(" "),
      }, mode);
      if (!result.eligible || (bestMatch && result.score <= bestMatch.score)) {
        continue;
      }

      const control = controls[result.actionIndex];
      bestMatch = {
        adapterId: "semantic",
        adapterName: "Semantic detection",
        element: control.element,
        kind: mode,
        root: container,
        score: result.score,
        selector: normalizeText(control.label),
      };
    }

    return bestMatch;
  }

  return {
    ACTION_PHRASES,
    CANDIDATE_SELECTOR,
    INTERACTIVE_SELECTOR,
    MINIMUM_SCORE,
    classifyActionLabel,
    contextHitCount,
    findAction,
    normalizeText,
    scoreCandidate,
    strongContextHitCount,
  };
});
