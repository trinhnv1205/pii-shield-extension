import { collectSpans } from './helpers.js';

export const EMAIL_TYPE = 'EMAIL';

// Local part: letters/digits and . _ % + - ; domain must end in a TLD of 2+ letters.
// The trailing \b keeps a sentence-ending "." out of the match.
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export function detectEmails(text) {
  return collectSpans(text, EMAIL_RE, EMAIL_TYPE);
}
