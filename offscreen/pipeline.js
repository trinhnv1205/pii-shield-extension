// Combining layer 1 (rules) and layer 2 (model) into one span list.
// Pure logic (the model detector is injected), so this is unit-testable
// without loading ONNX or touching chrome.* APIs.

import { detectAll as detectRuleSpans } from '../rules/index.js';
import { mergeOverlappingSpans } from '../rules/merge.js';
import { applySettingsToSpans } from './settings.js';

// Labels reported by @newmean-ai/pii (its `Label` type) mapped onto the
// span-type names used by rules/. Level-2 labels fold into their family.
export const MODEL_LABEL_TYPES = {
  PERSON: 'PERSON',
  PERSON_L2: 'PERSON',
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
  ADDRESS: 'ADDRESS',
  ID_NUMBER: 'ID_NUMBER',
  FINANCIAL: 'FINANCIAL',
  ORG: 'ORG',
  USERNAME: 'USERNAME',
  URL: 'URL',
  URL_L2: 'URL',
  DATE_OF_BIRTH: 'DATE_OF_BIRTH',
  SECRET: 'SECRET',
};

export function modelLabelToType(label) {
  if (typeof label !== 'string' || label.length === 0) return null;
  return MODEL_LABEL_TYPES[label] ?? label.toUpperCase();
}

/**
 * @newmean-ai/pii spans are { start, end, label, source } with UTF-16
 * offsets. Normalize them to rule-style spans { type, text, start, end },
 * dropping anything malformed or out of bounds.
 */
export function normalizeModelSpans(text, modelSpans) {
  if (!Array.isArray(modelSpans)) return [];
  const spans = [];
  for (const span of modelSpans) {
    if (!span || typeof span !== 'object') continue;
    const type = modelLabelToType(span.label);
    const { start, end } = span;
    if (!type) continue;
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    if (start < 0 || end > text.length || end <= start) continue;
    spans.push({ type, text: text.slice(start, end), start, end });
  }
  return spans;
}

/** Merge rule spans and raw model spans; overlaps prefer the longer span. */
export function combineDetections(text, ruleSpans, modelSpans) {
  return mergeOverlappingSpans([...ruleSpans, ...normalizeModelSpans(text, modelSpans)]);
}

/**
 * Full layer-1 + layer-2 detection for one text.
 * `modelDetector` is an async (text) => raw model spans function, or null
 * for rules-only. If the model fails, the rule spans are still returned and
 * the failure is reported in `modelError` (masking degrades, never opens).
 * When `settings` is provided it is applied last: disabled types are
 * dropped, allowlisted terms are skipped, denylisted terms become CUSTOM.
 *
 * @returns {Promise<{ spans: Array, modelError: string|null }>}
 */
export async function detectPii(text, { modelDetector = null, settings = null } = {}) {
  const apply = (spans) => (settings == null ? spans : applySettingsToSpans(text, spans, settings));
  const ruleSpans = detectRuleSpans(text); // throws TypeError on non-string
  if (modelDetector === null) {
    return { spans: apply(ruleSpans), modelError: null };
  }
  try {
    const modelSpans = await modelDetector(text);
    return { spans: apply(combineDetections(text, ruleSpans, modelSpans)), modelError: null };
  } catch (err) {
    return { spans: apply(ruleSpans), modelError: err instanceof Error ? err.message : String(err) };
  }
}
