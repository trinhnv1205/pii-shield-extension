// Reports the size of the extension's loadable files: manifest.json plus
// every directory Chrome actually loads (dist/, vendor/, rules/, offscreen/,
// content-script/, options/, background/). Excludes node_modules/, test
// files (*.test.js), scripts/, README/SPEC — none of those are loaded by
// Chrome. Run `npm run build` first so dist/ and vendor/ are fresh.

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENTRIES = ['manifest.json', 'dist', 'vendor', 'rules', 'offscreen', 'content-script', 'options', 'background'];

function sizeOf(relPath) {
  const abs = join(root, relPath);
  if (!existsSync(abs)) return { bytes: 0, files: 0, missing: true };
  const st = statSync(abs);
  if (st.isFile()) return { bytes: st.size, files: 1, missing: false };
  let bytes = 0;
  let files = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile() && !entry.name.endsWith('.test.js')) {
        bytes += statSync(p).size;
        files++;
      }
    }
  };
  walk(abs);
  return { bytes, files, missing: false };
}

console.log('=== Extension loadable size ===');
let totalBytes = 0;
let totalFiles = 0;
for (const entry of ENTRIES) {
  const { bytes, files, missing } = sizeOf(entry);
  totalBytes += bytes;
  totalFiles += files;
  console.log(
    `${entry.padEnd(18)} ${(bytes / 1048576).toFixed(2).padStart(8)} MB  (${bytes.toLocaleString()} bytes, ${files} files${missing ? ' — MISSING, run npm run build' : ''})`,
  );
}
console.log(`${'TOTAL'.padEnd(18)} ${(totalBytes / 1048576).toFixed(2).padStart(8)} MB  (${totalBytes.toLocaleString()} bytes, ${totalFiles} files)`);
