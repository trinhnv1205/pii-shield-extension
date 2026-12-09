import { collectSpans } from './helpers.js';

export const PHONE_TYPE = 'PHONE';

// Vietnamese mobile numbers only:
//   local:        0[3-9] + 8 digits            (10 digits total)
//   international:+84[3-9] + 8 digits          (country code + 9 digits)
//                 84[3-9]  + 8 digits          (bare country code form)
// Digits may be grouped with a single space or dot separator
// (e.g. "0912 345 678", "+84 912.345.678").
// (?<!\d) / (?!\d) stop a match inside a longer digit string.
const VN_PHONE_RE = /(?<!\d)(?:(?:\+84|84)[ .]?[3-9](?:[ .]?\d){8}|0[3-9](?:[ .]?\d){8})(?!\d)/g;

export function detectVnPhones(text) {
  return collectSpans(text, VN_PHONE_RE, PHONE_TYPE);
}

export const detectPhones = detectVnPhones;
