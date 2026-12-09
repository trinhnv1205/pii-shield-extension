import { collectSpans } from './helpers.js';

export const CARD_TYPE = 'CARD';

/**
 * Luhn checksum. Spaces and dashes are ignored; anything else that is not
 * a digit makes the value invalid. Empty input is invalid.
 */
export function luhnCheck(value) {
  if (typeof value !== 'string') return false;
  const digits = value.replace(/[ -]/g, '');
  if (!/^\d+$/.test(digits)) return false;

  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48; // '0' === 48
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

// Candidate shapes only; a candidate is kept solely if it passes Luhn.
//   16 digits grouped 4-4-4-4 (optionally 19 digits: 4-4-4-4-3)
//   15 digits Amex grouped 4-6-5
//   13-19 contiguous digits
const CARD_CANDIDATE_RE =
  /(?<!\d)(?:\d{4}(?:[ -]\d{4}){3}(?:[ -]\d{3})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{13,19})(?!\d)/g;

export function detectCards(text) {
  return collectSpans(text, CARD_CANDIDATE_RE, CARD_TYPE, (match) => luhnCheck(match[0]));
}

export const detectCardNumbers = detectCards;
