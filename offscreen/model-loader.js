// One-time download + SHA-256 verification + cache for the ONNX model file.
//
// The model file is downloaded ONCE from Hugging Face, its SHA-256 must match
// PINNED_SHA256 below, and only then are the bytes cached in
// chrome.storage.local (base64-encoded binary in a single entry; no user text
// or mappings are ever stored here). On a hash mismatch the download is
// rejected and nothing is cached.
//
// PINNED_SHA256 provenance: the file at MODEL_URL was downloaded and hashed
// with Node crypto; the result matches both the size published in the HF API
// (7,112,241 bytes at revision v1.1.0) and the pin for size "small" / variant
// "q4" inside @newmean-ai/pii's own MODEL_FILES table. See README.md.

export const MODEL_REPO = 'newmean-ai/pii-small';
export const MODEL_VERSION_TAG = 'v1.1.0';
export const MODEL_FILE_PATH = 'onnx/model_q4.onnx';
export const MODEL_URL = `https://huggingface.co/${MODEL_REPO}/resolve/${MODEL_VERSION_TAG}/${MODEL_FILE_PATH}`;
export const MODEL_BYTES = 7112241;
export const PINNED_SHA256 = '1cbd7e8e4d840db3d919838fc9dc4496a324af40016508faf71ba2d001ad9e4d';

export const MODEL_CACHE_KEY = 'piiModelCache.v1';

export class ModelHashMismatchError extends Error {
  constructor(expected, actual) {
    super(`Model SHA-256 mismatch: expected ${expected}, got ${actual}. Refusing to cache or use the file.`);
    this.name = 'ModelHashMismatchError';
    this.expected = expected;
    this.actual = actual;
  }
}

function subtleDigest() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('crypto.subtle is unavailable (secure context required) to verify the model file');
  }
  return subtle;
}

export async function computeSha256Hex(bytes, subtle = subtleDigest()) {
  const source = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await subtle.digest('SHA-256', source);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyModelBytes(bytes, pinnedSha256 = PINNED_SHA256, subtle) {
  return (await computeSha256Hex(bytes, subtle)) === pinnedSha256;
}

// Chunked conversions so multi-MB inputs never hit argument-count limits.
export function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < u8.length; i += CHUNK) {
    binary += String.fromCharCode(...u8.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  const CHUNK = 0x8000;
  for (let i = 0; i < binary.length; i += CHUNK) {
    const slice = binary.slice(i, i + CHUNK);
    for (let j = 0; j < slice.length; j++) bytes[i + j] = slice.charCodeAt(j);
  }
  return bytes;
}

// Storage adapter shape used internally: { get(key), set(key, value), remove(key) }.
export function createMemoryStorage() {
  const map = new Map();
  return {
    async get(key) {
      return map.get(key);
    },
    async set(key, value) {
      map.set(key, value);
    },
    async remove(key) {
      map.delete(key);
    },
  };
}

function chromeStorageAdapter() {
  const local = globalThis.chrome?.storage?.local;
  if (!local) return null;
  return {
    async get(key) {
      const result = await local.get(key);
      return result?.[key];
    },
    async set(key, value) {
      await local.set({ [key]: value });
    },
    async remove(key) {
      await local.remove(key);
    },
  };
}

/**
 * @param {object} [deps]
 * @param {typeof fetch} [deps.fetchImpl]
 * @param {{get,set,remove}} [deps.storage] defaults to chrome.storage.local, else in-memory
 * @param {SubtleCrypto} [deps.subtle]
 * @param {string} [deps.modelUrl]
 * @param {string} [deps.pinnedSha256]
 * @param {number} [deps.expectedBytes]
 */
export function createModelLoader(deps = {}) {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch?.bind(globalThis);
  const storage = deps.storage ?? chromeStorageAdapter() ?? createMemoryStorage();
  const modelUrl = deps.modelUrl ?? MODEL_URL;
  const pinnedSha256 = deps.pinnedSha256 ?? PINNED_SHA256;
  const expectedBytes = deps.expectedBytes ?? MODEL_BYTES;
  const subtle = deps.subtle; // undefined -> global crypto.subtle at call time

  async function readVerifiedCache() {
    let entry;
    try {
      entry = await storage.get(MODEL_CACHE_KEY);
    } catch {
      return null;
    }
    if (!entry || typeof entry.base64 !== 'string') return null;
    let bytes;
    try {
      bytes = base64ToBytes(entry.base64);
    } catch {
      return null; // corrupt entry: treat as a miss, caller re-downloads
    }
    if (expectedBytes && bytes.length !== expectedBytes) return null;
    try {
      return (await computeSha256Hex(bytes, subtle)) === pinnedSha256 ? bytes : null;
    } catch {
      return null;
    }
  }

  async function loadModelBytes({ forceRefresh = false } = {}) {
    if (!forceRefresh) {
      const cached = await readVerifiedCache();
      if (cached) return cached;
    }
    if (typeof fetchImpl !== 'function') {
      throw new Error('No fetch implementation available to download the PII model');
    }
    const response = await fetchImpl(modelUrl);
    if (!response?.ok) {
      throw new Error(
        `Failed to download PII model from ${modelUrl}: HTTP ${response?.status ?? 'unknown'}`,
      );
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const actual = await computeSha256Hex(bytes, subtle);
    if (actual !== pinnedSha256) {
      // Reject and cache nothing (also drop any stale entry).
      await storage.remove(MODEL_CACHE_KEY).catch(() => {});
      throw new ModelHashMismatchError(pinnedSha256, actual);
    }
    await storage.set(MODEL_CACHE_KEY, {
      sha256: actual,
      bytes: bytes.byteLength,
      base64: bytesToBase64(bytes),
    });
    return bytes;
  }

  return { loadModelBytes };
}

/**
 * A fetch implementation for @newmean-ai/pii's `fetch` option: requests for
 * the ONNX model file are served from the already-verified cached bytes,
 * everything else (the tokenizer file) goes to the real fetch.
 */
export function createModelServingFetch(modelBytes, baseFetch) {
  const fallback = baseFetch ?? globalThis.fetch?.bind(globalThis);
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
    if (url && url.endsWith(`/${MODEL_FILE_PATH}`)) {
      return new Response(modelBytes, {
        status: 200,
        headers: {
          'content-type': 'application/octet-stream',
          'content-length': String(modelBytes.byteLength),
        },
      });
    }
    return fallback(input, init);
  };
}
