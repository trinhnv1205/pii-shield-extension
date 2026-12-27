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

import {
  clickElement,
  getInputText,
  normalizeComparable,
  setInputText,
  triggerEnterKey,
} from './editor.js';
import { createPreviewModal } from './modal.js';
import { t } from '../shared/i18n.js';
import { detectPii } from '../offscreen/pipeline.js';
import { loadSettings } from '../offscreen/settings.js';
import { createPlaceholderSession, getMapping, maskText } from './placeholders.js';
import { setTextViaPageBridge } from './page-bridge.js';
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
  // After the extension is reloaded/updated, content scripts in tabs that
  // were already open are orphaned: chrome.runtime turns undefined and
  // every chrome.* call is dead (the classic "Cannot read properties of
  // undefined (reading 'sendMessage')"). Detect that up front and say so
  // plainly instead of surfacing a raw TypeError to the user.
  const runtime = globalThis.chrome?.runtime;
  if (!runtime?.id || typeof runtime.sendMessage !== 'function') {
    throw Object.assign(new Error('Extension context invalidated'), { code: 'CONTEXT_INVALIDATED' });
  }
  const requestId = globalThis.crypto?.randomUUID?.() ?? `cs-${Date.now()}-${++requestSequence}`;
  const response = await runtime.sendMessage({ to: 'background', action: 'detect', text, requestId });
  if (!response?.ok || !Array.isArray(response.spans)) {
    throw new Error(response?.error ?? 'Detection service unavailable');
  }
  return response;
}

