import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyValue,
  escapeRegexLiteral,
  inferPattern,
  inferPatternFromExamples,
} from './pattern-gen.js';

const matchesIn = (source, text) => [...text.matchAll(new RegExp(source, 'gu'))].map((m) => m[0]);

describe('classifyValue', () => {
  test('ID-like values with digits are regex candidates', () => {
    assert.equal(classifyValue('NV-2024-0012').kind, 'regex');
    assert.equal(classifyValue('0912 345 678').kind, 'regex');
  });

  test('words without digits and accented words are keywords', () => {
    assert.equal(classifyValue('ACME').kind, 'keyword');
    assert.equal(classifyValue('Nguyễn Văn An').kind, 'keyword');
    assert.equal(classifyValue('Phố Huế').kind, 'keyword');
  });

  test('too short or too long values are invalid', () => {
    assert.equal(classifyValue('12').kind, 'invalid');
    assert.equal(classifyValue('   ').kind, 'invalid');
    assert.equal(classifyValue('1'.repeat(201)).kind, 'invalid');
    assert.equal(classifyValue(42).kind, 'invalid');
  });
});

describe('inferPattern (single example)', () => {
  test('digit runs become fixed-count classes and separators stay literal', () => {
    const p = inferPattern('NV-2024-0012');
    assert.equal(p.kind, 'regex');
    assert.equal(p.source, '(?<![\\p{L}\\d])NV-\\d{4}-\\d{4}(?![\\p{L}\\d])');
    assert.deepEqual(matchesIn(p.source, 'Mã NV-2024-0012, và NV-2025-0099.'), ['NV-2024-0012', 'NV-2025-0099']);
  });

  test('does not match inside a longer digit or letter run', () => {
    const p = inferPattern('123-456');
    assert.deepEqual(matchesIn(p.source, ' 123-4567 123-456 '), ['123-456']);
    assert.deepEqual(matchesIn(p.source, 'a123-456b'), []);
  });

  test('letter case is kept: upper-case IDs do not match lower-case text', () => {
    const p = inferPattern('AB12');
    assert.deepEqual(matchesIn(p.source, 'ab12 AB12'), ['AB12']);
  });

  test('keyword-like values are returned as keywords, not regex', () => {
    assert.deepEqual(inferPattern('Nguyễn Văn An'), { kind: 'keyword', keyword: 'Nguyễn Văn An' });
    assert.equal(inferPattern('x'), null);
  });

  test('regex metacharacters in the example are escaped', () => {
    const p = inferPattern('A.B+1');
    assert.deepEqual(matchesIn(p.source, 'A.B+1 AxB+1'), ['A.B+1']);
  });

  test('escapeRegexLiteral escapes syntax characters only (valid under the u flag)', () => {
    assert.equal(escapeRegexLiteral('a.b*c'), 'a\\.b\\*c');
    assert.doesNotThrow(() => new RegExp(escapeRegexLiteral('(x)[y]{z}|/-'), 'gu'));
  });
});

describe('inferPatternFromExamples (several examples)', () => {
  test('same structure with different digit counts becomes a bounded quantifier', () => {
    const out = inferPatternFromExamples(['NV-2024-0012', 'NV-99-123456']);
    assert.equal(out.shapes, 1);
    assert.deepEqual(out.keywords, []);
    assert.ok(out.regexSource.includes('\\d{2,4}'), out.regexSource);
    assert.deepEqual(matchesIn(out.regexSource, 'NV-2024-0012 NV-99-123456 NV-1-1'), [
      'NV-2024-0012',
      'NV-99-123456',
    ]);
  });

  test('different structures are joined as alternatives, each still matching', () => {
    const out = inferPatternFromExamples(['0912 345 678', 'AB-1234']);
    assert.equal(out.shapes, 2);
    assert.deepEqual(matchesIn(out.regexSource, 'gọi 0912 345 678 hoặc AB-1234'), ['0912 345 678', 'AB-1234']);
  });

  test('keywords are separated out and no regex is produced when nothing is ID-like', () => {
    const out = inferPatternFromExamples(['Nguyễn Văn An', 'ACME']);
    assert.equal(out.regexSource, null);
    assert.deepEqual(out.keywords, ['Nguyễn Văn An', 'ACME']);
  });

  test('empty or non-array input yields nothing', () => {
    assert.deepEqual(inferPatternFromExamples([]), { regexSource: null, keywords: [], shapes: 0 });
    assert.deepEqual(inferPatternFromExamples(null), { regexSource: null, keywords: [], shapes: 0 });
  });

  test('every generated source compiles under the u flag', () => {
    const samples = ['NV-2024-0012', '0912 345 678', 'AB12.CD34', 'x_1-2/3', 'K(9)+[7]'];
    for (const s of samples) {
      const p = inferPattern(s);
      assert.doesNotThrow(() => new RegExp(p.source, 'gu'), s);
    }
  });
});
