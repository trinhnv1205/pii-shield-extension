// Build step (`npm run build`): vendor the JS/WASM the extension needs at
// runtime from node_modules into vendor/, so the unpacked extension never
// loads code or WASM from a CDN.
//
//   vendor/pii/        <- node_modules/@newmean-ai/pii/dist/*.js
//                         (the one bare `onnxruntime-web/wasm` import in the
//                          onnxruntime engine chunk is rewritten to the
//                          relative ../ort-wasm/ort.wasm.min.mjs)
//   vendor/ort-wasm/   <- node_modules/onnxruntime-web/dist/
//                         ort.wasm.min.mjs + ort-wasm-simd-threaded.{mjs,wasm}
//                         (the only backend files the wasm loader uses with
//                          the "wasm" execution provider; the ~15 MB
//                          threaded.wasm is the big one)
//
// Output directories are recreated from scratch, so the build is idempotent.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const piiDist = join(root, 'node_modules', '@newmean-ai', 'pii', 'dist');
const piiPkg = join(root, 'node_modules', '@newmean-ai', 'pii');
const ortDist = join(root, 'node_modules', 'onnxruntime-web', 'dist');
const ortPkg = join(root, 'node_modules', 'onnxruntime-web');
const vendorPii = join(root, 'vendor', 'pii');
const vendorOrt = join(root, 'vendor', 'ort-wasm');

const ORT_ENTRY_REWRITE = '../ort-wasm/ort.wasm.min.mjs';
const ORT_FILES = ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];

function fail(message) {
  console.error(`copy-wasm: ${message}`);
  process.exit(1);
}

function copyInto(src, destDir, suffix) {
  const dest = join(destDir, suffix);
  copyFileSync(src, dest);
  const { size } = statSync(dest);
  console.log(`  ${suffix} (${size.toLocaleString()} bytes)`);
  return size;
}

if (!existsSync(piiDist) || !existsSync(ortDist)) {
  fail('node_modules/@newmean-ai/pii or node_modules/onnxruntime-web not found — run `npm install` first.');
}

for (const dir of [vendorPii, vendorOrt]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

console.log('vendor/pii/ <- @newmean-ai/pii/dist');
let piiBytes = 0;
let rewrites = 0;
for (const file of readdirSync(piiDist).filter((f) => f.endsWith('.js')).sort()) {
  let content = readFileSync(join(piiDist, file), 'utf8');
  const before = content;
  content = content
    .replaceAll('"onnxruntime-web/wasm"', `"${ORT_ENTRY_REWRITE}"`)
    .replaceAll("'onnxruntime-web/wasm'", `'${ORT_ENTRY_REWRITE}'`)
    .replaceAll('"onnxruntime-web"', `"${ORT_ENTRY_REWRITE}"`)
    .replaceAll("'onnxruntime-web'", `'${ORT_ENTRY_REWRITE}'`);
  const count = (before.match(/onnxruntime-web(?:\/wasm)?/g) || []).length;
  rewrites += count;
  const dest = join(vendorPii, file);
  writeFileSync(dest, content);
  piiBytes += statSync(dest).size;
  console.log(`  ${file}${count ? ` (${count} import rewrite${count > 1 ? 's' : ''})` : ''}`);
}
if (rewrites === 0) {
  fail('no `onnxruntime-web` import found in the vendored @newmean-ai/pii bundle — its API may have changed; update this script and offscreen/model-runner.js together.');
}
for (const licenseFile of ['LICENSE', 'NOTICE']) {
  const src = join(piiPkg, licenseFile);
  if (existsSync(src)) copyInto(src, vendorPii, licenseFile);
}

console.log('vendor/ort-wasm/ <- onnxruntime-web/dist');
let ortBytes = 0;
for (const file of ORT_FILES) {
  const src = join(ortDist, file);
  if (!existsSync(src)) fail(`missing expected file ${src}`);
  ortBytes += copyInto(src, vendorOrt, file);
}
const ortLicense = join(ortPkg, 'LICENSE');
if (existsSync(ortLicense)) copyInto(ortLicense, vendorOrt, 'LICENSE');

console.log(
  `copy-wasm: done — vendor/pii ${piiBytes.toLocaleString()} bytes (${rewrites} rewrite), ` +
    `vendor/ort-wasm ${ortBytes.toLocaleString()} bytes.`,
);
