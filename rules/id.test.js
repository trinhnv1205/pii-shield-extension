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
