// Per-site adapters: how to find the message input box and its Send button
// on ChatGPT, Claude and Gemini.
//
// BEST-EFFORT SELECTORS: these sites are React apps whose markup changes
// without notice. The specific selectors below reflect the composer markup
// these sites have used (ChatGPT: #prompt-textarea + data-testid send
// button; Claude: ProseMirror contenteditable + aria-label send button;
// Gemini: Quill .ql-editor + aria-label send button). Generic fallbacks
// (ANY [contenteditable] textbox, submit/aria-label-matched buttons) are
// tried afterwards so a redesign degrades to "still finds the box" rather
// than breaking outright. When a site redesigns, update the specific
// selectors here — this is the only file that should need it.

const GENERIC_EDITOR_SELECTORS = [
  'div[contenteditable="true"][role="textbox"]',
  'div[contenteditable="true"]',
  'textarea',
];

const GENERIC_SEND_SELECTORS = [
  'button[aria-label="Send message" i]',
  'button[aria-label*="Send" i]',
  'button[type="submit"]',
];

export const SITE_ADAPTERS = [
  {
    id: 'chatgpt',
    domain: 'chatgpt.com',
    editorSelectors: [
      '#prompt-textarea',
      'div[data-testid="prompt-textarea"][contenteditable="true"]',
      'textarea[name="prompt-textarea"]',
    ],
    sendSelectors: [
      'button[data-testid="send-button"]',
      'button[data-testid="composer-submit-button"]',
      '#composer-submit-button',
      'button[aria-label="Send prompt" i]',
    ],
    // Assistant-only containers for placeholder restore. The generic
    // conversation-turn wrapper matches user turns too — restoring there
    // would rewrite the user's own sent bubbles, so it stays out.
    responseSelectors: ['[data-message-author-role="assistant"]'],
  },
  {
    id: 'claude',
    domain: 'claude.ai',
    editorSelectors: ['div.ProseMirror[contenteditable="true"]'],
    // The test id and type="submit" do not depend on the interface language.
    sendSelectors: ['button[data-testid="chat-input-send"]', 'button[aria-label="Send Message" i]', 'button[aria-label="Send message" i]'],
    // Assistant-only: `.standard-markdown` wraps Claude's rendered replies.
    // (`[data-testid="conversation-turn"]` no longer exists in Claude's
    // markup — verified live 2026-12 — and generic turn wrappers would
    // also match user messages.)
    responseSelectors: ['.standard-markdown'],
  },
  {
    id: 'gemini',
    domain: 'gemini.google.com',
    editorSelectors: [
      'div.ql-editor[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
    ],
    sendSelectors: ['button.send-button', 'button[aria-label="Send message" i]'],
    responseSelectors: ['message-content', 'model-response'],
  },
];

export function getSiteAdapter(hostname) {
  if (!hostname) return null;
  const host = String(hostname).toLowerCase();
  return (
    SITE_ADAPTERS.find((a) => host === a.domain || host.endsWith(`.${a.domain}`)) ?? null
  );
}

function firstMatch(scope, selectors) {
  if (!scope || typeof scope.querySelector !== 'function') return null;
  for (const selector of selectors) {
    let el = null;
    try {
      el = scope.querySelector(selector);
    } catch {
      continue; // a future selector the engine rejects must not break the rest
    }
    if (el) return el;
  }
  return null;
}

export function findEditor(doc, adapter) {
  if (!doc || !adapter) return null;
  return firstMatch(doc, [...adapter.editorSelectors, ...GENERIC_EDITOR_SELECTORS]);
}

/**
 * Find the Send button. The editor's enclosing <form> is searched first
 * (ChatGPT's composer form), then the whole document.
 */
export function findSendButton(doc, adapter, editor) {
  if (!doc || !adapter) return null;
  const selectors = [...adapter.sendSelectors, ...GENERIC_SEND_SELECTORS];
  const form = editor?.closest?.('form') ?? null;
  return firstMatch(form, selectors) ?? firstMatch(doc, selectors);
}

/** True when an event target is the editor or inside it. */
export function isInEditor(target, editor) {
  if (!target || !editor) return false;
  if (target === editor) return true;
  if (typeof editor.contains === 'function') return editor.contains(target);
  return editor === target.closest?.('[contenteditable="true"], textarea, #prompt-textarea');
}
