import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeOverlappingSpans } from './merge.js';

const span = (type, start, end) => ({ type, text: 'x'.repeat(Math.max(0, end - start)), start, end });

describe('mergeOverlappingSpans', () => {
  test('keeps non-overlapping spans and sorts by start', () => {
    const input = [span('PHONE', 20, 30), span('EMAIL', 0, 10)];
    assert.deepEqual(mergeOverlappingSpans(input).map((s) => s.start), [0, 20]);
  });

  test('keeps adjacent spans (end === next start is not an overlap)', () => {
    const result = mergeOverlappingSpans([span('EMAIL', 0, 10), span('PHONE', 10, 20)]);
    assert.equal(result.length, 2);
  });

  test('prefers the longer span when two spans overlap, regardless of input order', () => {
    const long = span('EMAIL', 0, 23);
    const short = span('PHONE', 0, 10);
    assert.deepEqual(mergeOverlappingSpans([short, long]), [long]);
    assert.deepEqual(mergeOverlappingSpans([long, short]), [long]);
  });

  test('drops a span fully contained in a longer one', () => {
    const result = mergeOverlappingSpans([span('CARD', 0, 19), span('PHONE', 5, 15)]);
    assert.deepEqual(result.map((s) => s.type), ['CARD']);
  });

  test('breaks equal-length ties by type priority (EMAIL over PHONE)', () => {
    const result = mergeOverlappingSpans([span('PHONE', 0, 10), span('EMAIL', 0, 10)]);
    assert.deepEqual(result.map((s) => s.type), ['EMAIL']);
  });

  test('handles a chain of overlaps, keeping the longest', () => {
    const result = mergeOverlappingSpans([
      span('PHONE', 0, 5),
      span('EMAIL', 4, 20),
      span('CARD', 18, 22),
    ]);
    assert.deepEqual(
      result.map((s) => [s.type, s.start, s.end]),
      [['EMAIL', 4, 20]],
    );
  });

  test('drops invalid entries instead of throwing', () => {
    const result = mergeOverlappingSpans([
      null,
      undefined,
      'nope',
      span('EMAIL', 0, 0),
      span('EMAIL', 5, 3),
      { type: 'EMAIL', text: 'a@b.co', start: Number.NaN, end: 6 },
      span('EMAIL', 0, 6),
    ]);
    assert.equal(result.length, 1);
    assert.equal(result[0].type, 'EMAIL');
  });

  test('throws on non-array input and does not mutate the input array', () => {
    assert.throws(() => mergeOverlappingSpans('nope'), TypeError);
    const input = [span('PHONE', 20, 30), span('EMAIL', 0, 10)];
    const orderBefore = input.map((s) => s.start);
    mergeOverlappingSpans(input);
    assert.deepEqual(input.map((s) => s.start), orderBefore);
  });

  test('result never contains overlapping spans (fuzz-lite)', () => {
    const input = [
      span('IBAN', 0, 27),
      span('PHONE', 3, 13),
      span('EMAIL', 27, 40),
      span('CARD', 35, 54),
      span('CCCD', 60, 72),
      span('CMND', 65, 74),
    ];
    const result = mergeOverlappingSpans(input);
    for (let i = 1; i < result.length; i++) {
      assert.ok(result[i].start >= result[i - 1].end, 'spans must not overlap');
    }
    // IBAN (27) beats PHONE (10); CARD (19) beats EMAIL (13) tail overlap.
    assert.deepEqual(result.map((s) => s.type), ['IBAN', 'CARD', 'CCCD']);
  });
});
