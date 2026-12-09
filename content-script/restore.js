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
export function collectTextNodes(root) {
  const results = [];
  const walk = (node, skipping) => {
    if (!node) return;
    if (node.nodeType === 3) {
      if (!skipping) results.push(node);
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
 * Best-effort response container for a site adapter: the first matching
 * response selector, else <main>, else <body>. Observing <main>/<body> is
 * still safe because collectTextNodes skips the composer editors.
 */
export function findResponseContainer(doc, adapter) {
  if (!doc) return null;
  for (const selector of adapter?.responseSelectors ?? []) {
    let el = null;
    try {
      el = doc.querySelector(selector);
    } catch {
      continue;
    }
    if (el) return el;
  }
  return doc.querySelector('main') ?? doc.body ?? doc.documentElement ?? null;
}

/**
 * Attach the restore observer to `root`.
 * @param {object} root
 * @param {{ getMapping: () => (object|Map), MutationObserver?: Function }} opts
 * @returns the observer (call .disconnect() to stop), or null if unavailable.
 */
export function attachRestoreObserver(root, { getMapping, MutationObserver: ObserverCtor } = {}) {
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
      if (targets.size > 0) restoreInNodes([...targets], getMapping());
    } finally {
      restoring = false;
    }
  });
  observer.observe(root, { childList: true, characterData: true, subtree: true });
  return observer;
}
