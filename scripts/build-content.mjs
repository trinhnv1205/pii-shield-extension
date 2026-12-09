// Bundles the ES-module content script into a single classic script
// (dist/content-script.js) for manifest `content_scripts`, which cannot
// load ES modules directly. Run via `npm run build`.

import { build } from 'esbuild';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

await build({
  entryPoints: [join(root, 'content-script', 'content-script.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome120'],
  outfile: join(root, 'dist', 'content-script.js'),
  logLevel: 'info',
});
