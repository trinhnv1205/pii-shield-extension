// Generates _locales/<lang>/messages.json from scripts/i18n/source.mjs.
// en and vi are hand-written; every other locale is machine translated from
// English via the public Google Translate endpoint and cached in
// scripts/i18n/cache.json so re-runs only translate what is new.
// Usage: node scripts/gen-locales.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MESSAGES } from './i18n/source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheFile = path.join(root, 'scripts', 'i18n', 'cache.json');
const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
let fallbacks0 = 0;

// Chrome locale -> Google Translate code (null = copy English).
const LOCALES = {
  af: 'af', am: 'am', ar: 'ar', as: 'as', az: 'az', be: 'be', bg: 'bg', bn: 'bn', bs: 'bs', ca: 'ca',
  cs: 'cs', da: 'da', de: 'de', el: 'el', en_GB: null, es: 'es', es_419: 'es', et: 'et', eu: 'eu',
  fa: 'fa', fi: 'fi', fil: 'tl', fr: 'fr', gl: 'gl', gu: 'gu', he: 'iw', hi: 'hi', hr: 'hr', hu: 'hu',
  id: 'id', it: 'it', ja: 'ja', kn: 'kn', ko: 'ko', lt: 'lt', lv: 'lv', ml: 'ml', mr: 'mr', ms: 'ms',
  nl: 'nl', no: 'no', pl: 'pl', pt_BR: 'pt', pt_PT: 'pt', ro: 'ro', ru: 'ru', sk: 'sk', sl: 'sl',
  sr: 'sr', sv: 'sv', sw: 'sw', ta: 'ta', te: 'te', th: 'th', tr: 'tr', uk: 'uk', ur: 'ur',
  zh_CN: 'zh-CN', zh_TW: 'zh-TW',
};
const LIMITS = { extName: 75, extDesc: 132 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One POST per locale: all messages joined by newlines (real newlines inside a
// message are protected as "¶"), so ~60 requests total instead of thousands.
async function translateBatch(texts, tl) {
  const body = new URLSearchParams({
    q: texts.map((t) => t.replace(/\$(\d)/g, '{$1}').replace(/\n/g, ' ¶ ')).join('\n'),
  });
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' + tl + '&dt=t';
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch(url, { method: 'POST', body });
      if (res.status === 429) { await sleep(5000 * (attempt + 1)); continue; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const lines = data[0].map((seg) => seg[0]).join('').split('\n');
      if (lines.length !== texts.length) return null;
      return lines.map((l) =>
        l.replace(/\{\s*(\d)\s*\}/g, '$$$1').replace(/\s*¶\s*/g, '\n').trim());
    } catch {
      await sleep(1000 * (attempt + 1));
    }
  }
  return null;
}

function valid(key, en, out) {
  if (!out || !out.trim()) return false;
  const want = (en.match(/\$\d/g) ?? []).sort().join();
  const got = (out.match(/\$\d/g) ?? []).sort().join();
  if (want !== got) return false;
  if (LIMITS[key] && out.length > LIMITS[key]) return false;
  return true;
}

function entry(key, text) {
  const e = { message: text };
  const nums = [...new Set(text.match(/\$(\d)/g) ?? [])];
  if (nums.length) {
    e.placeholders = Object.fromEntries(nums.map((n) => [`p${n[1]}`, { content: n }]));
    e.message = text.replace(/\$(\d)/g, '$$p$1$$');
  }
  return e;
}

function write(locale, texts) {
  const dir = path.join(root, '_locales', locale);
  fs.mkdirSync(dir, { recursive: true });
  const obj = {};
  for (const key of Object.keys(MESSAGES)) obj[key] = entry(key, texts[key]);
  fs.writeFileSync(path.join(dir, 'messages.json'), JSON.stringify(obj, null, 2) + '\n');
}

write('en', Object.fromEntries(Object.entries(MESSAGES).map(([k, v]) => [k, v.en])));
write('vi', Object.fromEntries(Object.entries(MESSAGES).map(([k, v]) => [k, v.vi])));

let fallbacks = 0;
const keys = Object.keys(MESSAGES);
for (const [locale, tl] of Object.entries(LOCALES)) {
  const texts = {};
  if (!tl) {
    for (const k of keys) texts[k] = MESSAGES[k].en;
  } else {
    if (!cache[tl]) {
      const out = await translateBatch(keys.map((k) => MESSAGES[k].en), tl);
      if (out) { cache[tl] = out; fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1)); }
      await sleep(1500);
    }
    keys.forEach((k, i) => {
      const out = cache[tl]?.[i];
      if (valid(k, MESSAGES[k].en, out)) texts[k] = out;
      else { texts[k] = MESSAGES[k].en; fallbacks++; }
    });
  }
  write(locale, texts);
  console.log(locale, tl && !cache[tl] ? 'FAILED (english)' : 'ok');
}
fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
console.log(`locales written: ${Object.keys(LOCALES).length + 2}, english fallbacks: ${fallbacks}`);
