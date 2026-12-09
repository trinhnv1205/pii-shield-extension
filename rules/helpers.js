// Shared helpers for the regex detectors.
// A "span" is a plain object: { type, text, start, end }
// where text === input.slice(start, end) and end is exclusive.

export function assertText(text) {
  if (typeof text !== 'string') {
    throw new TypeError(`Expected a string, got ${text === null ? 'null' : typeof text}`);
  }
}

/**
 * Collect spans for every match of a global regex.
 * `filter(match)` may return false to reject a candidate (e.g. Luhn / mod-97).
 */
export function collectSpans(text, regex, type, filter) {
  assertText(text);
  const spans = [];
  for (const match of text.matchAll(regex)) {
    if (filter && !filter(match)) continue;
    spans.push({
      type,
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return spans;
}
