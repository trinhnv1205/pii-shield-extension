// Preview modal (Shadow DOM): shows the masked text with each placeholder
// highlighted/colored by type, and four choices —
//   "Gửi bản đã che" (default, auto-focused; sends the masked text),
//   "Chép bản đã che" (copies only, keeps the preview open, never sends),
//   "Gửi bản gốc", "Hủy".
// All user text is inserted with textContent/createTextNode only, never
// innerHTML, so detected values (or lookalikes) cannot inject markup.
//
// Styling follows Material Design 3 color roles (Google's current design
// system) with a light and a dark scheme chosen by prefers-color-scheme.
// No web fonts or icon fonts are loaded: the modal runs inside third-party
// pages whose CSP would block them, and SPEC forbids external calls.
//
// DOM construction goes through the `doc` parameter (default: the real
// document) so the structure logic stays reviewable; the data it renders
// comes from the pure segment builder in placeholders.js.

// Light and dark tonal pairs per PII type: [background, text].
// Dark text on light tones and light text on dark tones keeps contrast
// >= 4.5:1 in both schemes.
import { t } from '../shared/i18n.js';

export const PII_TONES = {
  EMAIL: { light: ['#d3e3fd', '#041e49'], dark: ['#1f3a66', '#d3e3fd'] },
  PERSON: { light: ['#d3e3fd', '#041e49'], dark: ['#1f3a66', '#d3e3fd'] },
  PHONE: { light: ['#c4eed0', '#072711'], dark: ['#1e4d2b', '#c4eed0'] },
  CCCD: { light: ['#f9dedc', '#410e0b'], dark: ['#5c1f1c', '#f9dedc'] },
  CMND: { light: ['#f9dedc', '#410e0b'], dark: ['#5c1f1c', '#f9dedc'] },
  ID_NUMBER: { light: ['#f9dedc', '#410e0b'], dark: ['#5c1f1c', '#f9dedc'] },
  CARD: { light: ['#fce8b2', '#3c2e00'], dark: ['#5a4a10', '#fce8b2'] },
  IBAN: { light: ['#fce8b2', '#3c2e00'], dark: ['#5a4a10', '#fce8b2'] },
  FINANCIAL: { light: ['#fce8b2', '#3c2e00'], dark: ['#5a4a10', '#fce8b2'] },
  API_KEY: { light: ['#eaddff', '#21005d'], dark: ['#4f378b', '#eaddff'] },
  SECRET: { light: ['#eaddff', '#21005d'], dark: ['#4f378b', '#eaddff'] },
  ADDRESS: { light: ['#dbf5c4', '#17330a'], dark: ['#3d5a1e', '#dbf5c4'] },
  ORG: { light: ['#e3e3e3', '#1f1f1f'], dark: ['#4a4a4a', '#e3e3e3'] },
  USERNAME: { light: ['#e0e7ff', '#1e1b4b'], dark: ['#3730a3', '#e0e7ff'] },
  URL: { light: ['#cffafe', '#083344'], dark: ['#155e75', '#cffafe'] },
  DATE_OF_BIRTH: { light: ['#fae8ff', '#4a044e'], dark: ['#701a75', '#fae8ff'] },
  // User-defined keywords and learned patterns (denylist / pattern spans).
  CUSTOM: { light: ['#e8def8', '#1d192b'], dark: ['#4a4458', '#e8def8'] },
};

/** Light-scheme background per type (kept for callers that want a flat color). */
export const TYPE_COLORS = Object.freeze(
  Object.fromEntries(Object.entries(PII_TONES).map(([type, tone]) => [type, tone.light[0]])),
);

const LIGHT_TOKENS = `
  --primary: #0b57d0;
  --on-primary: #ffffff;
  --primary-container: #d3e3fd;
  --on-primary-container: #041e49;
  --surface-container-high: #ffffff;
  --surface-container-low: #f0f4f9;
  --on-surface: #1f1f1f;
  --on-surface-variant: #444746;
  --outline: #747775;
  --outline-variant: #c4c7c5;
  --warning-container: #fce8b2;
  --on-warning-container: #3c2e00;
  --scrim: rgba(0, 0, 0, 0.32);
`;

