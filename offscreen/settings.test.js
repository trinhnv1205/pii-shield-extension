import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  SETTING_TYPES,
  applySettingsToSpans,
  createSettingsStore,
  findKeywordSpans,
  loadSettings,
  normalizeSettings,
  parseKeywordList,
  saveSettings,
} from './settings.js';
import { createMemoryStorage } from './model-loader.js';
import { detectPii } from './pipeline.js';

const spanAt = (text, type, needle) => {
  const start = text.indexOf(needle);
  return { type, text: needle, start, end: start + needle.length };
};

describe('normalizeSettings / parseKeywordList', () => {
  test('null/garbage yields defaults (everything on, empty lists)', () => {
    assert.deepEqual(normalizeSettings(null), {
      enabled: DEFAULT_SETTINGS.enabled,
      allowlist: [],
      denylist: [],
      patterns: [],
    });
    assert.equal(Object.keys(DEFAULT_SETTINGS.enabled).length, SETTING_TYPES.length);
  });

  test('only an explicit false disables a type', () => {
    const s = normalizeSettings({ enabled: { EMAIL: false, PHONE: 'yes', CCCD: 0 } });
    assert.equal(s.enabled.EMAIL, false);
    assert.equal(s.enabled.PHONE, true);
    assert.equal(s.enabled.CCCD, true);
    assert.equal(s.enabled.PERSON, true);
  });

  test('keyword parsing: commas/newlines, trim, dedupe case-insensitively', () => {
    assert.deepEqual(parseKeywordList('a, b\nc,,a'), ['a', 'b', 'c']);
    assert.deepEqual(parseKeywordList(['ACME', ' acme ', '', 42]), ['ACME', '42']);
    assert.deepEqual(parseKeywordList(undefined), []);
  });
});

describe('applySettingsToSpans', () => {
  const text = 'mail a@x.com phone 0912345678';
  const spans = [spanAt(text, 'EMAIL', 'a@x.com'), spanAt(text, 'PHONE', '0912345678')];

  test('toggle off a type excludes only that type', () => {
    const out = applySettingsToSpans(text, spans, { enabled: { EMAIL: false } });
    assert.deepEqual(out.map((s) => s.type), ['PHONE']);
  });

  test('allowlisted term removes matching spans even if a detector found them', () => {
    const out = applySettingsToSpans(text, spans, { allowlist: ['X.COM'] });
    assert.deepEqual(out.map((s) => s.type), ['PHONE']);
  });

  test('denylisted term appears as CUSTOM regardless of detectors', () => {
    const t2 = 'mã bí mật XYZ123 ở đây';
    const out = applySettingsToSpans(t2, [], { denylist: ['xyz123'] });
    assert.deepEqual(out, [{ type: 'CUSTOM', text: 'XYZ123', start: t2.indexOf('XYZ123'), end: t2.indexOf('XYZ123') + 6 }]);
  });

  test('denylist wins over allowlist for the same term', () => {
    const t2 = 'XYZ123';
    const out = applySettingsToSpans(t2, [spanAt(t2, 'SECRET', 'XYZ123')], {
      allowlist: ['xyz123'],
      denylist: ['XYZ123'],
    });
    assert.deepEqual(out.map((s) => s.type), ['CUSTOM']);
  });

  test('unknown span types pass through by default', () => {
    const out = applySettingsToSpans('abcd', [{ type: 'CUSTOM', text: 'ab', start: 0, end: 2 }], {});
    assert.deepEqual(out.map((s) => s.type), ['CUSTOM']);
  });
});

describe('findKeywordSpans', () => {
  test('finds every case-insensitive occurrence with exact offsets', () => {
    const spans = findKeywordSpans('An an AN', ['an']);
    assert.deepEqual(spans.map((s) => s.start), [0, 3, 6]);
    assert.ok(spans.every((s) => s.type === 'CUSTOM'));
  });

  test('offsets stay exact when case folding changes length (İ)', () => {
    // 'İ'.toLowerCase() is two code units; indexing a lowercased copy of the
    // text would shift the span and mask the wrong slice.
    const text = 'İSTANBUL liên hệ an.nguyen@example.com!';
    const spans = findKeywordSpans(text, ['an.nguyen@example.com']);
    assert.equal(spans.length, 1);
    assert.equal(text.slice(spans[0].start, spans[0].end), 'an.nguyen@example.com');
    assert.equal(spans[0].text, 'an.nguyen@example.com');
  });

  test('finds overlapping occurrences and treats regex chars literally', () => {
    const spans = findKeywordSpans('aaaa a+b', ['aa', 'a+b']);
    assert.deepEqual(spans.map((s) => s.start), [0, 1, 2, 5]);
    assert.equal('aaaa a+b'.slice(spans[3].start, spans[3].end), 'a+b');
  });
});

describe('settings store (memory adapter stand-in for chrome.storage.local)', () => {
  test('save then load round-trips normalized settings; empty loads defaults', async () => {
    const storage = createMemoryStorage();
    assert.deepEqual(await loadSettings(storage), normalizeSettings(null));

    await saveSettings({ enabled: { EMAIL: false }, allowlist: 'a@x.com, b@y.com', denylist: ['sếp'] }, storage);
    const loaded = await loadSettings(storage);
    assert.equal(loaded.enabled.EMAIL, false);
    assert.deepEqual(loaded.allowlist, ['a@x.com', 'b@y.com']);
    assert.deepEqual(loaded.denylist, ['sếp']);

    const store = createSettingsStore(storage);
    assert.deepEqual(await store.load(), loaded);
  });
});

describe('detectPii with settings', () => {
  test('disabled model type is excluded; rules still run', async () => {
    const text = 'Nguyễn Văn An, mail a@x.com';
    const modelDetector = async (t) => [
      { start: 0, end: 'Nguyễn Văn An'.length, label: 'PERSON', source: 'model' },
    ];
    const { spans } = await detectPii(text, { modelDetector, settings: { enabled: { PERSON: false } } });
    assert.deepEqual(spans.map((s) => s.type), ['EMAIL']);
  });

  test('allowlist suppresses a rule hit; denylist adds CUSTOM', async () => {
    const text = 'mail a@example.com, mã BíMật99';
    const { spans } = await detectPii(text, {
      settings: { allowlist: ['example.com'], denylist: ['BíMật99'] },
    });
    assert.deepEqual(spans.map((s) => s.type), ['CUSTOM']);
    assert.equal(spans[0].text, 'BíMật99');
  });

  test('without settings, behavior is unchanged', async () => {
    const { spans } = await detectPii('mail a@x.com');
    assert.deepEqual(spans.map((s) => s.type), ['EMAIL']);
  });
});
