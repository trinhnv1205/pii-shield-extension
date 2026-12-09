import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectVnPhones } from './phone.js';

const texts = (spans) => spans.map((s) => s.text);

describe('detectVnPhones', () => {
  test('finds a local 10-digit mobile (0[3-9]...)', () => {
    const spans = detectVnPhones('SĐT: 0912345678');
    assert.deepEqual(texts(spans), ['0912345678']);
    assert.equal(spans[0].type, 'PHONE');
  });

  test('accepts each leading digit 3-9', () => {
    for (const d of '3456789') {
      assert.equal(detectVnPhones(`0${d}12345678`).length, 1, `0${d}...`);
    }
  });

  test('finds +84 and bare-84 international forms', () => {
    assert.deepEqual(texts(detectVnPhones('+84912345678')), ['+84912345678']);
    assert.deepEqual(texts(detectVnPhones('84 912345678')), ['84 912345678']);
  });

  test('finds space/dot grouped forms', () => {
    assert.deepEqual(texts(detectVnPhones('0912 345 678')), ['0912 345 678']);
    assert.deepEqual(texts(detectVnPhones('+84 912.345.678')), ['+84 912.345.678']);
  });

  test('rejects landlines and wrong lengths', () => {
    for (const bad of [
      '0212345678', // landline prefix 02
      '0112345678', // 01x are no longer mobiles
      '091234567', // only 9 digits
      '09123456789', // 11 digits, and must not match a 10-digit substring
      '+1 202 555 0123', // US number
      '+84 212345678', // +84 followed by landline-style 2
      '1234567890',
    ]) {
      assert.deepEqual(detectVnPhones(bad), [], `expected no phone in: ${bad}`);
    }
  });

  test('does not match inside a longer digit string', () => {
    assert.deepEqual(detectVnPhones('10912345678'), []);
    assert.deepEqual(detectVnPhones('079123456789'), []); // 12-digit CCCD shape
  });
});
