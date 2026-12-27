// Stage a store-ready copy of the extension into dist-store/ (manifest at
// the root, runtime files only — no tests, dev harnesses, node_modules or
// build scripts). store-publisher zips this folder for the Chrome Web
// Store (zipFrom: "dist-store"). After staging, every relative import in
// staged JS, every src/href in staged HTML and every file referenced by
// manifest.json is verified to exist, so a missing runtime file fails the
// package step here instead of in the store.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const staging = path.join(root, 'dist-store');

const INCLUDE_DIRS = ['promo', 'background', 'content-script', 'offscreen', 'options', 'onboarding', 'rules', 'icons', 'vendor', 'shared', '_locales'];
const INCLUDE_FILES = ['manifest.json', path.join('dist', 'content-script.js')];

function isTestFile(name) {
  return name.endsWith('.test.js');
}

function copyTree(relDir) {
  const srcDir = path.join(root, relDir);
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const ent of entries) {
    const rel = path.join(relDir, ent.name);
    if (ent.isDirectory()) {
      copyTree(rel);
    } else if (ent.isFile() && !isTestFile(ent.name)) {
      const dest = path.join(staging, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(root, rel), dest);
    }
  }
}

fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });

for (const rel of INCLUDE_FILES) {
  const dest = path.join(staging, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, rel), dest);
}
for (const dir of INCLUDE_DIRS) copyTree(dir);

// ---- verification -----------------------------------------------------------
const missing = [];
const exists = (rel) => fs.existsSync(path.join(staging, rel));

function checkManifestRefs(manifest) {
  const refs = [];
  if (manifest.background?.service_worker) refs.push(manifest.background.service_worker);
  if (manifest.options_page) refs.push(manifest.options_page);
  for (const cs of manifest.content_scripts ?? []) refs.push(...(cs.js ?? []), ...(cs.css ?? []));
  for (const iconPath of Object.values(manifest.icons ?? {})) refs.push(iconPath);
  for (const iconPath of Object.values(manifest.action?.default_icon ?? {})) refs.push(iconPath);
  if (manifest.action?.default_popup) refs.push(manifest.action.default_popup);
  return refs;
}

function stagedFiles(dir = staging, prefix = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...stagedFiles(path.join(dir, ent.name), rel));
    else out.push(rel);
  }
  return out;
}

const files = stagedFiles();
const fileSet = new Set(files.map((f) => f.replaceAll('\\', '/')));

for (const ref of checkManifestRefs(JSON.parse(fs.readFileSync(path.join(staging, 'manifest.json'), 'utf8')))) {
  if (!fileSet.has(ref)) missing.push(`manifest.json -> ${ref}`);
}

for (const rel of files) {
  const abs = path.join(staging, rel);
  if (rel.endsWith('.js')) {
    const src = fs.readFileSync(abs, 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
      if (!fileSet.has(target)) missing.push(`${rel} -> ${m[1]}`);
    }
  } else if (rel.endsWith('.html')) {
    const src = fs.readFileSync(abs, 'utf8');
    for (const m of src.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|data:|chrome-extension:|#)/.test(ref)) continue;
      const clean = ref.split(/[?#]/)[0];
      if (!clean) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(rel), clean));
      if (!fileSet.has(target)) missing.push(`${rel} -> ${ref}`);
    }
  }
}

if (missing.length) {
  console.error(`package-store: ${missing.length} missing reference(s):`);
  for (const m of missing) console.error(`  ${m}`);
  process.exit(1);
}

const totalBytes = files.reduce((sum, rel) => sum + fs.statSync(path.join(staging, rel)).size, 0);
console.log(`package-store: staged ${files.length} files (${(totalBytes / 1024 / 1024).toFixed(2)} MB) -> dist-store/ (all references verified)`);
