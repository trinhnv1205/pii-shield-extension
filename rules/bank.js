import { collectSpans } from './helpers.js';

export const IBAN_TYPE = 'IBAN';

/**
 * ISO 13616 mod-97 remainder of an IBAN (1 means valid). Spaces are ignored
 * and letters are converted A=10 .. Z=35. Returns null for values that are
 * not IBAN-shaped at all (non-string, bad characters, length outside 15-34).
 */
export function ibanMod97(value) {
  if (typeof value !== 'string') return null;
  const iban = value.replace(/ /g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return null;

  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
  return Number(BigInt(numeric) % 97n);
}

export function isValidIban(value) {
  return ibanMod97(value) === 1;
}

// IBAN shape: 2-letter country, 2 check digits, then up to 30 alphanumeric
// chars, optionally grouped in blocks of 4 separated by a single space.
// Candidates are additionally filtered by the mod-97 check.
const IBAN_CANDIDATE_RE = /\b[A-Za-z]{2}\d{2}(?: ?[A-Za-z0-9]{4}){2,7}(?: ?[A-Za-z0-9]{1,3})?\b/g;

export function detectIbans(text) {
  return collectSpans(text, IBAN_CANDIDATE_RE, IBAN_TYPE, (match) => isValidIban(match[0]));
}

// Vietnam has no IBAN scheme and a bare domestic account number is just a
// digit string indistinguishable from CCCD/CMND/phone numbers, so the bank
// detector covers IBAN only. This alias keeps a generic name available.
export const detectBankAccounts = detectIbans;
