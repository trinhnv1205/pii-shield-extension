import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { combineDetections, detectPii, modelLabelToType, normalizeModelSpans } from './pipeline.js';

describe('modelLabelToType', () => {
  test('maps package labels (level-2 folds into its family)', () => {
    assert.equal(modelLabelToType('PERSON'), 'PERSON');
    assert.equal(modelLabelToType('PERSON_L2'), 'PERSON');
    assert.equal(modelLabelToType('URL_L2'), 'URL');
    assert.equal(modelLabelToType('ADDRESS'), 'ADDRESS');
    assert.equal(modelLabelToType('SOMETHING_NEW'), 'SOMETHING_NEW');
    assert.equal(modelLabelToType(''), null);
    assert.equal(modelLabelToType(undefined), null);
  });
});

describe('normalizeModelSpans', () => {
  test('converts {start,end,label} to slices and drops malformed entries', () => {
    const text = 'Nguyễn Văn An ở Hà Nội';
    const spans = normalizeModelSpans(text, [
      { start: 0, end: 13, label: 'PERSON', source: 'model' },
      { start: 16, end: 22, label: 'ADDRESS', source: 'model' },
      { start: -1, end: 5, label: 'PERSON' },
      { start: 5, end: 5, label: 'PERSON' },
      { start: 0, end: 9999, label: 'PERSON' },
      { start: 0, end: 3 }, // no label
      null,
      'junk',
    ]);
    assert.deepEqual(spans, [
      { type: 'PERSON', text: 'Nguyễn Văn An', start: 0, end: 13 },
      { type: 'ADDRESS', text: 'Hà Nội', start: 16, end: 22 },
    ]);
  });

  test('non-array input yields no spans', () => {
    assert.deepEqual(normalizeModelSpans('abc', undefined), []);
  });
});

describe('combineDetections', () => {
  test('merges rules + model, preferring the longer overlapping span', () => {
    const text = 'an.nguyen@example.com';
    // Rule layer finds the whole email; model finds a phone-like substring.
    const ruleSpans = [{ type: 'EMAIL', text, start: 0, end: text.length }];
    const modelSpans = [{ start: 0, end: 9, label: 'USERNAME', source: 'model' }];
    const combined = combineDetections(text, ruleSpans, modelSpans);
    assert.deepEqual(combined.map((s) => s.type), ['EMAIL']);
  });
});

describe('detectPii', () => {
  test('rules-only when no model detector is given', async () => {
    const { spans, modelError } = await detectPii('Mail me at a@b.com, CCCD 079123456789');
    assert.equal(modelError, null);
    assert.deepEqual(spans.map((s) => s.type), ['EMAIL', 'CCCD']);
  });

  test('combines model spans (Vietnamese name/address) with rule spans', async () => {
    const text = 'Nguyễn Văn An ở Hà Nội, email an@x.com';
    const modelDetector = async (t) => [
      { start: t.indexOf('Nguyễn'), end: t.indexOf('Nguyễn') + 'Nguyễn Văn An'.length, label: 'PERSON', source: 'model' },
      { start: t.indexOf('Hà Nội'), end: t.indexOf('Hà Nội') + 'Hà Nội'.length, label: 'ADDRESS', source: 'model' },
    ];
    const { spans, modelError } = await detectPii(text, { modelDetector });
    assert.equal(modelError, null);
    assert.deepEqual(spans.map((s) => s.type), ['PERSON', 'ADDRESS', 'EMAIL']);
    for (const s of spans) assert.equal(text.slice(s.start, s.end), s.text);
  });

  test('model failure degrades to rule spans plus modelError', async () => {
    const modelDetector = async () => {
      throw new Error('wasm exploded');
    };
    const { spans, modelError } = await detectPii('a@b.com', { modelDetector });
    assert.equal(modelError, 'wasm exploded');
    assert.deepEqual(spans.map((s) => s.type), ['EMAIL']);
  });

  test('non-string text throws', async () => {
    await assert.rejects(detectPii(42, { modelDetector: async () => [] }), TypeError);
  });
});
