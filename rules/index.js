// Rule-based (layer 1) PII detection. Pure string logic, no DOM access,
// so it runs unchanged in Node tests and in the extension later.
//
// Every detector returns spans: { type, text, start, end }
// (end exclusive, text === input.slice(start, end)).
// detectAll() runs all detectors and merges overlaps, preferring longer spans.

import { detectEmails } from './email.js';
import { detectVnPhones } from './phone.js';
import { detectCccd, detectCmnd } from './id.js';
import { detectCards } from './card.js';
import { detectIbans } from './bank.js';
import { detectApiKeys } from './apikey.js';
import { mergeOverlappingSpans } from './merge.js';
import { assertText } from './helpers.js';

export function detectAll(text) {
  assertText(text);
  return mergeOverlappingSpans([
    ...detectEmails(text),
    ...detectVnPhones(text),
    ...detectCccd(text),
    ...detectCmnd(text),
    ...detectCards(text),
    ...detectIbans(text),
    ...detectApiKeys(text),
  ]);
}

export const detectPii = detectAll;

export { detectEmails } from './email.js';
export { detectVnPhones, detectPhones } from './phone.js';
export { detectCccd, detectCmnd } from './id.js';
export { luhnCheck, detectCards, detectCardNumbers } from './card.js';
export { ibanMod97, isValidIban, detectIbans, detectBankAccounts } from './bank.js';
export { detectApiKeys, detectApiTokens } from './apikey.js';
export { mergeOverlappingSpans, mergeSpans } from './merge.js';
