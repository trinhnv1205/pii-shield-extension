import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_CACHE_KEY,
  ModelHashMismatchError,
  base64ToBytes,
  bytesToBase64,
  computeSha256Hex,
  createMemoryStorage,
  createModelLoader,
  createModelServingFetch,
  verifyModelBytes,
} from './model-loader.js';

const encoder = new TextEncoder();
const FAKE_MODEL = encoder.encode('fake-onnx-model-bytes-for-tests');

async function shaOf(bytes) {
  return computeSha256Hex(bytes);
}

function fakeFetchOf(bytes, calls) {
  return async (url) => {
    calls.push(String(url));
    return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  };
}

describe('computeSha256Hex / verifyModelBytes', () => {
  test('matches the well-known SHA-256 of "abc"', async () => {
    const sha = await computeSha256Hex(encoder.encode('abc'));
    assert.equal(sha, 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  test('verifyModelBytes accepts only the exact pin', async () => {
    const sha = await shaOf(FAKE_MODEL);
    assert.equal(await verifyModelBytes(FAKE_MODEL, sha), true);
    assert.equal(await verifyModelBytes(FAKE_MODEL, '0'.repeat(64)), false);
  });
});

describe('base64 round-trip', () => {
  test('round-trips all byte values and multi-KB inputs', () => {
    const all = new Uint8Array(256);
    for (let i = 0; i < 256; i++) all[i] = i;
    assert.deepEqual(base64ToBytes(bytesToBase64(all)), all);

    const big = new Uint8Array(100_000);
    for (let i = 0; i < big.length; i++) big[i] = (i * 31) & 0xff;
    assert.deepEqual(base64ToBytes(bytesToBase64(big)), big);
  });
});

describe('createModelLoader', () => {
  test('downloads once, verifies, caches, then serves from cache', async () => {
    const pin = await shaOf(FAKE_MODEL);
    const storage = createMemoryStorage();
    const calls = [];
    const loader = createModelLoader({
      fetchImpl: fakeFetchOf(FAKE_MODEL, calls),
      storage,
      pinnedSha256: pin,
      expectedBytes: FAKE_MODEL.length,
      modelUrl: 'https://example.test/onnx/model_q4.onnx',
    });

    const first = await loader.loadModelBytes();
    assert.deepEqual(first, FAKE_MODEL);
    assert.equal(calls.length, 1);

    const entry = await storage.get(MODEL_CACHE_KEY);
    assert.equal(entry.sha256, pin);
    assert.equal(entry.bytes, FAKE_MODEL.length);
    assert.deepEqual(base64ToBytes(entry.base64), FAKE_MODEL);

    const second = await loader.loadModelBytes();
    assert.deepEqual(second, FAKE_MODEL);
    assert.equal(calls.length, 1, 'second load must come from cache, not the network');
  });

  test('hash mismatch rejects and caches nothing', async () => {
    const storage = createMemoryStorage();
    const loader = createModelLoader({
      fetchImpl: fakeFetchOf(FAKE_MODEL, []),
      storage,
      pinnedSha256: '0'.repeat(64),
      expectedBytes: FAKE_MODEL.length,
      modelUrl: 'https://example.test/onnx/model_q4.onnx',
    });
    await assert.rejects(loader.loadModelBytes(), ModelHashMismatchError);
    assert.equal(await storage.get(MODEL_CACHE_KEY), undefined);
  });

  test('corrupt cache entry is ignored and re-downloaded', async () => {
    const pin = await shaOf(FAKE_MODEL);
    const storage = createMemoryStorage();
    await storage.set(MODEL_CACHE_KEY, { sha256: pin, bytes: FAKE_MODEL.length, base64: bytesToBase64(encoder.encode('tampered-bytes!!')) });
    const calls = [];
    const loader = createModelLoader({
      fetchImpl: fakeFetchOf(FAKE_MODEL, calls),
      storage,
      pinnedSha256: pin,
      expectedBytes: FAKE_MODEL.length,
      modelUrl: 'https://example.test/onnx/model_q4.onnx',
    });
    assert.deepEqual(await loader.loadModelBytes(), FAKE_MODEL);
    assert.equal(calls.length, 1);
  });

  test('HTTP failure throws and caches nothing', async () => {
    const storage = createMemoryStorage();
    const loader = createModelLoader({
      fetchImpl: async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }),
      storage,
      modelUrl: 'https://example.test/onnx/model_q4.onnx',
    });
    await assert.rejects(loader.loadModelBytes(), /HTTP 404/);
    assert.equal(await storage.get(MODEL_CACHE_KEY), undefined);
  });
});

describe('createModelServingFetch', () => {
  test('serves the model file from verified bytes, delegates everything else', async () => {
    const delegated = [];
    const baseFetch = async (input) => {
      delegated.push(String(input));
      return new Response('tokenizer-bytes');
    };
    const fetchImpl = createModelServingFetch(FAKE_MODEL, baseFetch);

    const modelRes = await fetchImpl('https://huggingface.co/newmean-ai/pii-small/resolve/v1.1.0/onnx/model_q4.onnx');
    assert.equal(modelRes.ok, true);
    assert.equal(modelRes.headers.get('content-length'), String(FAKE_MODEL.length));
    assert.deepEqual(new Uint8Array(await modelRes.arrayBuffer()), FAKE_MODEL);
    assert.equal(delegated.length, 0);

    const tokRes = await fetchImpl('https://huggingface.co/newmean-ai/pii-small/resolve/v1.1.0/tokenizer.web.json');
    assert.equal(await tokRes.text(), 'tokenizer-bytes');
    assert.deepEqual(delegated, [
      'https://huggingface.co/newmean-ai/pii-small/resolve/v1.1.0/tokenizer.web.json',
    ]);
  });
});
