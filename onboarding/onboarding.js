// Onboarding page: shows how PII Shield masks a realistic paragraph, using the
// real extension code (rules-only detection, the same placeholder masking and
// the same restore function as the chat pages). Nothing typed here is saved.

import { detectPii } from '../offscreen/pipeline.js';
import { loadSettings } from '../offscreen/settings.js';
import { createPlaceholderSession, getMapping, maskText } from '../content-script/placeholders.js';
import { restoreInText } from '../content-script/restore.js';
import { PII_TONES } from '../content-script/modal.js';
import { applyI18n, t } from '../shared/i18n.js';

applyI18n(document, 'obTitle');

// Verified with detectAll: email, phones, CCCD, card, IBAN and API key are
// found by rules. The name and address need the model and are not marked here.
const SAMPLE_VI =
  'Chào anh Nguyễn Văn An, em gửi lại hồ sơ nhé.\n' +
  'Email: an.nguyen@example.com, điện thoại 0912 345 678 hoặc +84 912 345 678.\n' +
  'CCCD: 012345678901. Thẻ: 4111 1111 1111 1111.\n' +
  'Tài khoản IBAN: GB82 WEST 1234 5698 7654 32.\n' +
  'Khóa API: sk-proj-AbCdEf1234567890XyZw.\n' +
  'Địa chỉ: số 12 phố Huế, Hai Bà Trưng, Hà Nội.';

const SAMPLE_EN =
  'Hi Anna, here are the details again.\n' +
  'Email: anna.miller@example.com, phone +84 912 345 678.\n' +
  'Card: 4111 1111 1111 1111.\n' +
  'IBAN: GB82 WEST 1234 5698 7654 32.\n' +
  'API key: sk-proj-AbCdEf1234567890XyZw.\n' +
  'Address: 12 Garden Street, London.';

const SAMPLE = chrome.i18n.getUILanguage().startsWith('vi') ? SAMPLE_VI : SAMPLE_EN;

const originalEl = document.getElementById('panel-original');
const maskedEl = document.getElementById('panel-masked');
const replyEl = document.getElementById('panel-reply');
const tryInput = document.getElementById('try-input');
const openOptionsButton = document.getElementById('open-options');
const statusEl = document.getElementById('status');

// Same tonal colors as the preview modal, so the page matches what users see.
function installTones() {
  const light = Object.entries(PII_TONES).map(
    ([type, tone]) => `.pii-mark[data-type="${type}"] { background: ${tone.light[0]}; color: ${tone.light[1]}; }`,
  );
  const dark = Object.entries(PII_TONES).map(
    ([type, tone]) => `.pii-mark[data-type="${type}"] { background: ${tone.dark[0]}; color: ${tone.dark[1]}; }`,
  );
  const style = document.createElement('style');
  style.textContent = [...light, '@media (prefers-color-scheme: dark) {', ...dark, '}'].join('\n');
  document.head.appendChild(style);
}

function markFor(type, text) {
  const mark = document.createElement('mark');
  mark.className = 'pii-mark';
  mark.dataset.type = type;
  mark.title = type;
  mark.textContent = text;
  return mark;
}

// Original panel: the text as typed, with the detected spans highlighted.
function renderOriginal(text, spans) {
  originalEl.replaceChildren();
  let cursor = 0;
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    if (span.start < cursor) continue; // spans are non-overlapping after merge; guard anyway
    originalEl.append(document.createTextNode(text.slice(cursor, span.start)));
    originalEl.append(markFor(span.type, text.slice(span.start, span.end)));
    cursor = span.end;
  }
  originalEl.append(document.createTextNode(text.slice(cursor)));
}

// Masked panel: exactly what would be sent (placeholders in place of values).
function renderMasked(segments) {
  maskedEl.replaceChildren();
  for (const segment of segments) {
    if (segment.kind === 'placeholder') maskedEl.append(markFor(segment.type, segment.text));
    else maskedEl.append(document.createTextNode(segment.text));
  }
}

// Reply panel: what the AI would write (it only knows placeholders), then what
// the user sees after the local restore.
function renderReply(entries, session) {
  replyEl.replaceChildren();
  // Only mention placeholders that were actually masked in this text;
  // inventing one would show a raw "[EMAIL_1]" that was never sent/mapped.
  const parts = [];
  const emailPh = entries.find((e) => e.type === 'EMAIL')?.placeholder;
  const phonePh = entries.find((e) => e.type === 'PHONE')?.placeholder;
  if (emailPh) parts.push(t('obReplyEmail', 'email $1', [emailPh]));
  if (phonePh) parts.push(t('obReplyPhone', 'số $1', [phonePh]));
  const aiText = parts.length
    ? t('obReplyWith', 'Cảm ơn bạn! Tôi đã ghi nhận $1.', [parts.join(t('obReplyAnd', ' và '))])
    : t('obReplyNone', 'Cảm ơn bạn! Tôi đã ghi nhận những thông tin bạn gửi.');
  const restored = restoreInText(aiText, getMapping(session)).text;

  const shownLine = document.createElement('p');
  shownLine.textContent = restored;
  replyEl.append(shownLine);
}

const tryResultEl = document.getElementById('try-result');

function summarize(spans, text) {
  if (!text.trim()) return '';
  if (spans.length === 0) return t('obNoPii', 'Không có thông tin riêng nào. Bạn có thể gửi bình thường.');
  return t('obMasked', 'Đã che $1 thông tin riêng. AI sẽ không thấy chúng.', [spans.length]);
}

// Read fresh on every render (cheap, small object): caching would keep
// stale toggles for the page's lifetime and cache a transient load failure
// as "no settings" forever.
async function currentSettings() {
  return loadSettings().catch(() => null);
}

let runId = 0;
async function render(text) {
  const id = ++runId;
  const settings = await currentSettings();
  const { spans } = await detectPii(text, { modelDetector: null, settings });
  if (id !== runId) return; // a newer input superseded this run
  const session = createPlaceholderSession();
  const { segments, entries } = maskText(text, spans, session);
  renderOriginal(text, spans);
  renderMasked(segments);
  renderReply(entries, session);
  if (text === SAMPLE) tryResultEl.textContent = '';
  else tryResultEl.textContent = summarize(spans, text);
}

let debounce = null;
tryInput.addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => {
    const text = tryInput.value;
    if (text.trim()) render(text);
    else render(SAMPLE);
  }, 150);
});

openOptionsButton.addEventListener('click', () => {
  if (globalThis.chrome?.runtime?.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open('../options/options.html', '_blank');
  }
});

installTones();
render(SAMPLE);
