// Restoring placeholders in AI replies for local display only.
//
// When the assistant's answer mentions a placeholder like [EMAIL_1] that
// exists in this tab's session mapping (see placeholders.js — the same
// in-memory session object the masking flow uses), the original value is
// put back by rewriting that text node's `nodeValue` and nothing else:
// no innerHTML, no markup changes, nothing sent anywhere. Placeholders
// that are NOT in the current tab mapping are left exactly as-is.
//
// A MutationObserver watches the response area (childList + characterData,
// since streaming replies both append nodes and grow existing text nodes).
// Only newly added/changed subtrees are scanned. Self-triggered mutations
// are harmless: after a restore the placeholder is gone from that node, so
// a rescan finds nothing to change and writes nothing (no write, no loop).
//
// The pure functions (restoreInText / restoreTextNode / collectTextNodes /
// restoreInNodes) are DOM-shim testable; attachRestoreObserver takes an
// injectable MutationObserver constructor for the same reason.

export const PLACEHOLDER_RE = /\[([A-Z][A-Z0-9_]*)_(\d+)\]/g;

function mappingValue(mapping, placeholder) {
  if (!mapping) return undefined;
  if (mapping instanceof Map) return mapping.get(placeholder);
  return mapping[placeholder];
}

/**
 * Pure restore for one string.
 * @returns {{ text: string, replacements: Array<{placeholder,type,value}> }}
 */
export function restoreInText(text, mapping) {
  if (typeof text !== 'string') return { text, replacements: [] };
  const replacements = [];
  const restored = text.replace(PLACEHOLDER_RE, (match, type) => {
    const value = mappingValue(mapping, match);
    if (value === undefined) return match; // unknown placeholder: leave it
    replacements.push({ placeholder: match, type, value });
    return value;
  });
  return { text: restored, replacements };
}

/** Restore one text node in place via nodeValue only. @returns {boolean} changed */
export function restoreTextNode(node, mapping) {
  if (!node || node.nodeType !== 3 || typeof node.nodeValue !== 'string') return false;
  const { text, replacements } = restoreInText(node.nodeValue, mapping);
  if (replacements.length === 0 || text === node.nodeValue) return false;
  node.nodeValue = text;
  return true;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);

/**
 * Collect text nodes under `root`, skipping script/style/textarea subtrees
 * and contenteditable subtrees (the sites' input boxes — placeholders the
 * user is typing must never be rewritten).
 */
/**
 * True when a text node sits inside a skipped ancestor (script/style/textarea
 * or any contenteditable editor). Observer records report individual text
 * nodes, so the walk from the root never sees the editor above them.
 */
function inSkippedAncestor(node) {
  for (let el = node.parentElement ?? node.parentNode; el; el = el.parentElement ?? el.parentNode) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (typeof el.getAttribute === 'function' && el.getAttribute('contenteditable') !== null) return true;
  }
  return false;
}

export function collectTextNodes(root) {
  const results = [];
  const walk = (node, skipping) => {
    if (!node) return;
    if (node.nodeType === 3) {
      if (!skipping && !inSkippedAncestor(node)) results.push(node);
      return;
    }
    if (node.nodeType !== 1) return;
    const skipHere =
      skipping ||
      SKIP_TAGS.has(node.tagName) ||
      (typeof node.getAttribute === 'function' && node.getAttribute('contenteditable') !== null);
    for (const child of node.childNodes ?? []) walk(child, skipHere);
  };
  walk(root, false);
  return results;
}

/** Restore across the given added nodes (each may be a text node or subtree). */
export function restoreInNodes(addedNodes, mapping) {
  const seen = new Set();
  let scanned = 0;
  let replaced = 0;
  for (const root of addedNodes ?? []) {
    for (const textNode of collectTextNodes(root)) {
      if (seen.has(textNode)) continue;
      seen.add(textNode);
      scanned++;
      if (restoreTextNode(textNode, mapping)) replaced++;
    }
  }
  return { scanned, replaced };
}

/**
 * Root to observe for reply restore. This must be a STABLE ancestor
 * (<main>, else <body>): the adapter's response selectors match one
 * element PER TURN (Gemini `message-content`, ChatGPT assistant turn...),
 * and later turns are siblings outside the first match — observing that
 * first element silently misses every later reply (verified live on
 * Gemini: some replies restored, others not, depending on whether the
 * first match existed at injection time). Observing <main>/<body> is
 * safe because collectTextNodes skips composer editors, and
 * attachRestoreObserver's shouldRestore filter (built from the adapter's
 * response selectors) keeps the restore assistant-only. The per-turn
 * selectors are only a last resort when there is no <main>/<body>.
 */
export function findResponseContainer(doc, adapter) {
  if (!doc) return null;
  const stable = safeQuery(doc, 'main') ?? doc.body ?? null;
  if (stable) return stable;
  for (const selector of adapter?.responseSelectors ?? []) {
    const el = safeQuery(doc, selector);
    if (el) return el;
  }
  return doc.documentElement ?? null;
}

function safeQuery(doc, selector) {
  try {
    return doc.querySelector(selector);
  } catch {
    return null;
  }
}

/**
 * Attach the restore observer to `root`.
 * @param {object} root
 * @param {{ getMapping: () => (object|Map), MutationObserver?: Function,
 *           shouldRestore?: (node:object) => boolean }} opts
 *   `shouldRestore` filters mutation targets before scanning — the content
 *   script uses it to restore only inside assistant replies, never in the
 *   user's own message bubbles (their sent text stays exactly as sent).
 *   A throwing predicate is treated as "allow" (a missed restore only
 *   leaves a placeholder visible; it cannot leak anything).
 * @returns the observer (call .disconnect() to stop), or null if unavailable.
 */
export function attachRestoreObserver(root, { getMapping, MutationObserver: ObserverCtor, shouldRestore } = {}) {
  const Ctor = ObserverCtor ?? globalThis.MutationObserver;
  if (!root || typeof getMapping !== 'function' || typeof Ctor !== 'function') return null;

  let restoring = false;
  const observer = new Ctor((records) => {
    if (restoring) return;
    restoring = true;
    try {
      const targets = new Set();
      for (const record of records ?? []) {
        if (record.type === 'childList') {
          for (const node of record.addedNodes ?? []) targets.add(node);
        } else if (record.type === 'characterData' && record.target) {
          targets.add(record.target);
        }
      }
      const allowed = [...targets].filter((node) => {
        if (typeof shouldRestore !== 'function') return true;
        try {
          return shouldRestore(node) !== false;
        } catch {
          return true;
        }
      });
      if (allowed.length > 0) restoreInNodes(allowed, getMapping());
    } finally {
      restoring = false;
    }
  });

  // Initial sweep (before observing, so our own writes cannot re-trigger):
  // replies already in the DOM when the content script loads (page reload
  // mid-conversation) would otherwise keep their placeholders forever.
  // The same shouldRestore filter applies per text node.
  try {
    const mapping = getMapping();
    for (const textNode of collectTextNodes(root)) {
      if (typeof shouldRestore === 'function') {
        let allow = true;
        try {
          allow = shouldRestore(textNode) !== false;
        } catch {
          allow = true;
        }
        if (!allow) continue;
      }
      restoreTextNode(textNode, mapping);
    }
  } catch {
    // A failed sweep only leaves pre-existing placeholders visible.
  }

  observer.observe(root, { childList: true, characterData: true, subtree: true });
  return observer;
}
