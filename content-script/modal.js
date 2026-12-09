// Preview modal (Shadow DOM): shows the masked text with each placeholder
// highlighted/colored by type, and three choices —
//   "Gửi bản đã che" (default, auto-focused), "Gửi bản gốc", "Hủy".
// All user text is inserted with textContent/createTextNode only, never
// innerHTML, so detected values (or lookalikes) cannot inject markup.
//
// DOM construction goes through the `doc` parameter (default: the real
// document) so the structure logic stays reviewable; the data it renders
// comes from the pure segment builder in placeholders.js.

export const TYPE_COLORS = {
  EMAIL: '#bfdbfe',
  PHONE: '#bbf7d0',
  CCCD: '#fecaca',
  CMND: '#fecaca',
  CARD: '#fde68a',
  IBAN: '#fde68a',
  API_KEY: '#e9d5ff',
  PERSON: '#bfdbfe',
  ADDRESS: '#d9f99d',
  ID_NUMBER: '#fecaca',
  FINANCIAL: '#fde68a',
  ORG: '#e5e7eb',
  USERNAME: '#e0e7ff',
  URL: '#cffafe',
  DATE_OF_BIRTH: '#fae8ff',
  SECRET: '#e9d5ff',
};

const STYLE_TEXT = `
  .overlay {
    position: fixed; inset: 0; z-index: 2147483647;
    background: rgba(0, 0, 0, 0.45);
    display: flex; align-items: center; justify-content: center;
    font-family: sans-serif;
  }
  .dialog {
    background: #fff; color: #111;
    width: min(680px, 92vw); max-height: 86vh;
    display: flex; flex-direction: column;
    border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.35);
    overflow: hidden;
  }
  .dialog h2 { font-size: 16px; margin: 0; padding: 14px 18px 0; }
  .preview-text {
    margin: 12px 18px; padding: 12px;
    border: 1px solid #e5e7eb; border-radius: 8px;
    background: #f9fafb; overflow-y: auto;
    white-space: pre-wrap; word-break: break-word;
    font-size: 14px; line-height: 1.5;
  }
  .pii-mark { border-radius: 4px; padding: 0 3px; font-weight: 600; }
  .warning {
    margin: 0 18px 10px; padding: 8px 10px;
    background: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px;
    font-size: 12px; color: #9a3412;
  }
  .actions {
    display: flex; gap: 10px; justify-content: flex-end;
    padding: 0 18px 16px;
  }
  .actions button {
    font-size: 14px; padding: 9px 16px; border-radius: 8px;
    border: 1px solid #d1d5db; background: #fff; cursor: pointer;
  }
  .actions button.primary { background: #111827; color: #fff; border-color: #111827; }
  .actions button:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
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
  dialog.setAttribute('aria-label', 'Xem trước nội dung đã che');

  const heading = doc.createElement('h2');
  heading.textContent = 'Xem trước nội dung đã che';
  dialog.appendChild(heading);

  const preview = doc.createElement('div');
  preview.className = 'preview-text';
  for (const segment of segments) {
    if (segment.kind === 'placeholder') {
      const mark = doc.createElement('mark');
      mark.className = 'pii-mark';
      mark.dataset.type = segment.type;
      mark.title = segment.type;
      mark.style.background = TYPE_COLORS[segment.type] ?? '#e5e7eb';
      mark.textContent = segment.text;
      preview.appendChild(mark);
    } else {
      preview.appendChild(doc.createTextNode(segment.text));
    }
  }
  dialog.appendChild(preview);

  if (warning) {
    const note = doc.createElement('div');
    note.className = 'warning';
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

  const maskedButton = makeButton('Gửi bản đã che', 'primary', onSendMasked);
  const originalButton = makeButton('Gửi bản gốc', '', onSendOriginal);
  const cancelButton = makeButton('Hủy', '', onCancel);
  actions.append(maskedButton, originalButton, cancelButton);
  dialog.appendChild(actions);
  overlay.appendChild(dialog);
  shadow.appendChild(overlay);

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) finish(onCancel);
  });
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') finish(onCancel);
    event.stopPropagation();
  });
  host.addEventListener('click', (event) => {
    event.stopPropagation();
  });

  function show() {
    doc.getElementById?.('pii-shield-preview-host')?.remove();
    doc.body.appendChild(host);
    maskedButton.focus(); // default action: sending the masked text
  }

  function close() {
    host.remove();
  }

  return { host, show, close };
}
