import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEmails } from './email.js';

const texts = (spans) => spans.map((s) => s.text);

describe('detectEmails', () => {
  test('finds a plain email in Vietnamese text', () => {
    const input = 'Gửi tới nguyen.van.an@example.com nhé';
    const spans = detectEmails(input);
    assert.deepEqual(texts(spans), ['nguyen.van.an@example.com']);
    assert.equal(spans[0].type, 'EMAIL');
    assert.equal(input.slice(spans[0].start, spans[0].end), spans[0].text);
  });

  test('finds multiple emails with +tag and subdomains', () => {
    const spans = detectEmails('a: an+test@sub.domain.vn, b: b@x.co');
    assert.deepEqual(texts(spans), ['an+test@sub.domain.vn', 'b@x.co']);
  });

  test('does not include a sentence-ending dot', () => {
    assert.deepEqual(texts(detectEmails('Mail: a@b.com.')), ['a@b.com']);
  });

  test('rejects non-emails', () => {
    for (const bad of ['@example.com', 'foo@bar', 'foo@bar.c', 'không có email', 'foo@', 'a@@b.com']) {
      assert.deepEqual(detectEmails(bad), [], `expected no email in: ${bad}`);
    }
  });

  test('empty string yields no spans; non-string throws', () => {
    assert.deepEqual(detectEmails(''), []);
    assert.throws(() => detectEmails(null), TypeError);
    assert.throws(() => detectEmails(42), TypeError);
  });
});
