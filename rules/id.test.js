import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectCccd, detectCmnd } from './id.js';

const texts = (spans) => spans.map((s) => s.text);

describe('detectCccd', () => {
  test('finds exactly 12 contiguous digits', () => {
    const input = 'CCCD: 079123456789';
    const spans = detectCccd(input);
    assert.deepEqual(texts(spans), ['079123456789']);
    assert.equal(spans[0].type, 'CCCD');
    assert.equal(input.slice(spans[0].start, spans[0].end), spans[0].text);
  });

  test('does not match inside a longer digit string', () => {
    assert.deepEqual(detectCccd('1079123456789'), []); // 13 digits
    assert.deepEqual(detectCccd('123456789012345678'), []); // 18 digits
    assert.deepEqual(detectCccd('x0791234567899'), []); // trailing extra digit
  });

  test('rejects shorter digit strings', () => {
    assert.deepEqual(detectCccd('07912345678'), []); // 11 digits
    assert.deepEqual(detectCccd('0912345678'), []); // 10-digit phone
    assert.deepEqual(detectCccd('123456789'), []); // 9-digit CMND
  });

  test('finds grouped CCCD (4-4-4 and 3-3-3-3, space/dot/dash)', () => {
    for (const input of ['0123 4567 8901', '0123.4567.8901', '0123-4567-8901', '012 345 678 901']) {
      const spans = detectCccd(`CCCD: ${input}`);
      assert.deepEqual(texts(spans), [input], input);
      assert.equal(spans[0].type, 'CCCD');
    }
  });

  test('grouped CCCD does not fire inside longer grouped numbers', () => {
    assert.deepEqual(detectCccd('4111 1111 1111 1111'), []); // 16-digit card shape
    assert.deepEqual(detectCccd('9 0123 4567 8901'), []); // extra leading group
    assert.deepEqual(detectCccd('0123 4567 8901 2'), []); // extra trailing group
    assert.deepEqual(detectCccd('0123 4567 890'), []); // 11 digits grouped
    assert.deepEqual(detectCccd('0912 345 678'), []); // VN phone grouping (4-3-3)
  });
});

describe('detectCmnd', () => {
  test('finds exactly 9 contiguous digits', () => {
    const spans = detectCmnd('CMND số 123456789');
    assert.deepEqual(texts(spans), ['123456789']);
    assert.equal(spans[0].type, 'CMND');
  });

  test('does not match inside longer digit strings', () => {
    assert.deepEqual(detectCmnd('079123456789'), []); // inside a 12-digit CCCD
    assert.deepEqual(detectCmnd('0912345678'), []); // inside a 10-digit phone
    assert.deepEqual(detectCmnd('12345678'), []); // 8 digits
  });
});
