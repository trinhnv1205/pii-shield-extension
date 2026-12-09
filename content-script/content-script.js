// Content script: intercepts send attempts on ChatGPT / Claude / Gemini,
// runs local PII detection (rules + model, via background -> offscreen),
// shows the Shadow DOM preview, and only then performs the send with either
// the masked or the original text.
//
// Interception happens in the CAPTURE phase on `document`:
//   - Enter keydown inside the editor (IME composition excluded via
//     isComposing / keyCode 229, so Vietnamese input methods keep working),
//   - clicks on the site's Send button.
// preventDefault() + stopPropagation() in capture stops the event before it
// reaches the editor's own handlers (ProseMirror/Quill) or the button.
// Programmatic re-sends are wrapped in a one-shot bypass flag so they are
// not intercepted again (and a timer clears the flag if a trigger misses).
//
// The placeholder -> original-value mapping lives ONLY in the module-scope
// `placeholderSession` object below. It is deliberately never written to
// any extension storage: persisting original PII values to disk would
// defeat the purpose of masking. It dies with the tab, like the page.

import { clickElement, getInputText, setInputText, triggerEnterKey } from './editor.js';
import { createPreviewModal } from './modal.js';
import { detectPii } from '../offscreen/pipeline.js';
import { loadSettings } from '../offscreen/settings.js';
import { createPlaceholderSession, getMapping, maskText } from './placeholders.js';
import { attachRestoreObserver, findResponseContainer } from './restore.js';
import { findEditor, findSendButton, getSiteAdapter, isInEditor } from './sites.js';

const placeholderSession = createPlaceholderSession();

const adapter = typeof location !== 'undefined' ? getSiteAdapter(location.hostname) : null;

let modalOpen = false;
let handling = false;
let bypassNextIntercept = false;
let requestSequence = 0;

function consumeBypass() {
  if (!bypassNextIntercept) return false;
  bypassNextIntercept = false;
  return true;
}

