// Turn example sensitive values into reusable patterns.
//
// Pure and DOM-free. The idea: the user pastes a value such as
// "NV-2024-0012" and we generalise its *shape* into a regex
// (`NV-\d{4}-\d{4}`), so other employee IDs in the same format get masked
// too. Values that are mostly words (names, street addresses) cannot be
// shaped that way — `\p{L}+` would match almost any text — so they become
// plain keywords instead.
//
// Generated patterns only use fixed or bounded character classes, so they
// run in linear time. They are compiled with the `u` flag, and boundaries
// use Unicode letter classes because `\b` ignores Vietnamese letters.

/** Boundaries that keep a match from sitting inside a longer word or number. */
export const PATTERN_PREFIX = '(?<![\\p{L}\\d])';
export const PATTERN_SUFFIX = '(?![\\p{L}\\d])';

const MIN_EXAMPLE_LENGTH = 3;
const MAX_EXAMPLE_LENGTH = 200;

/** Escape regex syntax for the `u` flag. Only syntax characters may be escaped there. */
export function escapeRegexLiteral(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Decide how a single example should be handled.
 * @returns {{kind: 'regex'|'keyword'|'invalid', value: string}}
 */
export function classifyValue(value) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length < MIN_EXAMPLE_LENGTH || trimmed.length > MAX_EXAMPLE_LENGTH) {
    return { kind: 'invalid', value: trimmed };
  }
  const hasDigit = /\d/.test(trimmed);
  const hasNonAsciiLetter = /[^\x00-\x7F]/.test(trimmed) && /\p{L}/u.test(trimmed);
  // Words without digits (names, companies, street names) are keywords.
  // Text with accented letters is a keyword too: the shape of Vietnamese
  // words cannot be captured by ASCII character classes.
  if (!hasDigit || hasNonAsciiLetter) return { kind: 'keyword', value: trimmed };
  return { kind: 'regex', value: trimmed };
}

/**
 * Split an example into runs. Letters and separators are kept literally (an
 * ID prefix such as "NV" or a dash is part of the format); each run of digits
 * becomes a token whose length can later be generalised.
 */
function tokenize(value) {
  const tokens = [];
  let i = 0;
  while (i < value.length) {
    if (/\d/.test(value[i])) {
      let j = i;
      while (j < value.length && /\d/.test(value[j])) j += 1;
      tokens.push({ kind: 'digit', len: j - i });
      i = j;
    } else {
      // Literal text: consecutive non-digit characters form one token.
      let j = i;
      while (j < value.length && !/\d/.test(value[j])) j += 1;
      tokens.push({ kind: 'lit', text: value.slice(i, j) });
      i = j;
    }
  }
  return tokens;
}

function quantifier(min, max) {
  if (min === max) return `{${min}}`;
  return `{${min},${max}}`;
}

function sourceFromTokens(tokens) {
  return tokens
    .map((t) => (t.kind === 'lit' ? escapeRegexLiteral(t.text) : `\\d${quantifier(t.len, t.len)}`))
    .join('');
}

function withBoundaries(body) {
  return `${PATTERN_PREFIX}${body}${PATTERN_SUFFIX}`;
}

/**
 * Infer one pattern from a single example value.
 * @returns {{kind:'regex', source:string} | {kind:'keyword', keyword:string} | null}
 */
export function inferPattern(value) {
  const info = classifyValue(value);
  if (info.kind === 'invalid') return null;
  if (info.kind === 'keyword') return { kind: 'keyword', keyword: info.value };
  return { kind: 'regex', source: withBoundaries(sourceFromTokens(tokenize(info.value))) };
}

/**
 * Infer one pattern that covers several examples of the same format.
 *
 * Examples with identical run structure are merged: digit runs of different
 * lengths become a bounded quantifier (`\d{4,6}`). Examples with a different
 * structure are joined as alternatives — each one still matches on its own.
 * Keyword-like examples are returned separately so the caller can add them to
 * the keyword list.
 *
 * @returns {{regexSource: string|null, keywords: string[], shapes: number}}
 */
export function inferPatternFromExamples(values) {
  const keywords = [];
  const shapeTokens = [];
  for (const value of Array.isArray(values) ? values : []) {
    const info = classifyValue(value);
    if (info.kind === 'keyword') keywords.push(info.value);
    else if (info.kind === 'regex') shapeTokens.push(tokenize(info.value));
  }

  if (shapeTokens.length === 0) return { regexSource: null, keywords, shapes: 0 };

  // Group by structure: same token kinds and literal characters in order.
  const structureOf = (tokens) => tokens.map((t) => (t.kind === 'lit' ? `lit:${t.text}` : t.kind)).join('|');
  const groups = new Map();
  for (const tokens of shapeTokens) {
    const key = structureOf(tokens);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tokens);
  }

  const alternatives = [];
  for (const group of groups.values()) {
    const merged = group[0].map((token, index) => {
      if (token.kind === 'lit') return token;
      const lengths = group.map((tokens) => tokens[index].len);
      return { kind: 'digit', min: Math.min(...lengths), max: Math.max(...lengths) };
    });
    alternatives.push(
      merged
        .map((t) => (t.kind === 'lit' ? escapeRegexLiteral(t.text) : `\\d${quantifier(t.min, t.max)}`))
        .join(''),
    );
  }

  const body = alternatives.length === 1 ? alternatives[0] : `(?:${alternatives.join('|')})`;
  return { regexSource: withBoundaries(body), keywords, shapes: groups.size };
}
