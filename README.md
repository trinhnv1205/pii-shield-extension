# PII Shield – Mask Personal Info in AI Chats (Chrome extension, Manifest V3)

Masks personally identifiable information (PII) locally in the browser
before text is sent to AI chatbots (ChatGPT, Claude, Gemini), so the raw
values never leave the machine. See `SPEC.md` for the full spec.

## Status

**All spec sections implemented: rules + model detection, content-script
interception with preview, placeholder restore in AI replies, and the
options page.** Verify the best-effort site selectors against the live
ChatGPT/Claude/Gemini composers after loading unpacked (they change their
markup without notice).

## Build & test

Requires Node >= 20.

```bash
npm install   # installs @newmean-ai/pii (+ onnxruntime-web)
npm run build # vendors pii + onnxruntime-web WASM into vendor/ and bundles the content script into dist/
npm test      # build, then node --test over rules/, offscreen/, content-script/, test/
npm run measure # recall + latency/memory + size reports (prints only; needs network once for the model)
```

To load in Chrome: `npm run build` first, then chrome://extensions →
Developer mode → Load unpacked → select this directory.

## Store release (Chrome Web Store)

Publishing follows the same pattern as FB News Feed Blocker:

1. `npm run build && npm run package` → stages a runtime-only copy into
   `dist-store/` (manifest at root, all relative references verified).
2. `store-publisher` (`C:\Users\black\WebstormProjects\store-publisher`) zips
   `dist-store` and uploads it to the Chrome Web Store (API v2).
3. The listing requires a public **Privacy Policy** URL and a populated
   `data_collection_permissions: { "required": ["none"] }` in the manifest.

`store-publisher` config (in `C:\Users\black\WebstormProjects\store-publisher/publish.config.mjs`)
already includes the `pii-shield` entry. Set `PII_CWS_ITEM_ID` in
`store-publisher/.env` after the item is created in the Developer
Dashboard, plus the CWS OAuth credentials.

The landing site (`website/`) with Privacy Policy and Terms lives on
GitHub Pages (deploy by pushing a `gh-pages` branch) — see
`website/index.html`, `website/privacy.html`, `website/terms.html`.
Store screenshots/mock assets live in
`pii-shield-store-assets/` (mirrors `fb-newsfeed-blocker-store-assets/`).

## Layout

- `rules/` — layer 1 regex detectors (email, VN phone, CCCD/CMND, card+Luhn,
  IBAN+mod-97, API keys/private-key blocks), each returning
  `{ type, text, start, end }` spans; `detectAll(text)` merges overlaps.
- `offscreen/model-loader.js` — one-time model download, SHA-256 verification
  against `PINNED_SHA256`, cache in `chrome.storage.local` (binary only).
- `offscreen/model-runner.js` — creates the `@newmean-ai/pii` redactor
  (`engine: "onnxruntime"`, `size: "small"`, `variant: "q4"`) with the model
  bytes served from the verified cache and `wasmPaths` pointing at the
  local `vendor/ort-wasm/` directory.
- `offscreen/pipeline.js` — `detectPii(text, { modelDetector })` combines
  rule spans and model spans (overlap → longer span wins); a model failure
  degrades to rules-only spans plus a `modelError` field.
- `offscreen/settings.js` — user settings (per-type toggles, allow/deny
  lists) applied in the pipeline: disabled types dropped, allowlisted spans
  skipped, denylist hits flagged as `CUSTOM`. Persisted via
  `chrome.storage.local` under one settings key — settings only, never
  chat text or mappings.
- `offscreen/offscreen.js` + `offscreen.html` — the offscreen document that
  runs the model and answers `{ to: 'offscreen', action, text }` messages.
- `background/service-worker.js` — creates/reuses the offscreen document
  (`chrome.offscreen.createDocument`) and relays
  `{ to: 'background', action, text }` messages to it.
- `content-script/content-script.js` — on ChatGPT/Claude/Gemini, intercepts
  Enter and Send-button clicks in the capture phase, runs detection via the
  background relay, and drives the preview/send flow below.
- `content-script/sites.js` — per-site **best-effort** editor/Send-button
  selectors (the sites' markup changes without notice; generic
  contenteditable/submit fallbacks included).
- `content-script/editor.js` — reads editor text and replaces it via
  select-all + `execCommand('insertText')` (beforeinput/input fallback) —
  never a bare `.value`/`.textContent` assignment — then re-triggers Send.
- `content-script/placeholders.js` — pure placeholder assignment: same
  original value reuses the same `[TYPE_n]` within the tab session.
- `content-script/modal.js` — Shadow DOM preview: masked text with
  type-colored highlights and “Gửi bản đã che” (default-focused) /
  “Gửi bản gốc” / “Hủy” buttons.
- `content-script/restore.js` — MutationObserver over the reply area that
  swaps mapped `[TYPE_n]` placeholders back to original values by rewriting
  text-node `nodeValue` only (local display; nothing is sent). Unknown
  placeholders are left as-is.
