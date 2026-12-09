// User settings: per-type on/off toggles + custom allow/deny lists.
//
// Settings are the ONLY thing besides the verified model binary that this
// extension writes to chrome.storage.local (single key below). Chat text,
// detected spans, and the placeholder mapping are never stored — the
// allow/deny keywords here are user-entered configuration terms, not
// captured content. This module is pure logic plus a thin storage adapter
// (injectable for tests), shared by the options page, the offscreen
// pipeline, and the content script's rules-only fallback.

import { mergeOverlappingSpans } from '../rules/merge.js';
import { createMemoryStorage } from './model-loader.js';

export const SETTINGS_STORAGE_KEY = 'piiShieldSettings.v1';

export const SETTING_TYPES = [
  { type: 'EMAIL', label: 'Email' },
  { type: 'PHONE', label: 'Điện thoại (PHONE)' },
  { type: 'CCCD', label: 'CCCD' },
  { type: 'CMND', label: 'CMND' },
  { type: 'CARD', label: 'Thẻ ngân hàng (CARD)' },
  { type: 'IBAN', label: 'Tài khoản / IBAN (IBAN)' },
  { type: 'API_KEY', label: 'API key / token (API_KEY)' },
  { type: 'PERSON', label: 'Tên người (PERSON)' },
  { type: 'ADDRESS', label: 'Địa chỉ (ADDRESS)' },
  { type: 'ID_NUMBER', label: 'Số định danh (ID_NUMBER)' },
  { type: 'FINANCIAL', label: 'Tài chính (FINANCIAL)' },
  { type: 'ORG', label: 'Tổ chức (ORG)' },
  { type: 'USERNAME', label: 'Tên người dùng (USERNAME)' },
  { type: 'URL', label: 'Đường dẫn (URL)' },
  { type: 'DATE_OF_BIRTH', label: 'Ngày sinh (DATE_OF_BIRTH)' },
  { type: 'SECRET', label: 'Bí mật / khóa (SECRET)' },
];

export const DEFAULT_SETTINGS = Object.freeze({
  enabled: Object.freeze(Object.fromEntries(SETTING_TYPES.map(({ type }) => [type, true]))),
  allowlist: Object.freeze([]),
  denylist: Object.freeze([]),
});

/** Parse comma/newline-separated keywords (or an array) into a clean list. */
export function parseKeywordList(input) {
  const parts = Array.isArray(input)
    ? input.flatMap((v) => String(v ?? '').split(/[\n,]+/))
    : typeof input === 'string'
      ? input.split(/[\n,]+/)
      : [];
  const seen = new Set();
  const keywords = [];
  for (const part of parts) {
    const term = part.trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(term);
  }
  return keywords;
}

/** Coerce arbitrary stored data into a complete, safe settings object. */
export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const enabled = {};
  for (const { type } of SETTING_TYPES) {
    // Only an explicit `false` disables a type; anything else means "on".
    enabled[type] = src.enabled?.[type] !== false;
  }
  return {
    enabled,
    allowlist: parseKeywordList(src.allowlist),
    denylist: parseKeywordList(src.denylist),
  };
}

/** Every occurrence of every keyword in `text`, as CUSTOM spans. */
export function findKeywordSpans(text, keywords, type = 'CUSTOM') {
  if (typeof text !== 'string' || !Array.isArray(keywords)) return [];
  const haystack = text.toLowerCase();
  const spans = [];
  for (const keyword of keywords) {
    const term = String(keyword).trim().toLowerCase();
    if (!term) continue;
    let index = haystack.indexOf(term);
    while (index !== -1) {
      spans.push({ type, text: text.slice(index, index + term.length), start: index, end: index + term.length });
      index = haystack.indexOf(term, index + 1);
    }
  }
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * Apply settings to a span list:
 *  - spans whose type is toggled off are dropped;
 *  - spans whose text contains an allowlisted term are dropped;
 *  - every denylist occurrence is added as a CUSTOM span (then merged with
 *    the prefer-longer overlap rule, like all other spans).
 */
export function applySettingsToSpans(text, spans, rawSettings) {
  const settings = normalizeSettings(rawSettings);
  const allowTerms = settings.allowlist.map((t) => t.toLowerCase());
  const kept = (Array.isArray(spans) ? spans : []).filter((span) => {
    if (!span || typeof span.type !== 'string') return false;
    if (settings.enabled[span.type] === false) return false;
    const value = typeof span.text === 'string' && span.text ? span.text : text.slice(span.start, span.end);
    const lowered = value.toLowerCase();
    return !allowTerms.some((term) => lowered.includes(term));
  });
  const custom = findKeywordSpans(text, settings.denylist);
  return mergeOverlappingSpans([...kept, ...custom]);
}

function chromeStorageAdapter() {
  const local = globalThis.chrome?.storage?.local;
  if (!local) return null;
  return {
    async get(key) {
      const result = await local.get(key);
      return result?.[key];
    },
    async set(key, value) {
      await local.set({ [key]: value });
    },
    async remove(key) {
      await local.remove(key);
    },
  };
}

/** Settings store over a {get,set,remove} adapter (default chrome.storage.local). */
export function createSettingsStore(storage) {
  const adapter = storage ?? chromeStorageAdapter() ?? createMemoryStorage();
  return {
    async load() {
      try {
        return normalizeSettings(await adapter.get(SETTINGS_STORAGE_KEY));
      } catch {
        return normalizeSettings(null);
      }
    },
    async save(settings) {
      const normalized = normalizeSettings(settings);
      await adapter.set(SETTINGS_STORAGE_KEY, normalized);
      return normalized;
    },
  };
}

export async function loadSettings(storage) {
  return createSettingsStore(storage).load();
}

export async function saveSettings(settings, storage) {
  return createSettingsStore(storage).save(settings);
}
