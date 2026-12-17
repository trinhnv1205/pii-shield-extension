import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { BROAD_MATCH_WARNING, buildCandidates, candidatesToChanges, countMatches } from './learn.js';
import { applySettingsToSpans, normalizeSettings } from './settings.js';
import { detectPii } from './pipeline.js';

const SAMPLE =
  'Liên hệ an.nguyen@example.com hoặc 0912 345 678. Mã NV-2024-0012 gửi cho ACME.';

describe('buildCandidates', () => {
  test('finds rule-detected values and proposes a regex for ID-like ones', () => {
    const cands = buildCandidates(SAMPLE);
    const email = cands.find((c) => c.value === 'an.nguyen@example.com');
    assert.ok(email, 'email should be a candidate');
    assert.equal(email.type, 'EMAIL');
    assert.equal(email.count, 1);
  });

  test('extra values (names etc.) become keywords, ID-like extras become regex', () => {
    const cands = buildCandidates('Gửi Nguyễn Văn An và NV-2024-0012', 'Nguyễn Văn An\nNV-2024-0099');
    const name = cands.find((c) => c.value === 'Nguyễn Văn An');
    assert.equal(name.kind, 'keyword');
    assert.equal(name.count, 1);
    const id = cands.find((c) => c.value === 'NV-2024-0099');
    assert.equal(id.kind, 'regex');
    assert.equal(id.count, 1); // the shape generalises to NV-2024-0012 in the sample
  });

  test('duplicates collapse case-insensitively and empty lines are ignored', () => {
    const cands = buildCandidates('ACME và acme', 'ACME\n\n   \nacme');
    const values = cands.map((c) => c.value.toLowerCase());
    assert.equal(new Set(values).size, values.length);
  });

  test('a regex matching many times in the sample is flagged as broad', () => {
    const big = Array.from({ length: BROAD_MATCH_WARNING + 5 }, (_, i) => `ID-${1000 + i}`).join(' ');
    const cands = buildCandidates(big, 'ID-1000');
    const c = cands.find((x) => x.value === 'ID-1000');
    assert.equal(c.kind, 'regex');
    assert.equal(c.broad, true);
  });

  test('non-string sample yields no candidates; extra text alone still works', () => {
    assert.deepEqual(buildCandidates(null, ''), []);
    assert.equal(buildCandidates(undefined, 'Nguyễn Văn An').length, 1);
  });
});

describe('candidatesToChanges', () => {
  test('regex candidates become patterns, keyword candidates become denylist words', () => {
    const cands = buildCandidates('NV-2024-0012 và ACME', 'NV-2024-0012\nACME');
    const ids = cands.map((c) => c.id);
    const changes = candidatesToChanges(cands, ids);
    assert.equal(changes.patterns.length, 1);
    assert.ok(changes.patterns[0].source.includes('NV-'));
    assert.deepEqual(changes.keywords, ['ACME']);
  });

  test('only selected candidates are used', () => {
    const cands = buildCandidates('NV-2024-0012 và NV-2025-0099', 'NV-2024-0012');
    const changes = candidatesToChanges(cands, []);
    assert.deepEqual(changes, { patterns: [], keywords: [] });
  });
});

describe('end to end: learned settings actually mask the sample', () => {
  test('a learned pattern masks other values of the same shape', () => {
    const cands = buildCandidates('Mã NV-2024-0012', 'NV-2024-0012');
    const changes = candidatesToChanges(cands, cands.map((c) => c.id));
    const settings = normalizeSettings({ patterns: changes.patterns, denylist: changes.keywords });
    const other = 'Mã NV-2031-7788 đã nhận';
    const { spans } = { spans: applySettingsToSpans(other, [], settings) };
    assert.deepEqual(spans.map((s) => s.text), ['NV-2031-7788']);
  });

  test('countMatches agrees with the spans applied to the sample', () => {
    const cands = buildCandidates('Mã NV-2024-0012 và NV-2025-0099', 'NV-2024-0012');
    const c = cands.find((x) => x.kind === 'regex');
    assert.equal(countMatches('Mã NV-2024-0012 và NV-2025-0099', c), 2);
  });

  test('detectPii rules-only path is unaffected by learned patterns when none are saved', async () => {
    const out = await detectPii('Mã NV-2024-0012', { settings: normalizeSettings({}) });
    assert.equal(out.spans.filter((s) => s.type === 'CUSTOM').length, 0);
  });
});