const DARK_TOKENS = `
  --primary: #a8c7fa;
  --on-primary: #062e6f;
  --primary-container: #0842a0;
  --on-primary-container: #d3e3fd;
  --surface-container-high: #1e1f20;
  --surface-container-low: #131314;
  --on-surface: #e3e3e3;
  --on-surface-variant: #c4c7c5;
  --outline: #8e918f;
  --outline-variant: #444746;
  --warning-container: #3c2e0f;
  --on-warning-container: #fce8b2;
  --scrim: rgba(0, 0, 0, 0.6);
`;

const toneRules = (scheme) =>
  Object.entries(PII_TONES)
    .map(
      ([type, tone]) =>
        `.pii-mark[data-type="${type}"] { background: ${tone[scheme][0]}; color: ${tone[scheme][1]}; }`,
    )
    .join('\n');

const STYLE_TEXT = `
  :host {
    color-scheme: light dark;
    ${LIGHT_TOKENS}
  }
  @media (prefers-color-scheme: dark) {
    :host {
      ${DARK_TOKENS}
    }
  }

  .overlay {
    position: fixed; inset: 0; z-index: 2147483647;
    background: var(--scrim);
    display: flex; align-items: center; justify-content: center;
    font-family: "Google Sans", Roboto, system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .dialog {
    box-sizing: border-box;
    background: var(--surface-container-high);
    color: var(--on-surface);
    width: min(560px, 92vw); max-height: 86vh;
    display: flex; flex-direction: column; gap: 16px;
    padding: 24px;
    border-radius: 28px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 12px 4px rgba(0, 0, 0, 0.15);
    overflow: hidden;
  }
  .dialog h2 {
    margin: 0;
    font-size: 22px; line-height: 28px; font-weight: 400;
    letter-spacing: 0;
  }
  .preview-text {
    margin: 0; padding: 16px;
    border-radius: 16px;
    background: var(--surface-container-low);
    color: var(--on-surface);
    overflow-y: auto; min-height: 0;
    white-space: pre-wrap; word-break: break-word;
    font-size: 15px; line-height: 24px;
    cursor: copy;
  }
  .copy-hint {
    margin: -8px 0 0; font-size: 12px; line-height: 16px;
    color: var(--on-surface-variant);
  }
  .pii-mark {
    border-radius: 6px; padding: 1px 4px;
    font-weight: 500;
  }
  ${toneRules('light')}
  @media (prefers-color-scheme: dark) {
    ${toneRules('dark')}
  }
  .warning {
    margin: 0; padding: 12px 16px;
    border-radius: 12px;
    background: var(--warning-container);
    color: var(--on-warning-container);
    font-size: 13px; line-height: 18px;
  }
  .actions {
    display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;
  }
  .actions button {
    font: inherit; font-size: 14px; font-weight: 500; letter-spacing: 0.01em;
    height: 40px; padding: 0 24px;
    border-radius: 20px;
    cursor: pointer;
    transition: background-color 120ms ease, box-shadow 120ms ease;
  }
  .actions button.text {
    background: transparent; color: var(--primary); border: 0;
  }
  .actions button.outlined {
    background: transparent; color: var(--primary);
    border: 1px solid var(--outline);
  }
  .actions button.filled {
    background: var(--primary); color: var(--on-primary);
    border: 0;
  }
  .actions button:hover { box-shadow: 0 1px 2px rgba(0,0,0,.3), 0 1px 3px 1px rgba(0,0,0,.15); }
  .actions button.text:hover, .actions button.outlined:hover { background: color-mix(in srgb, var(--primary) 8%, transparent); box-shadow: none; }
  .actions button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
`;

/**
 * @param {object} opts
 * @param {Array} opts.segments  from placeholders.js maskText()
 * @param {string|null} [opts.warning]
 * @param {() => void} opts.onSendMasked
 * @param {() => void} opts.onSendOriginal
 * @param {() => void} opts.onCancel
 * @param {Document} [opts.doc]
 */
