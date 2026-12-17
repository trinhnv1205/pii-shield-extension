// Options page: per-type toggles, allow/deny keyword lists, and learning
// from example text. Persists SETTINGS ONLY (one chrome.storage.local key via
// settings.js). Never saves chat text, the pasted learning sample, detected
// spans, or the placeholder mapping. The live detection path re-reads these
// settings per request, so changes take effect without reloading the chat tab.

import {
  SETTING_TYPES,
  createSettingsStore,
  normalizeSettings,
  parseKeywordList,
} from '../offscreen/settings.js';
import {
  BROAD_MATCH_WARNING,
  buildCandidates,
  candidatesToChanges,
} from '../offscreen/learn.js';

import { applyI18n, t } from '../shared/i18n.js';

applyI18n(document, 'optTitle');

const STATUS_CLEAR_MS = 3000;

const store = createSettingsStore();

const togglesContainer = document.getElementById('type-toggles');
const allowlistEl = document.getElementById('allowlist');
const denylistEl = document.getElementById('denylist');
const saveButton = document.getElementById('save');
const statusEl = document.getElementById('status');

const learnSampleEl = document.getElementById('learn-sample');
const learnExtraEl = document.getElementById('learn-extra');
const learnAnalyzeButton = document.getElementById('learn-analyze');
const learnAddButton = document.getElementById('learn-add');
const learnResultsEl = document.getElementById('learn-results');
const learnedListEl = document.getElementById('learned-list');

const checkboxByType = new Map();
for (const { type, label } of SETTING_TYPES) {
  const labelEl = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'switch';
  checkbox.dataset.piiType = type;
  labelEl.append(document.createTextNode(t('type_' + type, label)), checkbox);
  togglesContainer.appendChild(labelEl);
  checkboxByType.set(type, checkbox);
}

// The saved settings as last loaded or saved. Learned patterns live here
// (they have no form field), so every save must carry them forward.
let current = normalizeSettings(null);
let candidates = [];

function render(settings) {
  current = settings;
  for (const { type } of SETTING_TYPES) {
    checkboxByType.get(type).checked = settings.enabled[type] !== false;
  }
  allowlistEl.value = settings.allowlist.join('\n');
  denylistEl.value = settings.denylist.join('\n');
  renderLearned();
}

function readForm(extra = {}) {
  const enabled = {};
  for (const { type } of SETTING_TYPES) {
    enabled[type] = checkboxByType.get(type).checked;
  }
  return normalizeSettings({
    enabled,
    allowlist: parseKeywordList(allowlistEl.value),
    denylist: parseKeywordList(denylistEl.value),
    patterns: current.patterns,
    ...extra,
  });
}

let statusTimer = null;
function showStatus(message, { error = false } = {}) {
  clearTimeout(statusTimer);
  statusEl.textContent = message;
  statusEl.classList.toggle('error', error);
  // Clear success messages after a few seconds; keep errors until the next save.
  if (!error) {
    statusTimer = setTimeout(() => {
      statusEl.textContent = '';
    }, STATUS_CLEAR_MS);
  }
}

async function persist(settings) {
  const saved = await store.save(settings);
  render(saved);
  return saved;
}

saveButton.addEventListener('click', async () => {
  saveButton.disabled = true;
  try {
    await persist(readForm());
    showStatus(t('statusSaved', 'Đã lưu cài đặt.'));
  } catch (err) {
    console.error('[PII Shield] saving settings failed:', err);
    showStatus(t('statusSaveFail', 'Không lưu được cài đặt. Hãy thử lại.'), { error: true });
  } finally {
    saveButton.disabled = false;
  }
});

// ---- Learning from example text -------------------------------------------

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function proposalText(candidate) {
  return candidate.kind === 'regex' ? candidate.source : t('keywordPrefix', 'từ khóa: $1', [candidate.keyword]);
}

