import { collectSpans } from './helpers.js';

export const API_KEY_TYPE = 'API_KEY';

// One detector, one span type, several token shapes:
//   AWS access key id : AKIA + 16 uppercase alphanumerics
//   GitHub classic PAT: ghp_ + 36+ alphanumerics
//   OpenAI-style      : sk-  + 20+ of [A-Za-z0-9_-] (covers sk-proj-... too)
//   Private key block : -----BEGIN ... PRIVATE KEY----- ... -----END ... PRIVATE KEY-----
//                       (multi-line; the whole block is a single span)
const AWS_RE = /(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![A-Z0-9])/g;
const GITHUB_RE = /(?<![A-Za-z0-9_])ghp_[A-Za-z0-9]{36,}(?![A-Za-z0-9_])/g;
const OPENAI_RE = /(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}/g;
const PRIVATE_KEY_RE =
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----.*?-----END (?:[A-Z0-9]+ )*PRIVATE KEY-----/gs;

export function detectApiKeys(text) {
  // collectSpans validates that text is a string.
  return [
    ...collectSpans(text, PRIVATE_KEY_RE, API_KEY_TYPE),
    ...collectSpans(text, AWS_RE, API_KEY_TYPE),
    ...collectSpans(text, GITHUB_RE, API_KEY_TYPE),
    ...collectSpans(text, OPENAI_RE, API_KEY_TYPE),
  ].sort((a, b) => a.start - b.start);
}

export const detectApiTokens = detectApiKeys;
