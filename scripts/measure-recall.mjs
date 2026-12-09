// Measures per-type recall of layer 1 (rules) and layer 1+2 (rules+model)
// against test/vi-pii-dataset.js. Prints a report; numbers are computed from
// the actual detector output (nothing hardcoded) and this script is NOT part
// of `npm test` — it needs the network once to fetch the model from HF.
//
// NOTE: this runs in Node.js (the package's builtin engine, same ONNX model
// file and API as the extension's onnxruntime engine). It is a development
// proxy for behavior, not a Chrome measurement.
//
// Matching rule: a ground-truth span counts as found when a detected span of
// the same type overlaps at least 50% of the ground-truth span.

import { VI_PII_DATASET } from '../test/vi-pii-dataset.js';
import { detectAll } from '../rules/index.js';
import { detectPii } from '../offscreen/pipeline.js';

function resolveGroundTruth() {
  const resolved = [];
  for (const sample of VI_PII_DATASET) {
    const spans = sample.spans.map((span) => {
      const start = sample.text.indexOf(span.text);
      if (start === -1) {
        throw new Error(`Dataset ${sample.id}: substring not found: ${JSON.stringify(span.text)}`);
      }
      if (sample.text.indexOf(span.text, start + 1) !== -1) {
        throw new Error(`Dataset ${sample.id}: substring occurs more than once: ${JSON.stringify(span.text)}`);
      }
      return { type: span.type, text: span.text, start, end: start + span.text.length };
    });
    resolved.push({ id: sample.id, text: sample.text, spans });
  }
  return resolved;
}

const overlapLength = (a, b) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

function isMatched(gtSpan, detectedSpans) {
  return detectedSpans.some(
    (s) => s.type === gtSpan.type && overlapLength(s, gtSpan) >= 0.5 * (gtSpan.end - gtSpan.start),
  );
}

async function loadModelDetector() {
  const { createModelLoader, createModelServingFetch } = await import('../offscreen/model-loader.js');
  const { createRedactor } = await import('@newmean-ai/pii');
  const modelBytes = await createModelLoader().loadModelBytes();
  const redactor = await createRedactor({
    engine: 'builtin', // Node: the onnxruntime-web build needs a browser fetch()
    size: 'small',
    variant: 'q4',
    fetch: createModelServingFetch(modelBytes),
    cache: false,
    verify: true,
  });
  return redactor;
}

const dataset = resolveGroundTruth();

let redactor = null;
let modelError = null;
try {
  redactor = await loadModelDetector();
} catch (err) {
  modelError = err instanceof Error ? err.message : String(err);
}

const stats = new Map();
const misses = [];
for (const sample of dataset) {
  const ruleSpans = detectAll(sample.text);
  let combinedSpans = ruleSpans;
  if (redactor) {
    ({ spans: combinedSpans } = await detectPii(sample.text, {
      modelDetector: (t) => redactor.detect(t),
    }));
  }
  for (const gt of sample.spans) {
    const row = stats.get(gt.type) ?? { gt: 0, rulesHits: 0, combinedHits: 0 };
    row.gt++;
    if (isMatched(gt, ruleSpans)) row.rulesHits++;
    if (isMatched(gt, combinedSpans)) row.combinedHits++;
    else misses.push(`${sample.id} ${gt.type} ${JSON.stringify(gt.text)}`);
    stats.set(gt.type, row);
  }
}

const pct = (hits, total) => (total === 0 ? 'n/a' : `${((hits / total) * 100).toFixed(1)}%`);
const types = [...stats.keys()].sort();
const totals = { gt: 0, rulesHits: 0, combinedHits: 0 };

console.log('=== PII recall measurement (Node.js proxy — not Chrome) ===');
console.log(`Dataset: ${dataset.length} samples, ${dataset.reduce((n, s) => n + s.spans.length, 0)} ground-truth spans`);
console.log(
  redactor
    ? `Model layer: @newmean-ai/pii small/q4 via builtin engine in Node (info.verified=${redactor.info.verified})`
    : `Model layer: UNAVAILABLE (${modelError}) — combined column falls back to rules`,
);
console.log('Note: the rules layer has no PERSON/ADDRESS detectors by design, so ~0% rules recall');
console.log('for PERSON/ADDRESS is expected — those types require the model layer.');
console.log('');
console.log(`${'Type'.padEnd(12)} ${'GT'.padStart(4)} ${'Rules hits'.padStart(11)} ${'Rules recall'.padStart(13)} ${'Combined hits'.padStart(14)} ${'Combined recall'.padStart(16)}`);
for (const type of types) {
  const r = stats.get(type);
  totals.gt += r.gt;
  totals.rulesHits += r.rulesHits;
  totals.combinedHits += r.combinedHits;
  console.log(
    `${type.padEnd(12)} ${String(r.gt).padStart(4)} ${String(r.rulesHits).padStart(11)} ${pct(r.rulesHits, r.gt).padStart(13)} ${String(r.combinedHits).padStart(14)} ${pct(r.combinedHits, r.gt).padStart(16)}`,
  );
}
console.log(
  `${'OVERALL'.padEnd(12)} ${String(totals.gt).padStart(4)} ${String(totals.rulesHits).padStart(11)} ${pct(totals.rulesHits, totals.gt).padStart(13)} ${String(totals.combinedHits).padStart(14)} ${pct(totals.combinedHits, totals.gt).padStart(16)}`,
);
if (misses.length > 0) {
  console.log('');
  console.log(`Combined-layer misses (${misses.length}):`);
  for (const miss of misses) console.log(`  - ${miss}`);
}
await redactor?.dispose?.();
