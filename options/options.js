// Options page: per-type toggles + allow/deny keyword lists.
// Persists SETTINGS ONLY (one chrome.storage.local key via settings.js) —
// never chat text, detected spans, or the placeholder mapping. The live
// detection path (offscreen pipeline) re-reads these settings per request,
// so changes take effect without reloading the chat tab.

import {
  SETTING_TYPES,
  createSettingsStore,
  normalizeSettings,
  parseKeywordList,
} from '../offscreen/settings.js';

const store = createSettingsStore();

const togglesContainer = document.getElementById('type-toggles');
const allowlistEl = document.getElementById('allowlist');
const denylistEl = document.getElementById('denylist');
const saveButton = document.getElementById('save');
const statusEl = document.getElementById('status');

const checkboxByType = new Map();
for (const { type, label } of SETTING_TYPES) {
  const labelEl = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.dataset.piiType = type;
  labelEl.append(checkbox, document.createTextNode(label));
  togglesContainer.appendChild(labelEl);
  checkboxByType.set(type, checkbox);
}

function render(settings) {
  for (const { type } of SETTING_TYPES) {
    checkboxByType.get(type).checked = settings.enabled[type] !== false;
  }
  allowlistEl.value = settings.allowlist.join('\n');
  denylistEl.value = settings.denylist.join('\n');
}

function readForm() {
  const enabled = {};
  for (const { type } of SETTING_TYPES) {
    enabled[type] = checkboxByType.get(type).checked;
  }
  return normalizeSettings({
    enabled,
    allowlist: parseKeywordList(allowlistEl.value),
    denylist: parseKeywordList(denylistEl.value),
  });
}

saveButton.addEventListener('click', async () => {
  const saved = await store.save(readForm());
  render(saved);
  statusEl.textContent = 'Đã lưu cài đặt.';
});

render(await store.load());