export function createPreviewModal({
  segments = [],
  warning = null,
  onSendMasked,
  onSendOriginal,
  onCancel,
  doc = globalThis.document,
}) {
  const host = doc.createElement('div');
  host.id = 'pii-shield-preview-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = doc.createElement('style');
  style.textContent = STYLE_TEXT;
  shadow.appendChild(style);

  const overlay = doc.createElement('div');
  overlay.className = 'overlay';

  const dialog = doc.createElement('div');
  dialog.className = 'dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'pii-shield-title');

  const heading = doc.createElement('h2');
  heading.id = 'pii-shield-title';
  heading.textContent = t('modalHeading', 'Xem trước nội dung đã che');
  dialog.appendChild(heading);

  const preview = doc.createElement('div');
  preview.className = 'preview-text';
  for (const segment of segments) {
    if (segment.kind === 'placeholder') {
      const mark = doc.createElement('mark');
      mark.className = 'pii-mark';
      mark.dataset.type = segment.type;
      mark.title = segment.type;
      mark.textContent = segment.text;
      preview.appendChild(mark);
    } else {
      preview.appendChild(doc.createTextNode(segment.text));
    }
  }
  dialog.appendChild(preview);

  // Copying only writes the clipboard. It never sends and never closes the
  // preview, so the user can copy, then still choose what to send.
  const copyHint = doc.createElement('div');
  copyHint.className = 'copy-hint';
  copyHint.setAttribute('role', 'status');
  copyHint.textContent = t('modalCopyHint', 'Bấm vào nội dung để chép toàn bộ bản đã che');
  const maskedFullText = segments.map((segment) => segment.text).join('');
  const copyMasked = async () => {
    try {
      await doc.defaultView?.navigator?.clipboard?.writeText(maskedFullText);
      copyHint.textContent = t('modalCopied', 'Đã chép bản đã che vào clipboard. Ô chat chưa gửi gì.');
    } catch {
      copyHint.textContent = t('modalCopyFail', 'Không chép được. Hãy chọn và sao chép thủ công.');
    }
  };
  preview.addEventListener('click', copyMasked);
  dialog.appendChild(copyHint);

  if (warning) {
    const note = doc.createElement('div');
    note.className = 'warning';
    note.setAttribute('role', 'status');
    note.textContent = warning;
    dialog.appendChild(note);
  }

  const actions = doc.createElement('div');
  actions.className = 'actions';

  let finished = false;
  const finish = (callback) => {
    if (finished) return;
    finished = true;
    close();
    callback?.();
  };

  const makeButton = (label, className, callback) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.addEventListener('click', () => finish(callback));
    return button;
  };

  // Copy button: runs copyMasked and keeps the preview open.
  const makeCopyButton = () => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'outlined';
    button.textContent = t('modalCopyBtn', 'Chép bản đã che');
    button.addEventListener('click', () => {
      void copyMasked();
    });
    return button;
  };

  // DOM order matches visual order (left to right). Initial focus goes to
  // "Gửi bản đã che", the default action; Enter on it sends the masked text.
  const cancelButton = makeButton(t('modalCancel', 'Hủy'), 'text', onCancel);
  const copyButton = makeCopyButton();
  const originalButton = makeButton(t('modalSendOriginal', 'Gửi bản gốc'), 'outlined', onSendOriginal);
  const maskedButton = makeButton(t('modalSendMasked', 'Gửi bản đã che'), 'filled', onSendMasked);
  actions.append(cancelButton, copyButton, originalButton, maskedButton);
  dialog.appendChild(actions);
  overlay.appendChild(dialog);
  shadow.appendChild(overlay);

  // Focus trap: Tab / Shift+Tab cycle inside the dialog so focus can never
  // land on the page behind the modal.
  const focusable = [cancelButton, copyButton, originalButton, maskedButton];
  function moveFocus(backwards) {
    const current = focusable.indexOf(shadow.activeElement);
    let next;
    if (current < 0) next = backwards ? focusable.length - 1 : 0;
    else if (backwards) next = current === 0 ? focusable.length - 1 : current - 1;
    else next = current === focusable.length - 1 ? 0 : current + 1;
    focusable[next].focus();
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) finish(onCancel);
  });
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      finish(onCancel);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      moveFocus(event.shiftKey);
    }
    event.stopPropagation();
  });
  host.addEventListener('click', (event) => {
    event.stopPropagation();
  });

  function show() {
    doc.getElementById?.('pii-shield-preview-host')?.remove();
    doc.body.appendChild(host);
    maskedButton.focus(); // default action: send the masked text
  }

  function close() {
    host.remove();
  }

  return { host, show, close };
}
