import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ibanMod97, isValidIban, detectIbans } from './bank.js';

const texts = (spans) => spans.map((s) => s.text);

// Published valid IBAN examples (GB / DE / FR registries).
const GB = 'GB29NWBK60161331926819';
const DE = 'DE89370400440532013000';
const FR = 'FR1420041010050500013M02606';

describe('ibanMod97 / isValidIban', () => {
  test('valid IBANs have remainder 1, spaced or not', () => {
    for (const iban of [GB, DE, FR]) {
      assert.equal(ibanMod97(iban), 1, iban);
      assert.equal(isValidIban(iban), true, iban);
    }
    assert.equal(isValidIban('GB29 NWBK 6016 1331 9268 19'), true);
    assert.equal(isValidIban('DE89 3704 0044 0532 0130 00'), true);
    assert.equal(isValidIban(GB.toLowerCase()), true);
  });

  test('a one-digit change breaks mod-97', () => {
    assert.notEqual(ibanMod97('GB29NWBK60161331926818'), 1);
    assert.equal(isValidIban('GB29NWBK60161331926818'), false);
    assert.equal(isValidIban('DE89370400440532013001'), false);
    assert.equal(isValidIban('GB29NWBK60161331926810'), false); // check digits wrong
  });

  test('non-IBAN shapes return null / false', () => {
    assert.equal(ibanMod97(''), null);
    assert.equal(ibanMod97('0912345678'), null);
    assert.equal(ibanMod97('GB29NWBK6016'), null); // too short
    assert.equal(ibanMod97(null), null);
    assert.equal(ibanMod97(123), null);
    assert.equal(isValidIban('not-an-iban'), false);
  });
});

describe('detectIbans', () => {
  test('finds contiguous and space-grouped IBANs', () => {
    assert.deepEqual(texts(detectIbans(`TK: ${GB}`)), [GB]);
    assert.deepEqual(texts(detectIbans('chuyển tới DE89 3704 0044 0532 0130 00 nhé')), [
      'DE89 3704 0044 0532 0130 00',
    ]);
    const span = detectIbans(GB)[0];
    assert.equal(span.type, 'IBAN');
  });

  test('rejects IBAN-shaped strings that fail mod-97', () => {
    assert.deepEqual(detectIbans('GB29NWBK60161331926818'), []);
    assert.deepEqual(detectIbans('GB29 NWBK 6016 1331 9268 18'), []);
  });

  test('does not fire on plain digit strings', () => {
    assert.deepEqual(detectIbans('0912345678'), []);
    assert.deepEqual(detectIbans('079123456789'), []);
    assert.deepEqual(detectIbans('4111111111111111'), []);
  });
});
