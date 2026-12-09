import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { luhnCheck, detectCards } from './card.js';

const texts = (spans) => spans.map((s) => s.text);

describe('luhnCheck', () => {
  test('accepts known-valid numbers, plain and formatted', () => {
    assert.equal(luhnCheck('4111111111111111'), true); // Visa test number
    assert.equal(luhnCheck('4111 1111 1111 1111'), true);
    assert.equal(luhnCheck('4111-1111-1111-1111'), true);
    assert.equal(luhnCheck('378282246310005'), true); // Amex test number
    assert.equal(luhnCheck('5555555555554444'), true); // Mastercard test number
    assert.equal(luhnCheck('6011111111111117'), true); // Discover test number
  });

  test('rejects a number changed by one digit', () => {
    assert.equal(luhnCheck('4111111111111112'), false);
    assert.equal(luhnCheck('378282246310006'), false);
  });

  test('rejects non-digit / empty / non-string input', () => {
    assert.equal(luhnCheck('4111a11111111111'), false);
    assert.equal(luhnCheck(''), false);
    assert.equal(luhnCheck('   '), false);
    assert.equal(luhnCheck(null), false);
    assert.equal(luhnCheck(undefined), false);
    assert.equal(luhnCheck(4111111111111111), false);
  });
});

describe('detectCards', () => {
  test('finds contiguous, space-grouped and dash-grouped cards', () => {
    assert.deepEqual(texts(detectCards('4111111111111111')), ['4111111111111111']);
    assert.deepEqual(texts(detectCards('thẻ 4111 1111 1111 1111')), ['4111 1111 1111 1111']);
    assert.deepEqual(texts(detectCards('3782 822463 10005')), ['3782 822463 10005']);
    assert.equal(detectCards('4111111111111111')[0].type, 'CARD');
  });

  test('rejects card-shaped numbers that fail Luhn', () => {
    assert.deepEqual(detectCards('4111111111111112'), []); // last digit off by one
    assert.deepEqual(detectCards('4111 1111 1111 1112'), []);
    assert.deepEqual(detectCards('1234567812345678'), []); // shape only, no Luhn pass
  });

  test('rejects numbers that are too short to be cards', () => {
    assert.deepEqual(detectCards('411111111111'), []); // 12 digits
    assert.deepEqual(detectCards('079123456789'), []); // CCCD shape
  });
});