function withBypass(trigger) {
  bypassNextIntercept = true;
  try {
    trigger();
  } finally {
    // If the restored send never reached our listeners (e.g. the button was
    // replaced), don't swallow the user's next genuine Enter/click.
    setTimeout(() => {
      bypassNextIntercept = false;
    }, 350);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function detectViaBackground(text) {
  const requestId = globalThis.crypto?.randomUUID?.() ?? `cs-${Date.now()}-${++requestSequence}`;
  const response = await chrome.runtime.sendMessage({ to: 'background', action: 'detect', text, requestId });
  if (!response?.ok || !Array.isArray(response.spans)) {
    throw new Error(response?.error ?? 'Detection service unavailable');
  }
  return response;
}

async function detectSpans(text) {
  try {
    const response = await detectViaBackground(text);
    return { spans: response.spans, modelError: response.modelError ?? null };
  } catch (err) {
    // Messaging itself failed (service worker/offscreen unreachable). Fall
    // back to the detection pipeline locally (rules + the same user
    // settings) rather than sending unexamined text.
    const settings = await loadSettings().catch(() => null);
    const fallback = await detectPii(text, { modelDetector: null, settings });
    return {
      spans: fallback.spans,
      modelError: `rules-only fallback (${err instanceof Error ? err.message : String(err)})`,
    };
  }
}

function findSendButtonNow(editor) {
  return findSendButton(document, adapter, editor);
}

async function waitForEnabledSendButton(editor, timeoutMs = 600) {
  const deadline = Date.now() + timeoutMs;
  let button = findSendButtonNow(editor);
  while (button && (button.disabled || button.getAttribute?.('aria-disabled') === 'true')) {
    if (Date.now() >= deadline) break;
    await sleep(30);
    button = findSendButtonNow(editor);
  }
  return button;
}

/** Perform the original send action (click Send, or synthetic Enter). */
function triggerSend(editor) {
  const button = findSendButtonNow(editor);
  if (button && !button.disabled) {
    withBypass(() => clickElement(button));
    return true;
  }
  withBypass(() => triggerEnterKey(editor));
  return false;
}

/** Re-run the site's own send for the text already in the editor. */
function resumeOriginalSend(source, editor) {
  if (source === 'button') {
    const button = findSendButtonNow(editor);
    if (button) {
      withBypass(() => clickElement(button));
      return;
    }
  }
  withBypass(() => triggerEnterKey(editor));
}

async function applyAndSend(context, textToSend) {
  const editor =
    context.editor && context.editor.isConnected !== false
      ? context.editor
      : (findEditor(document, adapter) ?? context.editor);
  if (!editor) return;

  // The user kept typing while detection/preview ran: don't clobber the new
  // text with a stale snapshot — restart detection on the current text.
  if (getInputText(editor) !== context.originalText) {
    void handleSendIntent(context.source);
    return;
  }

  setInputText(editor, textToSend);
  await waitForEnabledSendButton(editor);
  triggerSend(editor);
}

function openPreview(context, segments, modelError) {
  modalOpen = true;
  const modal = createPreviewModal({
    segments,
    warning: modelError
      ? `Model unavailable — showing rule-based results only. (${modelError})`
      : null,
    onSendMasked: () => {
      modalOpen = false;
      void applyAndSend(context, context.maskedText);
    },
    onSendOriginal: () => {
      modalOpen = false;
      void applyAndSend(context, context.originalText);
    },
    onCancel: () => {
      modalOpen = false;
      context.editor?.focus?.(); // input left exactly as it was
    },
  });
  modal.show();
}

async function handleSendIntent(source) {
  if (handling || modalOpen) return;
  handling = true;
  try {
    const editor = findEditor(document, adapter);
    if (!editor) return;
    const originalText = getInputText(editor);
    if (!originalText.trim()) return;

    const { spans, modelError } = await detectSpans(originalText);
    if (spans.length === 0) {
      resumeOriginalSend(source, editor); // nothing to mask: send as-is
      return;
    }

    const { maskedText, segments } = maskText(originalText, spans, placeholderSession);
    openPreview({ editor, originalText, maskedText, source }, segments, modelError);
  } catch (err) {
    // Unexpected local failure (messaging failures already fell back to the
    // rules above). The editor content is untouched; don't trap the user.
    console.error('[PII Shield] detection failed, sending as-is:', err);
    const editor = findEditor(document, adapter);
    if (editor) resumeOriginalSend(source, editor);
  } finally {
    handling = false;
  }
}

function onKeydownCapture(event) {
  if (consumeBypass()) return;
  if (modalOpen) return; // modal owns the keyboard (Esc / focused button)
  if (event.key !== 'Enter' || event.shiftKey) return;
  if (event.isComposing || event.keyCode === 229) return; // IME (TELEX/VNI) confirm
  const editor = findEditor(document, adapter);
  if (!editor || !isInEditor(event.target, editor)) return;
  if (!getInputText(editor).trim()) return;
  event.preventDefault();
  event.stopPropagation();
  void handleSendIntent('keyboard');
}

function onClickCapture(event) {
  if (consumeBypass()) return;
  if (modalOpen) return;
  const button = findSendButtonNow(findEditor(document, adapter));
  if (!button) return;
  if (event.target !== button && !button.contains?.(event.target)) return;
  const editor = findEditor(document, adapter);
  if (!editor || !getInputText(editor).trim()) return;
  event.preventDefault();
  event.stopPropagation();
  void handleSendIntent('button');
}

if (adapter && typeof document !== 'undefined') {
  document.addEventListener('keydown', onKeydownCapture, true);
  document.addEventListener('click', onClickCapture, true);

  // Restore placeholders in AI replies for local display only. Reuses the
  // exact same in-memory placeholderSession as the masking flow above;
  // replacements swap text-node nodeValue in place and send nothing.
  attachRestoreObserver(findResponseContainer(document, adapter), {
    getMapping: () => getMapping(placeholderSession),
  });
}
