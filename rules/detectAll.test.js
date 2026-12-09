import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectAll } from './index.js';

describe('detectAll (layer 1 integration)', () => {
  test('finds each rule type once in a Vietnamese paragraph', () => {
    const input =
      'Khách Nguyễn Văn An gửi an.nguyen@example.com, SĐT 0912345678, ' +
      'CCCD 079123456789, thẻ 4111 1111 1111 1111, IBAN GB29 NWBK 6016 1331 9268 19.';
    const spans = detectAll(input);
    assert.deepEqual(
      spans.map((s) => s.type),
      ['EMAIL', 'PHONE', 'CCCD', 'CARD', 'IBAN'],
    );
    for (const s of spans) assert.equal(input.slice(s.start, s.end), s.text);
  });

  test('the surrounding name/address text alone yields no rule spans', () => {
    assert.deepEqual(detectAll('Nguyễn Văn An ở 123 Lê Lợi, Hà Nội'), []);
  });

  test('when a phone-looking string sits inside an email, the longer email span wins', () => {
    const spans = detectAll('0912345678@example.com');
    assert.deepEqual(spans.map((s) => s.type), ['EMAIL']);
    assert.equal(spans[0].text, '0912345678@example.com');
  });

  test('a 12-digit CCCD is reported once, not also as CMND/phone/card pieces', () => {
    const spans = detectAll('số 079123456789');
    assert.deepEqual(spans.map((s) => s.type), ['CCCD']);
  });

  test('empty string yields no spans; non-string throws', () => {
    assert.deepEqual(detectAll(''), []);
    assert.throws(() => detectAll(undefined), TypeError);
  });
});
