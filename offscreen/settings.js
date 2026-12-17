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
import { escapeRegexLiteral } from '../rules/pattern-gen.js';
import { createMemoryStorage } from './model-loader.js';

// Learned regex patterns: bounded so a bad or huge saved list can't slow every send.
export const MAX_PATTERNS = 50;
export const MAX_PATTERN_SOURCE_LENGTH = 200;
export const MAX_PATTERN_LABEL_LENGTH = 60;
// Per-pattern cap on matches in one text (guards against pathological input).
export const MAX_PATTERN_MATCHES = 500;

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
  patterns: Object.freeze([]),
});

/**
 * Heuristic guard against catastrophic backtracking shapes: a quantified
 * group whose body already contains a quantifier (`(a+)+$`, `(\d+\s?)*`) or
 * a quantified alternation whose branches start with the same token
 * (`(a|aa)+$`). JS regexes have no execution timeout, so one such stored
 * pattern would hang detection — and with it every send — forever
 * (verified in Chrome: the tab froze). Generated learned patterns never
 * have this shape: bounded classes only, lookarounds never quantified,
 * and the alternatives group is never quantified. Escapes and character
 * classes are scanned as single atoms.
 */
export function hasCatastrophicShape(source) {
  const frames = [{ quant: false, branches: [null] }]; // branches: first token of each '|' branch
  let lastClosed = null; // frame popped by the latest ')', candidate for a following quantifier
  let inClass = false;
  const top = () => frames[frames.length - 1];
  const noteBranchStart = (token) => {
    const f = top();
    if (f.branches[f.branches.length - 1] === null) f.branches[f.branches.length - 1] = token;
  };
  // Returns true when the quantifier just seen makes the pattern dangerous.
  const noteQuantifier = () => {
    if (lastClosed) {
      const f = lastClosed;
      lastClosed = null;
      const dupBranchStart = f.branches.some((b, i) => b !== null && f.branches.indexOf(b) !== i);
      if (f.quant || dupBranchStart) return true;
    }
    top().quant = true;
    return false;
  };

  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inClass) {
      if (ch === '\\') i++; // skip the escaped char as part of this atom
      else if (ch === ']') { inClass = false; lastClosed = null; }
      continue;
    }
    if (ch === '\\') {
      noteBranchStart(`\\${source[i + 1] ?? ''}`);
      i++; // consume the escaped char
      lastClosed = null;
      continue;
    }
    if (ch === '[') {
      noteBranchStart('[');
      inClass = true;
      lastClosed = null;
      continue;
    }
    if (ch === '(') {
      noteBranchStart('(');
      frames.push({ quant: false, branches: [null] });
      lastClosed = null;
      // Consume a group header so its '?' is not read as a quantifier:
      // (?: (?= (?! (?<= (?<! (?<name>
      if (source[i + 1] === '?') {
        let j = i + 2;
        if (source[j] === '<') {
          if (source[j + 1] === '=' || source[j + 1] === '!') j += 2; // lookbehind
          else {
            const close = source.indexOf('>', j); // named group: header ends at '>'
            j = close === -1 ? source.length : close + 1;
          }
        } else {
          j += 1; // ':' | '=' | '!'
        }
        i = j - 1;
      }
      continue;
    }
    if (ch === ')') {
      lastClosed = frames.length > 1 ? frames.pop() : { quant: false, branches: [null] };
      continue;
    }
    if (ch === '|') {
      top().branches.push(null);
      lastClosed = null;
      continue;
    }
    if (ch === '*' || ch === '+' || ch === '?') {
      if (noteQuantifier()) return true;
      if (source[i + 1] === '?') i++; // lazy marker belongs to the same quantifier
      continue;
    }
    if (ch === '{') {
      const m = /^\{\d+(?:,\d*)?\}/.exec(source.slice(i));
      if (m) {
        if (noteQuantifier()) return true;
        i += m[0].length - 1;
        if (source[i + 1] === '?') i++;
        continue;
      }
      noteBranchStart(ch);
      lastClosed = null;
      continue;
    }
    noteBranchStart(ch);
    lastClosed = null;
  }
  return false;
}

/**
 * Compile a stored pattern source with the `u` flag, or return null when it is
 * unusable: not a string, too long, not valid syntax, able to match an
 * empty string (which would produce zero-width spans), or shaped for
 * catastrophic backtracking (see hasCatastrophicShape).
 */
export function compilePattern(source) {
  if (typeof source !== 'string') return null;
  const trimmed = source.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_PATTERN_SOURCE_LENGTH) return null;
  let regex;
  try {
    regex = new RegExp(trimmed, 'gu');
  } catch {
    return null;
  }
  if (hasCatastrophicShape(trimmed)) return null;
  regex.lastIndex = 0;
  const emptyMatch = regex.exec('');
  if (emptyMatch && emptyMatch[0].length === 0) return null;
  return regex;
}

/** Keep only valid, unique patterns: `{ source, label }` objects, capped in count. */
export function normalizePatterns(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const patterns = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const source = typeof item.source === 'string' ? item.source.trim() : '';
    if (!source || seen.has(source) || !compilePattern(source)) continue;
    seen.add(source);
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, MAX_PATTERN_LABEL_LENGTH) : '';
    patterns.push({ source, label });
    if (patterns.length >= MAX_PATTERNS) break;
  }
  return patterns;
}

/** Every match of every learned pattern, as CUSTOM spans. Zero-width matches are skipped. */
export function findPatternSpans(text, patterns) {
  if (typeof text !== 'string' || !Array.isArray(patterns)) return [];
  const spans = [];
  for (const pattern of normalizePatterns(patterns)) {
    const regex = compilePattern(pattern.source);
    if (!regex) continue;
    let matches = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1; // step past a zero-width match instead of looping forever
        continue;
      }
      spans.push({ type: 'CUSTOM', text: match[0], start: match.index, end: match.index + match[0].length });
      matches += 1;
      if (matches >= MAX_PATTERN_MATCHES) break;
    }
  }
  return spans.sort((a, b) => a.start - b.start || b.end - a.end);
}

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
    patterns: normalizePatterns(src.patterns),
  };
}

/**
 * Every occurrence of every keyword in `text`, as CUSTOM spans.
 * Search runs as a case-insensitive regex on the ORIGINAL text so offsets
 * stay correct even when case folding changes length (e.g. 'İ'.toLowerCase()
 * is two code units — indexing a lowercased copy would shift every later
 * span and mask the wrong slice). Overlapping occurrences are reported.
 */
export function findKeywordSpans(text, keywords, type = 'CUSTOM') {
  if (typeof text !== 'string' || !Array.isArray(keywords)) return [];
  const spans = [];
  for (const keyword of keywords) {
    const term = String(keyword).trim();
    if (!term) continue;
    let regex;
    try {
      regex = new RegExp(escapeRegexLiteral(term), 'giu');
    } catch {
      continue;
    }
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match[0].length === 0) {
        regex.lastIndex += 1; // cannot happen for a non-empty literal; guard anyway
        continue;
      }
      spans.push({ type, text: match[0], start: match.index, end: match.index + match[0].length });
      regex.lastIndex = match.index + 1; // overlapping occurrences, like indexOf(term, index + 1)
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
  const custom = [...findKeywordSpans(text, settings.denylist), ...findPatternSpans(text, settings.patterns)];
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
