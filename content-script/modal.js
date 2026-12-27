// Preview modal (Shadow DOM): shows the masked text with each placeholder
// highlighted/colored by type, and four choices —
//   "Gửi bản đã che" (default, auto-focused; sends the masked text),
//   "Chép bản đã che" (copies only, keeps the preview open, never sends),
//   "Gửi bản gốc", "Hủy".
// All user text is inserted with textContent/createTextNode only, never
// innerHTML, so detected values (or lookalikes) cannot inject markup.
//
// Hand-drawn pencil look (paper, uneven corners, hatched main button), shared
// with our other products, with a light and a dark scheme.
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
  --primary: #2f7d6e;
  --primary-dark: #215f53;
  --on-primary: #ffffff;
  --on-surface: #37352f;
  --on-surface-variant: #69655b;
  --outline: #55524a;
  --outline-variant: #b9b3a3;
  --warning-container: #fbe3b0;
  --on-warning-container: #4a3600;
  --paper: #fbf8ef;
  --field: rgba(255, 255, 255, .6);
  --scrim: rgba(40, 34, 24, 0.45);
`;

const DARK_TOKENS = `
  --primary: #2f7d6e;
  --primary-dark: #7cc4b4;
  --on-primary: #ffffff;
  --on-surface: #f1ecdf;
  --on-surface-variant: #c2bcae;
  --outline: #9b9586;
  --outline-variant: #5b574d;
  --warning-container: #4a3a10;
  --on-warning-container: #fbe3b0;
  --paper: #2b2925;
  --field: rgba(255, 255, 255, .06);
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
    --hand: 14px 4px 12px 5px / 5px 13px 4px 14px;
    --hatch: repeating-linear-gradient(-52deg, rgba(255, 255, 255, .17) 0 1px, transparent 1px 4px, rgba(90, 0, 10, .13) 4px 5px, transparent 5px 7px);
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
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .dialog {
    box-sizing: border-box;
    background: var(--paper);
    border: 1.5px solid var(--outline);
    color: var(--on-surface);
    width: min(640px, 92vw); max-height: 86vh;
    display: flex; flex-direction: column; gap: 16px;
    padding: 24px;
    border-radius: 22px 9px 19px 11px / 10px 20px 9px 21px;
    overflow: hidden;
  }
  .dialog h2 {
    display: flex; align-items: center; gap: 10px;
    margin: 0;
    font-size: 22px; line-height: 28px; font-weight: 700;
    letter-spacing: 0;
  }
  .dialog h2::before {
    content: ""; flex: none; width: 40px; height: 40px;
    background: url("data:image/webp;base64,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") center / contain no-repeat;
  }
  .preview-text {
    margin: 0; padding: 16px;
    border-radius: var(--hand);
    background: var(--field);
    border: 1.5px solid var(--outline);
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
    border-radius: 9px 4px 8px 5px; padding: 1px 4px;
    font-weight: 600;
  }
  ${toneRules('light')}
  @media (prefers-color-scheme: dark) {
    ${toneRules('dark')}
  }
  .warning {
    margin: 0; padding: 12px 16px;
    border-radius: var(--hand);
    background: var(--warning-container);
    color: var(--on-warning-container);
    font-size: 13px; line-height: 18px;
  }
  .actions {
    display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;
  }
  .actions button {
    font: inherit; font-size: 14px; font-weight: 600; letter-spacing: 0.01em;
    min-height: 40px; padding: 0 18px;
    border-radius: var(--hand);
    cursor: pointer;
    transition: background-color 120ms ease, box-shadow 120ms ease;
  }
  .actions button.text {
    background: transparent; color: var(--on-surface); border: 0; padding: 0 8px;
    text-decoration: underline; text-underline-offset: 4px;
  }
  .actions button.outlined {
    background: transparent; color: var(--on-surface);
    border: 1.5px solid var(--outline);
  }
  .actions button.filled {
    background: var(--primary) var(--hatch); color: var(--on-primary);
    border: 1.5px solid var(--primary-dark);
  }
  .actions button.text:hover, .actions button.outlined:hover { background: color-mix(in srgb, var(--on-surface) 8%, transparent); }
  .actions button:focus-visible { outline: 2px dashed var(--on-surface); outline-offset: 2px; }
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