/** Human-readable reason shown in the preview when detection degraded. */
function degradedReason(err) {
  if (err?.code === 'CONTEXT_INVALIDATED') {
    return t('degradedReloaded', 'Extension vừa được nạp lại nên trang này đã mất kết nối — hãy tải lại trang (F5). ' +
      'Bản xem trước này chỉ dùng bộ lọc theo mẫu với cài đặt mặc định.');
  }
  const message = err instanceof Error ? err.message : String(err);
  return t('degradedService', 'Không gọi được dịch vụ nhận diện ($1). Đang chỉ dùng bộ lọc theo mẫu (quy tắc).', [message]);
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
    return { spans: fallback.spans, modelError: degradedReason(err) };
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

async function applyAndSend(context, textToSend, { masked = false } = {}) {
  const editor =
    context.editor && context.editor.isConnected !== false
      ? context.editor
      : (findEditor(document, adapter) ?? context.editor);
  if (!editor) return;

  // The user kept typing while detection/preview ran: don't clobber the new
  // text with a stale snapshot — restart detection on the current text.
  if (getInputText(editor) !== context.originalText) {
    console.warn('[PII Shield] send: editor text changed since detection, restarting', {
      masked,
      now: JSON.stringify(getInputText(editor)),
      original: JSON.stringify(context.originalText),
    });
    void handleSendIntent(context.source);
    return;
  }

  // Masked send is NOT automated. Observed on Gemini: the editor's DOM can
  // show the masked text while the site's own model still holds the raw
  // text, and the site then sends the raw value (a real leak). So the masked
  // text is copied, the input keeps the original (unsent), and the user pastes
  // it with a real Ctrl+V, which the site's editor does accept.
  if (masked) {
    // Gemini: set the masked text through the page-world Quill bridge. Quill's
    // own update reaches Angular's model (the send button follows it), so the
    // site then sends the masked text. Verified on Gemini: the send button
    // appears and disappears with the Quill text.
    if (adapter?.id === 'gemini') {
      const reply = setTextViaPageBridge(document, textToSend);
      if (!reply) {
        console.warn('[PII Shield] masked-send: no-reply (bridge absent)');
      } else if (!reply.ok) {
        console.warn('[PII Shield] masked-send: not-ok', reply.error);
      } else if (!sameText(reply.text, textToSend)) {
        console.warn('[PII Shield] masked-send: reply-text-mismatch', {
          reply: JSON.stringify(reply.text),
          wanted: JSON.stringify(textToSend),
        });
      } else if (!sameText(getInputText(editor), textToSend)) {
        console.warn('[PII Shield] masked-send: editor-text-mismatch', {
          editor: JSON.stringify(getInputText(editor)),
          wanted: JSON.stringify(textToSend),
          connected: editor.isConnected,
        });
      } else {
        const button = await waitForEnabledSendButton(editor);
        if (!sameText(getInputText(editor), textToSend)) {
          console.warn('[PII Shield] masked-send: changed-after-wait', {
            editor: JSON.stringify(getInputText(editor)),
          });
        } else {
          console.info('[PII Shield] masked-send: sent', {
            button: Boolean(button),
            disabled: button?.disabled ?? null,
          });
          triggerSend(editor);
          return;
        }
      }
    }
    await copyMaskedForManualPaste(textToSend);
    abortSend(
      t('abortCopied', 'Đã chép bản đã che vào clipboard. Ô chat vẫn giữ nội dung gốc, CHƯA gửi. Bấm vào ô chat, Ctrl+A rồi Ctrl+V, rồi gửi.'),
    );
    return;
  }

  const applied = setInputText(editor, textToSend);
  await settle();
  if (!applied || !sameText(getInputText(editor), textToSend)) {
    await copyMaskedForManualPaste(textToSend);
    abortSend(
      t('abortReplaceFail', 'Trang chat không cho thay ô nhập bằng bản đã che, nên CHƯA gửi. Bản đã che đã được chép vào clipboard: hãy dán (Ctrl+V) rồi gửi.'),
    );
    return;
  }
  await waitForEnabledSendButton(editor);
  // The editor may have re-rendered while we waited; re-check before sending.
  if (!sameText(getInputText(editor), textToSend)) {
    await copyMaskedForManualPaste(textToSend);
    abortSend(t('abortOverwritten', 'Ô nhập đã bị trang chat ghi đè trước khi gửi, nên CHƯA gửi. Bản đã che đã được chép vào clipboard.'));
    return;
  }
  triggerSend(editor);
}

const sameText = (a, b) => normalizeComparable(a) === normalizeComparable(b);

/** Give the site's editor a few frames plus a short delay to re-render. */
async function settle() {
  await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  await sleep(250);
}

/** Put the masked text on the clipboard so the user can paste it themselves. */
async function copyMaskedForManualPaste(text) {
  try {
    await navigator.clipboard?.writeText(text);
  } catch (err) {
    console.error('[PII Shield] clipboard write failed:', err);
  }
}

/** Tell the user a send was cancelled for safety (never silently drop it). */
function abortSend(message) {
  console.error(`[PII Shield] ${message}`);
  const note = showNote(`${t('extName', 'PII Shield')}: ${message}`, 'alert');
  setTimeout(() => note.remove(), 9000);
}

/** Small paper note in the corner. Text only, never markup. */
function showNote(message, role) {
  const note = document.createElement('div');
  note.setAttribute('role', role);
  note.textContent = message;
  Object.assign(note.style, {
    position: 'fixed', right: '16px', bottom: '16px', zIndex: '2147483647',
    maxWidth: '360px', padding: '12px 16px', border: '1.5px solid #55524a',
    borderRadius: '14px 4px 12px 5px / 5px 13px 4px 14px',
    background: '#fbf8ef', color: '#37352f', font: '14px/20px system-ui, sans-serif',
    boxShadow: '0 2px 8px rgba(0,0,0,.25)',
  });
  document.body.appendChild(note);
  return note;
}

/**
 * Load the name/address model as soon as the user starts typing. Loading takes
 * several seconds, and used to start only when the first message was sent.
 */
let warmedUp = false;
function onInputCapture(event) {
  if (warmedUp || !isInEditor(event.target, findEditor(document, adapter))) return;
  warmedUp = true;
  const runtime = globalThis.chrome?.runtime;
  if (!runtime?.id) return;
  // Only a head start: if it fails, the send itself loads the model again.
  runtime.sendMessage({ to: 'background', action: 'warmup', requestId: 'warmup' }).catch(() => {});
}

function openPreview(context, segments, modelError) {
  modalOpen = true;
  const modal = createPreviewModal({
    segments,
    warning: modelError
      ? t('modelWarn', 'Chưa dùng được mô hình nhận diện tên/địa chỉ. $1', [modelError])
      : null,
    onSendMasked: () => {
      modalOpen = false;
      void applyAndSend(context, context.maskedText, { masked: true });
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
  let waitingNote = null;
  // The send is on hold while we look; say so when it takes longer than a blink.
  const waitingTimer = setTimeout(() => {
    waitingNote = showNote(t('checking', 'Đang kiểm tra thông tin riêng trong tin nhắn…'), 'status');
  }, 400);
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
    // rules above). Fail CLOSED: never send unexamined text just because
    // detection blew up — the whole point of the extension is that raw PII
    // must not leave. The editor content is untouched and the user is told
    // plainly, so they can retry or copy the text themselves.
    console.error('[PII Shield] detection failed, NOT sending:', err);
    abortSend(t('abortCheckFail', 'Không kiểm tra được nội dung nên CHƯA gửi. Hãy thử gửi lại, hoặc sao chép nội dung để tự gửi nếu cần.'));
  } finally {
    clearTimeout(waitingTimer);
    waitingNote?.remove();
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
  document.addEventListener('input', onInputCapture, true);

  // Restore placeholders in AI replies for local display only. Reuses the
  // exact same in-memory placeholderSession as the masking flow above;
  // replacements swap text-node nodeValue in place and send nothing.
  // The observer root is a stable ancestor (<main>/<body>); the
  // shouldRestore filter keeps it assistant-only so the user's own sent
  // bubbles keep showing exactly what was sent (the placeholder).
  const responseSelector = adapter?.responseSelectors?.join(', ') || null;
  const isInAssistantReply = (node) => {
    if (!responseSelector || !node) return true;
    const el = node.nodeType === 3 ? node.parentElement : node;
    if (!el) return false;
    try {
      if (el.closest?.(responseSelector)) return true;
      if (node.nodeType === 1 && node.querySelector?.(responseSelector)) return true;
      return false;
    } catch {
      return true; // a selector the engine rejects must not disable restore
    }
  };
  attachRestoreObserver(findResponseContainer(document, adapter), {
    getMapping: () => getMapping(placeholderSession),
    shouldRestore: isInAssistantReply,
  });
}
