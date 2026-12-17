// Learning from example text: find sensitive values in a pasted sample and
// propose a rule for each one (a regex when the value has an ID-like shape,
// a keyword when it is a word such as a name). Pure logic, no DOM and no
// storage — the sample is never persisted by this module or its callers.

import { detectAll } from '../rules/index.js';
import { inferPattern } from '../rules/pattern-gen.js';
import { findKeywordSpans, findPatternSpans } from './settings.js';

/** Matches above this count in the sample get a "may be too broad" warning. */
export const BROAD_MATCH_WARNING = 20;

/**
 * Candidates from a sample plus extra user-typed values (one per line).
 * Duplicates (case-insensitive) collapse into one candidate.
 *
 * @returns {Array<{id:string, type:string, value:string, kind:'regex'|'keyword', source?:string, keyword?:string, count:number, broad:boolean}>}
 */
export function buildCandidates(sample, extraText = '') {
  const text = typeof sample === 'string' ? sample : '';
  const found = [];

  for (const span of detectAll(text)) {
    found.push({ type: span.type, value: span.text });
  }
  for (const line of String(extraText ?? '').split(/\r?\n/)) {
    const value = line.trim();
    if (value) found.push({ type: 'CUSTOM', value });
  }

  const seen = new Set();
  const candidates = [];
  for (const item of found) {
    const key = item.value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const proposal = inferPattern(item.value);
    if (!proposal) continue; // too short / too long: nothing sensible to propose

    const candidate =
      proposal.kind === 'regex'
        ? { id: `r${candidates.length}`, type: item.type, value: item.value, kind: 'regex', source: proposal.source }
        : { id: `k${candidates.length}`, type: item.type, value: item.value, kind: 'keyword', keyword: proposal.keyword };

    const count = countMatches(text, candidate);
    candidates.push({ ...candidate, count, broad: count > BROAD_MATCH_WARNING });
  }
  return candidates;
}

/** How many times a candidate's rule matches the sample. */
export function countMatches(sample, candidate) {
  if (typeof sample !== 'string' || !candidate) return 0;
  if (candidate.kind === 'regex') {
    return findPatternSpans(sample, [{ source: candidate.source, label: '' }]).length;
  }
  return findKeywordSpans(sample, [candidate.keyword]).length;
}

/**
 * Turn the chosen candidates into settings changes.
 * Regex candidates become learned patterns (label = detected type);
 * keyword candidates become denylist keywords.
 *
 * @returns {{patterns: Array<{source:string,label:string}>, keywords: string[]}}
 */
export function candidatesToChanges(candidates, selectedIds) {
  const chosen = new Set(selectedIds ?? []);
  const patterns = [];
  const keywords = [];
  for (const c of candidates ?? []) {
    if (!chosen.has(c.id)) continue;
    if (c.kind === 'regex') patterns.push({ source: c.source, label: c.type });
    else keywords.push(c.keyword);
  }
  return { patterns, keywords };
}
