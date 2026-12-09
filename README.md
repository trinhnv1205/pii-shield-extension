# PII Shield (Chrome extension, Manifest V3)

Masks personally identifiable information (PII) locally in the browser
before text is sent to AI chatbots (ChatGPT, Claude, Gemini), so the raw
values never leave the machine. See `SPEC.md` for the full spec.

## Status

**Step 1 only — the rule-based detectors are implemented and tested.**
The model layer, content script, preview UI, placeholder restore, options
page, and `manifest.json` are not implemented yet (steps 2-5 of the spec).

## Layout (step 1)

- `rules/email.js` — email addresses
- `rules/phone.js` — Vietnamese mobile numbers (`0[3-9]…` and `+84…` forms)
- `rules/id.js` — CCCD (exactly 12 digits) and CMND (exactly 9 digits),
  guarded so they do not match inside longer digit strings
- `rules/card.js` — card-number shapes filtered by the real Luhn check
  (`luhnCheck`)
- `rules/bank.js` — IBAN shapes filtered by the ISO 13616 mod-97 check
  (`isValidIban` / `ibanMod97`). Domestic account numbers are not guessed:
  Vietnam has no IBAN scheme and a bare digit string is indistinguishable
  from CCCD/CMND/phone numbers.
- `rules/apikey.js` — AWS `AKIA…`, GitHub `ghp_…`, OpenAI-style `sk-…`, and
  whole multi-line `-----BEGIN … PRIVATE KEY-----` blocks
- `rules/merge.js` — drops overlapping spans, preferring the longer span
- `rules/index.js` — `detectAll(text)` runs every detector and merges

Every detector returns spans `{ type, text, start, end }` where `end` is
exclusive and `text === input.slice(start, end)`. The `rules/` code is pure
string logic with no DOM access, so it runs in Node and in the browser.

## Tests

Requires Node >= 20. No dependencies to install.

```bash
npm test
```

This runs the built-in Node test runner over `rules/*.test.js`.
