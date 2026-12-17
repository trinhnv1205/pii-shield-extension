import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PATTERNS,
  MAX_PATTERN_SOURCE_LENGTH,
  applySettingsToSpans,
  compilePattern,
  findPatternSpans,
  normalizePatterns,
  normalizeSettings,
  createSettingsStore,
} from './settings.js';
import { createMemoryStorage } from './model-loader.js';

describe('compilePattern', () => {
  test('accepts a valid pattern and rejects garbage', () => {
    assert.ok(compilePattern('NV-\\d{4}'));
    assert.equal(compilePattern('('), null); // syntax error
    assert.equal(compilePattern(''), null);
    assert.equal(compilePattern(42), null);
    assert.equal(compilePattern('a'.repeat(MAX_PATTERN_SOURCE_LENGTH + 1)), null);
  });

  test('rejects patterns that can match the empty string', () => {
    assert.equal(compilePattern('\\d*'), null);
    assert.equal(compilePattern('(?<!x)'), null);
  });

  test('rejects catastrophic-backtracking shapes (would hang detection forever)', () => {
    for (const bad of ['(a+)+$', '(\\d+)+', '(a*)*b', '(\\w+\\s?)+', '(a|aa)+$', '(\\d|\\d\\d)+$']) {
      assert.equal(compilePattern(bad), null, bad);
    }
    // ...and the stored-pattern path drops them instead of executing them.
    const out = normalizePatterns([{ source: '(a+)+$', label: 'evil' }, { source: '\\d{4}', label: 'ok' }]);
    assert.deepEqual(out, [{ source: '\\d{4}', label: 'ok' }]);
    const text = `${'a'.repeat(40)}!`;
    assert.deepEqual(findPatternSpans(text, [{ source: '(a+)+$', label: '' }]), []);
  });

  test('accepts safe quantified groups and generated learned shapes', () => {
    for (const good of [
      '(AB|CD)+\\d{3}', // quantified alternation, disjoint branch starts
      '(?:NV|KH)-\\d{4}',
      'a+',
      '\\d{4}[ .-]\\d{4}',
      '(?<![\\p{L}\\d])NV-\\d{4}-\\d{4}(?![\\p{L}\\d])', // generated learned pattern
      '(?<![\\p{L}\\d])(?:\\d{4}-\\d{4}|\\d{3}-\\d{3})(?![\\p{L}\\d])', // generated alternatives
    ]) {
      assert.ok(compilePattern(good), good);
    }
  });
});

describe('normalizePatterns / normalizeSettings persistence', () => {
  test('invalid, empty-matching, duplicate and non-object entries are dropped', () => {
    const out = normalizePatterns([
      { source: '\\d{4}', label: 'ok' },
      { source: '(', label: 'bad syntax' },
      { source: '\\d*', label: 'empty match' },
      { source: '\\d{4}', label: 'duplicate' },
      'not an object',
      null,
    ]);
    assert.deepEqual(out, [{ source: '\\d{4}', label: 'ok' }]);
  });

  test('count is capped and labels are trimmed to a safe length', () => {
    const many = Array.from({ length: MAX_PATTERNS + 10 }, (_, i) => ({ source: `X${i}\\d`, label: 'L'.repeat(200) }));
    const out = normalizePatterns(many);
    assert.equal(out.length, MAX_PATTERNS);
    assert.ok(out[0].label.length <= 60);
  });

  test('normalizeSettings keeps patterns (they must survive save and load)', () => {
    const s = normalizeSettings({ patterns: [{ source: '\\d{3}', label: 'x' }] });
    assert.deepEqual(s.patterns, [{ source: '\\d{3}', label: 'x' }]);
  });

  test('a settings round trip through storage preserves patterns', async () => {
    const store = createSettingsStore(createMemoryStorage());
    await store.save({ patterns: [{ source: 'NV-\\d{4}', label: 'nhân viên' }] });
    const loaded = await store.load();
    assert.deepEqual(loaded.patterns, [{ source: 'NV-\\d{4}', label: 'nhân viên' }]);
  });
});

describe('findPatternSpans / applySettingsToSpans', () => {
  test('each learned pattern match becomes a CUSTOM span', () => {
    const text = 'NV-2024-0012 và NV-2025-0099';
    const spans = findPatternSpans(text, [{ source: '(?<![\\p{L}\\d])NV-\\d{4}-\\d{4}(?![\\p{L}\\d])', label: '' }]);
    assert.deepEqual(
      spans.map((s) => [s.type, s.text]),
      [
        ['CUSTOM', 'NV-2024-0012'],
        ['CUSTOM', 'NV-2025-0099'],
      ],
    );
  });

  test('a pattern is applied through applySettingsToSpans, merged with other spans', () => {
    const text = 'Mã NV-2024-0012 gửi qua a@b.com';
    const settings = { patterns: [{ source: 'NV-\\d{4}-\\d{4}', label: '' }] };
    const out = applySettingsToSpans(text, [{ type: 'EMAIL', text: 'a@b.com', start: 24, end: 31 }], settings);
    const types = out.map((s) => s.type).sort();
    assert.deepEqual(types, ['CUSTOM', 'EMAIL']);
  });

  test('zero-width matches cannot loop forever (guard) and never produce spans', () => {
    // A pattern that matches '' is rejected by compilePattern; a pattern that
    // only sometimes matches zero-width must still terminate.
    const spans = findPatternSpans('abc', [{ source: '(?=a)', label: '' }]);
    assert.deepEqual(spans, []);
  });

  test('the match cap bounds work on a text full of matches', () => {
    const text = '1 '.repeat(5000);
    const spans = findPatternSpans(text, [{ source: '\\d', label: '' }]);
    assert.ok(spans.length <= 500, String(spans.length));
  });

  test('invalid stored patterns are ignored instead of throwing', () => {
    assert.deepEqual(findPatternSpans('abc', [{ source: '(', label: '' }]), []);
    assert.deepEqual(findPatternSpans('abc', undefined), []);
  });
});
