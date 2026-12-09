import { collectSpans } from './helpers.js';

export const CCCD_TYPE = 'CCCD';
export const CMND_TYPE = 'CMND';

// Exactly 12 / 9 contiguous digits. The lookarounds are the digit-string
// equivalent of a word boundary: a 12-digit CCCD inside a longer digit
// string (or a 9-digit CMND inside a 12-digit CCCD / 10-digit phone) must
// not match.
const CCCD_RE = /(?<!\d)\d{12}(?!\d)/g;
const CMND_RE = /(?<!\d)\d{9}(?!\d)/g;

export function detectCccd(text) {
  return collectSpans(text, CCCD_RE, CCCD_TYPE);
}

export function detectCmnd(text) {
  return collectSpans(text, CMND_RE, CMND_TYPE);
}
