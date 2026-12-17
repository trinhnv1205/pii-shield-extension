import { collectSpans } from './helpers.js';

export const CCCD_TYPE = 'CCCD';
export const CMND_TYPE = 'CMND';

// Exactly 12 / 9 contiguous digits. The lookarounds are the digit-string
// equivalent of a word boundary: a 12-digit CCCD inside a longer digit
// string (or a 9-digit CMND inside a 12-digit CCCD / 10-digit phone) must
// not match.
const CCCD_RE = /(?<!\d)\d{12}(?!\d)/g;
const CMND_RE = /(?<!\d)\d{9}(?!\d)/g;

// Grouped CCCD as people actually paste it: 12 digits in 4-4-4 or 3-3-3-3
// groups separated by a single space, dot or dash. The extra lookarounds
// keep a grouped 16-digit card (4-4-4-4) or a longer grouped number from
// matching on its first 12 digits.
const CCCD_GROUPED_RE =
  /(?<!\d)(?<!\d[ .-])(?:\d{4}[ .-]\d{4}[ .-]\d{4}|\d{3}[ .-]\d{3}[ .-]\d{3}[ .-]\d{3})(?!\d)(?![ .-]\d)/g;

export function detectCccd(text) {
  // collectSpans validates that text is a string.
  return [
    ...collectSpans(text, CCCD_RE, CCCD_TYPE),
    ...collectSpans(text, CCCD_GROUPED_RE, CCCD_TYPE),
  ].sort((a, b) => a.start - b.start);
}

export function detectCmnd(text) {
  return collectSpans(text, CMND_RE, CMND_TYPE);
}
