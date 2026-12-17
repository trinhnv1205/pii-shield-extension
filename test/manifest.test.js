import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'));

describe('manifest.json (step 2 skeleton)', () => {
  test('is Manifest V3 with the offscreen permission', () => {
    assert.equal(manifest.manifest_version, 3);
    assert.ok(manifest.permissions.includes('offscreen'));
    assert.equal(manifest.background.service_worker, 'background/service-worker.js');
    assert.equal(manifest.options_page, 'options/options.html');
  });

  test('host_permissions are exactly the five allowed origins', () => {
    assert.deepEqual([...manifest.host_permissions].sort(), [
      'https://cdn-lfs.huggingface.co/*',
      'https://chatgpt.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
      'https://huggingface.co/*',
    ]);
  });

  test("CSP allows wasm via 'wasm-unsafe-eval' only — no bare 'unsafe-eval'", () => {
    const csp = manifest.content_security_policy.extension_pages;
    assert.equal(csp, "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'");
    const tokens = csp.split(/[\s;]+/).filter(Boolean);
    assert.ok(tokens.includes("'wasm-unsafe-eval'"));
    assert.ok(!tokens.includes("'unsafe-eval'"), "bare 'unsafe-eval' must not appear");
  });

  test('referenced extension files exist on disk', () => {
    for (const p of [
      'background/service-worker.js',
      'offscreen/offscreen.html',
      'offscreen/offscreen.js',
      'options/options.html',
      'options/options.js',
      'options/options.css',
      'dist/content-script.js',
      'vendor/pii/index.js',
      'vendor/ort-wasm/ort.wasm.min.mjs',
      'vendor/ort-wasm/ort-wasm-simd-threaded.wasm',
    ]) {
      assert.ok(existsSync(resolve(root, p)), `missing ${p} — run npm run build`);
    }
  });

  test('content script is statically injected on exactly the three chat sites', () => {
    // Two entries: the isolated-world detector on all three chat sites, and a
    // page-world bridge that only exists for Gemini (it needs Quill's API,
    // which the isolated world cannot see). The bridge adds no permission.
    assert.equal(manifest.content_scripts.length, 2);
    const [cs] = manifest.content_scripts;
    assert.deepEqual([...cs.matches].sort(), [
      'https://chatgpt.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
    ]);
    assert.deepEqual(cs.js, ['dist/content-script.js']);
    assert.equal(cs.world, undefined, 'the detector stays in the isolated world');

    const bridge = manifest.content_scripts[1];
    assert.deepEqual(bridge.matches, ['https://gemini.google.com/*']);
    assert.deepEqual(bridge.js, ['content-script/gemini-bridge.js']);
    assert.equal(bridge.world, 'MAIN');
    assert.ok(!manifest.permissions.includes('scripting'), 'static injection needs no scripting permission');
    assert.ok(!manifest.permissions.includes('activeTab'), 'static injection needs no activeTab permission');
  });

  test('vendored pii bundle contains no CDN wasm loading or bare-specifier ort import', () => {
    const engine = readFileSync(resolve(root, 'vendor/pii/onnxruntime-SWLXAOUO.js'), 'utf8');
    assert.ok(!engine.includes('onnxruntime-web/wasm'), 'bare onnxruntime-web/wasm specifier must be rewritten');
    assert.ok(engine.includes('../ort-wasm/ort.wasm.min.mjs'), 'engine must import the local ort-wasm');
    const ortLoader = readFileSync(resolve(root, 'vendor/ort-wasm/ort.wasm.min.mjs'), 'utf8');
    assert.ok(!ortLoader.includes('jsdelivr'), 'ort loader must not reference jsdelivr');
  });
});
