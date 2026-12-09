import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlaceholderSession, getMapping, maskText, placeholderFor } from './placeholders.js';

const span = (type, text, needle, from = 0) => {
  const start = text.indexOf(needle, from);
  return { type, text: needle, start, end: start + needle.length };
};

describe('placeholderFor / session reuse', () => {
  test('same (type, value) reuses one placeholder; counters are per-type', () => {
    const session = createPlaceholderSession();
    assert.equal(placeholderFor(session, 'EMAIL', 'a@x.com'), '[EMAIL_1]');
    assert.equal(placeholderFor(session, 'EMAIL', 'a@x.com'), '[EMAIL_1]');
    assert.equal(placeholderFor(session, 'EMAIL', 'b@x.com'), '[EMAIL_2]');
    assert.equal(placeholderFor(session, 'PHONE', '0912345678'), '[PHONE_1]');
    // same string, different type -> different placeholder
    assert.equal(placeholderFor(session, 'USERNAME', 'a@x.com'), '[USERNAME_1]');
  });

  test('getMapping returns a copy isolated from the session', () => {
    const session = createPlaceholderSession();
    placeholderFor(session, 'EMAIL', 'a@x.com');
    const copy = getMapping(session);
    assert.deepEqual(copy, { '[EMAIL_1]': 'a@x.com' });
    copy['[EMAIL_1]'] = 'tampered';
    copy['[PHONE_9]'] = 'x';
    assert.deepEqual(getMapping(session), { '[EMAIL_1]': 'a@x.com' });
  });
});

describe('maskText', () => {
  test('replaces spans left-to-right and reuses placeholders for repeats', () => {
    const text = 'Gửi a@x.com và a@x.com, SĐT 0912345678';
    const spans = [span('EMAIL', text, 'a@x.com'), span('EMAIL', text, 'a@x.com', 8), span('PHONE', text, '0912345678')];
    const { maskedText, entries } = maskText(text, spans);
    assert.equal(maskedText, 'Gửi [EMAIL_1] và [EMAIL_1], SĐT [PHONE_1]');
    assert.deepEqual(entries.map((e) => e.placeholder), ['[EMAIL_1]', '[EMAIL_1]', '[PHONE_1]']);
    assert.deepEqual(entries.map((e) => e.value), ['a@x.com', 'a@x.com', '0912345678']);
  });

  test('session persists across messages in the same tab', () => {
    const session = createPlaceholderSession();
    const first = maskText('mail a@x.com', [span('EMAIL', 'mail a@x.com', 'a@x.com')], session);
    assert.equal(first.maskedText, 'mail [EMAIL_1]');

    const secondText = 'lại a@x.com và b@y.com';
    const second = maskText(
      secondText,
      [span('EMAIL', secondText, 'a@x.com'), span('EMAIL', secondText, 'b@y.com')],
      session,
    );
    assert.equal(second.maskedText, 'lại [EMAIL_1] và [EMAIL_2]');
    assert.deepEqual(getMapping(session), { '[EMAIL_1]': 'a@x.com', '[EMAIL_2]': 'b@y.com' });
  });

  test('a fresh session starts numbering from 1 again', () => {
    const text = 'a@x.com';
    const { maskedText } = maskText(text, [span('EMAIL', text, 'a@x.com')], createPlaceholderSession());
    assert.equal(maskedText, '[EMAIL_1]');
  });

  test('segments tile the masked text exactly (for the modal)', () => {
    const text = 'Nguyễn Văn An, mail a@x.com';
    const spans = [span('PERSON', text, 'Nguyễn Văn An'), span('EMAIL', text, 'a@x.com')];
    const { maskedText, segments } = maskText(text, spans);
    assert.equal(segments.map((s) => s.text).join(''), maskedText);
    assert.deepEqual(segments.map((s) => s.kind), ['placeholder', 'text', 'placeholder']);
    assert.equal(segments[0].type, 'PERSON');
    assert.equal(segments[2].value, 'a@x.com');
  });

  test('tolerates unsorted input and drops overlapping/invalid spans', () => {
    const text = '0123456789';
    const { maskedText, entries } = maskText(text, [
      { type: 'PHONE', start: 0, end: 10 },
      { type: 'CMND', start: 3, end: 12 }, // overlaps + out of bounds
      { type: 'EMAIL', start: 2, end: 5 }, // overlaps the kept span
    ]);
    assert.equal(maskedText, '[PHONE_1]');
    assert.equal(entries.length, 1);
  });

  test('multi-line span (e.g. private key block) is replaced whole', () => {
    const block = '-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----';
    const text = `trước\n${block}\nsau`;
    const start = text.indexOf(block);
    const { maskedText } = maskText(text, [{ type: 'API_KEY', start, end: start + block.length }]);
    assert.equal(maskedText, 'trước\n[API_KEY_1]\nsau');
  });

  test('non-string text throws; no spans returns the text unchanged', () => {
    assert.throws(() => maskText(42, []), TypeError);
    assert.equal(maskText('không có PII', []).maskedText, 'không có PII');
  });
});
