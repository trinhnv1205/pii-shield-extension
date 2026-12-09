import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { detectApiKeys } from './apikey.js';

const texts = (spans) => spans.map((s) => s.text);

const PRIVATE_KEY_BLOCK = [
  '-----BEGIN RSA PRIVATE KEY-----',
  'MIIEowIBAAKCAQEA7b8examplekeymaterial0',
  'abcdefghijklmnopqrstuvwxyz0123456789',
  '-----END RSA PRIVATE KEY-----',
].join('\n');

describe('detectApiKeys', () => {
  test('finds AWS AKIA keys', () => {
    const spans = detectApiKeys('key=AKIAIOSFODNN7EXAMPLE end');
    assert.deepEqual(texts(spans), ['AKIAIOSFODNN7EXAMPLE']);
    assert.equal(spans[0].type, 'API_KEY');
  });

  test('finds GitHub ghp_ tokens', () => {
    const token = 'ghp_' + 'aB1'.repeat(12); // ghp_ + 36 chars
    assert.deepEqual(texts(detectApiKeys(`token: ${token}`)), [token]);
  });

  test('finds OpenAI-style sk- tokens, including sk-proj-', () => {
    const classic = 'sk-' + 'x'.repeat(48);
    const proj = 'sk-proj-' + 'A1'.repeat(24);
    assert.deepEqual(texts(detectApiKeys(classic)), [classic]);
    assert.deepEqual(texts(detectApiKeys(proj)), [proj]);
  });

  test('captures a whole multi-line PRIVATE KEY block as one span', () => {
    const input = `Nội dung:\n${PRIVATE_KEY_BLOCK}\nHết.`;
    const spans = detectApiKeys(input);
    assert.equal(spans.length, 1);
    assert.equal(spans[0].text, PRIVATE_KEY_BLOCK);
    assert.ok(spans[0].text.includes('\n'), 'span must span multiple lines');
    assert.equal(input.slice(spans[0].start, spans[0].end), PRIVATE_KEY_BLOCK);
  });

  test('captures an unlabelled and an EC PRIVATE KEY block', () => {
    const plain = '-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----';
    const ec = '-----BEGIN EC PRIVATE KEY-----\nabc123\n-----END EC PRIVATE KEY-----';
    assert.deepEqual(texts(detectApiKeys(plain)), [plain]);
    assert.deepEqual(texts(detectApiKeys(ec)), [ec]);
  });

  test('rejects short lookalikes and other PEM blocks', () => {
    for (const bad of [
      'AKIA123',
      'ghp_tooshort',
      'sk-short',
      'task-' + 'x'.repeat(24), // "sk-" preceded by a letter
      '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
      '-----BEGIN RSA PRIVATE KEY-----\nabc\n', // unterminated: no END line
    ]) {
      assert.deepEqual(detectApiKeys(bad), [], `expected no api key in: ${JSON.stringify(bad)}`);
    }
  });

  test('finds several token kinds in one text, sorted by offset', () => {
    const input = `sk-${'x'.repeat(24)} AKIAIOSFODNN7EXAMPLE`;
    const spans = detectApiKeys(input);
    assert.deepEqual(spans.map((s) => s.start), [...spans.map((s) => s.start)].sort((a, b) => a - b));
    assert.equal(spans.length, 2);
  });
});