- `options/` — options page (`options_page` in the manifest): toggle each
  PII type and edit allowlist/denylist keywords, saved to
  `chrome.storage.local` as settings.
- `scripts/build-content.mjs` — bundles the content-script ES modules into
  the single classic script at `dist/content-script.js` that
  `manifest.json`’s `content_scripts` statically injects (no
  `scripting`/`activeTab` permission needed).
- `scripts/copy-wasm.mjs` — the build script (`npm run build`): copies
  `@newmean-ai/pii/dist/*.js` to `vendor/pii/` (rewriting its one bare
  `onnxruntime-web/wasm` import to the local `../ort-wasm/ort.wasm.min.mjs`)
  and `ort.wasm.min.mjs` + `ort-wasm-simd-threaded.{mjs,wasm}` (~14.8 MB)
  from `onnxruntime-web` to `vendor/ort-wasm/`. No WASM is ever loaded from
  a CDN.
- `test/vi-pii-dataset.js` — 18 annotated Vietnamese samples (46 ground-truth
  spans) used by the recall measurement.
- `scripts/measure-recall.mjs`, `scripts/measure-perf.mjs`,
  `scripts/measure-size.mjs` — `npm run measure`: per-type recall (rules vs
  rules+model), ~2000-char latency + RSS-delta, and loadable-extension size.
  Development-only Node measurements; never part of `npm test`.
- `manifest.json` — MV3 manifest: `offscreen` permission, module service
  worker, static content scripts for the three chat sites, options page,
  CSP `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`
  (no `'unsafe-eval'`).

## Masking flow (content script)

1. Pressing Enter (outside IME composition) or clicking Send is intercepted
   in the capture phase on `document` — `preventDefault`/`stopPropagation`
   stop it before the editor or button ever sees it.
2. The current input text goes through the background relay to the offscreen
   document (rules + model). No spans → the send simply resumes.
3. Otherwise spans become `[TYPE_n]` placeholders. The
   placeholder → original-value mapping lives only in a plain in-memory
   object in the content script for the tab’s lifetime — **never**
   `chrome.storage`, never IndexedDB — and the same value always reuses the
   same placeholder in that tab.
4. The Shadow DOM preview shows the masked text with type-colored
   placeholders. “Gửi bản đã che” (default-focused) replaces the editor
   content with the masked text and clicks the site’s real Send button;
   “Gửi bản gốc” does the same with the original text; “Hủy” leaves the
   input untouched. Editor replacement uses synthetic input
   (`execCommand('insertText')` over select-all, with a `beforeinput` /
   `input` fallback) because these ProseMirror/Quill editors ignore bare
   `.value`/`.textContent` writes. Programmatic sends pass through a
   one-shot bypass so they aren’t intercepted again.

5. When the AI’s reply mentions a placeholder that exists in this tab’s
   mapping, a MutationObserver over the reply area rewrites just that text
   node’s content with the original value — display-only, via `nodeValue`
   (never `innerHTML`), sending nothing anywhere. Only assistant replies
   are rewritten (the observer root is a stable ancestor filtered by the
   site’s assistant-only selectors); your own sent bubbles keep showing
   the placeholder exactly as sent. Placeholders with no entry in the
   current tab mapping are left untouched.

Settings from the options page are re-read on every detection request:
toggled-off types are skipped, allowlisted terms suppress matching spans,
and denylisted terms are always flagged as `CUSTOM`.

Site selectors in `content-script/sites.js` are best-effort: ChatGPT,
Claude, and Gemini change their composer markup without notice, so after a
site redesign the specific selectors may need updating (generic fallbacks
are kept for exactly that reason).

## The one network exception: Hugging Face model download

All processing is local. The only outbound traffic is a **one-time download**
on first use, allowed by two `host_permissions`:

- `https://huggingface.co/*` — the model repository
  `newmean-ai/pii-small` at revision `v1.1.0`:
  - `onnx/model_q4.onnx` (7,112,241 bytes) — downloaded by
    `offscreen/model-loader.js`, SHA-256-verified, then cached in
    `chrome.storage.local` as base64 binary. Subsequent runs never refetch.
  - `tokenizer.web.json` (810,589 bytes) — fetched by `@newmean-ai/pii`
    itself, verified against the SHA-256 pinned inside that package, and
    kept in the Cache API.
- `https://cdn-lfs.huggingface.co/*` — Hugging Face's LFS CDN, which
  `huggingface.co/resolve/...` redirects large files to.

No chat text, detection results, or mappings are ever sent anywhere;
`chrome.storage.local` holds only the verified model binary (enforced by
`offscreen/model-loader.js`: a hash mismatch rejects the file and caches
nothing). The `unlimitedStorage` permission exists because the base64 model
cache is ~9.5 MB, at the edge of the default 10 MB storage quota.

### Pinned model SHA-256

`PINNED_SHA256 = 1cbd7e8e4d840db3d919838fc9dc4496a324af40016508faf71ba2d001ad9e4d`
for `https://huggingface.co/newmean-ai/pii-small/resolve/v1.1.0/onnx/model_q4.onnx`.