function renderCandidates() {
  learnResultsEl.replaceChildren();
  learnAddButton.disabled = candidates.length === 0;
  if (candidates.length === 0) {
    learnResultsEl.append(el('p', t('learnNone', 'Không tìm thấy giá trị nào để học. Thử thêm giá trị vào ô "Giá trị khác".'), 'hint'));
    return;
  }

  const table = el('table');
  const head = el('tr');
  for (const title of [t('thChoose', 'Chọn'), t('thType', 'Loại'), t('thValue', 'Giá trị'), t('thRule', 'Quy tắc đề xuất'), t('thMatches', 'Khớp trong mẫu')]) {
    head.append(el('th', title));
  }
  table.append(el('thead'));
  table.querySelector('thead').append(head);

  const body = el('tbody');
  for (const candidate of candidates) {
    const row = el('tr');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.checked = true;
    checkbox.dataset.candidateId = candidate.id;
    checkbox.addEventListener('change', updateWarnings);
    const checkCell = el('td');
    checkCell.append(checkbox);

    const ruleCell = el('td');
    ruleCell.append(el('code', proposalText(candidate)));
    if (candidate.broad) {
      ruleCell.append(el('p', t('learnBroad', 'Mẫu này khớp hơn $1 lần, có thể quá rộng.', [BROAD_MATCH_WARNING]), 'learn-warning'));
    }

    row.append(
      checkCell,
      el('td', candidate.type),
      el('td', candidate.value),
      ruleCell,
      el('td', String(candidate.count)),
    );
    body.append(row);
  }
  table.append(body);
  learnResultsEl.append(table);
}

function updateWarnings() {
  // Warnings are already rendered per candidate; this only refreshes the
  // "add" button so an empty selection cannot be submitted.
  const anyChecked = [...learnResultsEl.querySelectorAll('input[data-candidate-id]')].some((c) => c.checked);
  learnAddButton.disabled = !anyChecked;
}

function selectedIds() {
  return [...learnResultsEl.querySelectorAll('input[data-candidate-id]')]
    .filter((c) => c.checked)
    .map((c) => c.dataset.candidateId);
}

learnAnalyzeButton.addEventListener('click', () => {
  candidates = buildCandidates(learnSampleEl.value, learnExtraEl.value);
  renderCandidates();
  showStatus(candidates.length ? t('statusFound', 'Tìm thấy $1 giá trị.', [candidates.length]) : '');
});

learnAddButton.addEventListener('click', async () => {
  const ids = selectedIds();
  if (ids.length === 0) return;
  const changes = candidatesToChanges(candidates, ids);
  const denylistWithKeywords = [...parseKeywordList(denylistEl.value), ...changes.keywords];
  learnAddButton.disabled = true;
  try {
    await persist(
      readForm({
        patterns: [...current.patterns, ...changes.patterns.map((p) => ({ source: p.source, label: p.label }))],
        denylist: denylistWithKeywords,
      }),
    );
    // The sample and proposals are not kept after they are saved.
    learnSampleEl.value = '';
    learnExtraEl.value = '';
    candidates = [];
    renderCandidates();
    showStatus(t('statusAdded', 'Đã thêm $1 quy tắc và $2 từ khóa.', [changes.patterns.length, changes.keywords.length]));
  } catch (err) {
    console.error('[PII Shield] saving learned rules failed:', err);
    showStatus(t('statusAddFail', 'Không thêm được quy tắc. Hãy thử lại.'), { error: true });
    learnAddButton.disabled = false;
  }
});

function renderLearned() {
  learnedListEl.replaceChildren();
  if (current.patterns.length === 0) {
    learnedListEl.append(el('li', t('learnedEmpty', 'Chưa có mẫu nào.')));
    return;
  }
  current.patterns.forEach((pattern, index) => {
    const item = el('li');
    const text = el('span');
    text.append(el('strong', pattern.label || 'CUSTOM'), document.createTextNode(' '), el('code', pattern.source));
    const remove = el('button', t('btnDelete', 'Xóa'));
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      const remaining = current.patterns.filter((_, i) => i !== index);
      try {
        await persist(readForm({ patterns: remaining }));
        showStatus(t('statusDeleted', 'Đã xóa mẫu.'));
      } catch (err) {
        console.error('[PII Shield] removing learned rule failed:', err);
        showStatus(t('statusDeleteFail', 'Không xóa được mẫu. Hãy thử lại.'), { error: true });
      }
    });
    item.append(text, remove);
    learnedListEl.append(item);
  });
}

render(await store.load());