How it was obtained (all three agree): the file was downloaded from that URL
and hashed with Node's `crypto` (SHA-256 over the 7,112,241 downloaded
bytes); the HF API reports the same byte size at revision `v1.1.0`; and
`@newmean-ai/pii@1.7.2` pins the identical hash for size `small` / variant
`q4` in its own `MODEL_FILES` table (the package re-verifies it at load).

## Measured results (Node.js proxy — not Chrome measurements)

Measured 2026-12-09 on the development machine (Node v26.13.0, Windows)
with `npm run measure`. Recall/latency/memory were measured in Node using
the package's builtin engine with the same ONNX model file; the extension
itself runs the onnxruntime-web engine in Chrome. Treat these as
order-of-magnitude proxies, not Chrome numbers (see risks below).

Recall on `test/vi-pii-dataset.js` (18 samples, 46 ground-truth spans;
a span counts as found when a same-type detection overlaps ≥50% of it):

```
Type           GT  Rules hits  Rules recall  Combined hits  Combined recall
ADDRESS         6           0          0.0%              6           100.0%
API_KEY         2           2        100.0%              2           100.0%
CARD            2           2        100.0%              2           100.0%
CCCD            4           4        100.0%              3            75.0%
CMND            2           2        100.0%              2           100.0%
EMAIL           6           6        100.0%              6           100.0%
IBAN            1           1        100.0%              0             0.0%
PERSON         17           0          0.0%             17           100.0%
PHONE           6           6        100.0%              6           100.0%
OVERALL        46          23         50.0%             44            95.7%
```

Rules-only PERSON/ADDRESS recall is 0% by design (no such detectors in the
rules layer). The two combined-layer “misses” (one IBAN, one CCCD) are
still masked: the model’s span includes the sentence-ending period, making
it 1 character longer, so the prefer-longer merge keeps it as
`FINANCIAL`/`ID_NUMBER` instead of the exact `IBAN`/`CCCD` label.

Latency/memory on a 2000-character mixed sample (Node proxy):

```
Rules only (detectAll)     : avg 0.2 ms (10 runs)
Full pipeline (rules+model): avg 636.0 ms (5 runs; 663.6 ms on a second run)
  -> under 1000 ms budget: YES (both layers, Node proxy)
RSS before model load: 52.0 MB -> after load + warmup detect: 190.8 MB
RSS delta (model load proxy): +138.8 MB (+134.2 MB on a second run)
```

Loadable extension size (`scripts/measure-size.mjs`): **14.63 MB total**
(15,342,140 bytes, 41 files), of which `vendor/` is 14.53 MB — essentially
the single onnxruntime threaded WASM file (14.8 MB on disk). The model file
itself (7.1 MB) is downloaded once at first use and cached; it is not part
of the shipped extension.

## Known risks / limitations

- **The model can miss rare or unusual names** (uncommon names, names in
  unusual contexts, mixed-language text). A miss means that value is sent
  to the chatbot unmasked.
- **This is not a complete anonymization solution.** Even when every
  detected span is masked, the remaining text can still identify a person
  through context, facts, or writing style; and anything the detectors miss
  is sent as-is. The “Gửi bản gốc” (send original) button deliberately
  bypasses masking entirely.
- **Regex false positives/negatives:** format-based detectors fire on
  lookalike strings (a 9-digit order number looks like a CMND; a Luhn-valid
  16-digit string looks like a card) and miss non-standard formats
  (grouped CMND and irregularly grouped IDs still miss — grouped CCCD in
  4-4-4 / 3-3-3-3 form is detected; card numbers that fail Luhn are
  rejected by design).
- **Site selectors are best-effort and will break** when ChatGPT, Claude,
  or Gemini update their composer/reply markup. Symptoms: no interception
  (text sends unmasked) or restore not firing. Update
  `content-script/sites.js` when that happens.
- **One-time network access to Hugging Face is required** on first use to
  download the pinned model + tokenizer; offline first-run means
  model-layer detection is unavailable (rules-only fallback + warning).
- **Performance/memory numbers in this README are Node proxies**, measured
  with the builtin engine on a desktop CPU. Real Chrome numbers (ORT WASM
  in an offscreen document, possibly on a weaker device) will differ —
  re-measure in Chrome before quoting them as extension performance.
- **Settings are not retroactive:** toggling a type off/on or editing
  allow/deny lists affects future detections only; messages already sent
  (masked or not) cannot be changed.
- **Placeholder restore is display-only and session-bound:** it only
  rewrites placeholders known to the current tab, only in the live DOM,
  and only where they arrive as complete text within a single text node.
  Replies edited/copy-pasted elsewhere keep their placeholders.
- The model files are pinned to revision `v1.1.0` / package `1.7.2`. Any
  upgrade must re-pin `PINNED_SHA256` from a fresh download + hash, never by
  copying an unverified value.
