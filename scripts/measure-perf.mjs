// Latency + memory measurement for a ~2000-character text, in Node.js.
// Prints a report only (not part of `npm test`, no timing assertions that
// could flake in CI — the 1000 ms budget is reported, not enforced).
//
// IMPORTANT: these are Node-environment PROXY measurements (builtin engine,
// desktop CPU, no browser overhead). They are NOT real Chrome measurements:
// in Chrome the model runs via onnxruntime-web WASM in an offscreen
// document, with different JIT/threading characteristics. Treat the numbers
// as an order-of-magnitude sanity check only.

import { detectAll } from '../rules/index.js';
import { detectPii } from '../offscreen/pipeline.js';

const PII_SNIPPETS = [
  'Nguyễn Văn An gửi email an.nguyen@example.com, ',
  'số điện thoại 0912345678, ',
  'CCCD 079123456789, ',
  'địa chỉ 123 Lê Lợi, Hoàn Kiếm, Hà Nội, ',
  'Trần Thị Bích Ngọc thanh toán bằng thẻ 4111 1111 1111 1111. ',
];
const PLAIN =
  'Đây là đoạn văn bản mẫu không chứa thông tin nhạy cảm, chỉ gồm các câu chữ bình thường để mô phỏng độ dài đầu vào thực tế khi người dùng soạn tin nhắn dài gửi cho chatbot AI. ';

function buildSampleText(targetLength = 2000) {
  let text = '';
  let i = 0;
  while (text.length < targetLength) {
    text += PLAIN + PII_SNIPPETS[i % PII_SNIPPETS.length];
    i++;
  }
  return text.slice(0, targetLength);
}

async function timeRuns(label, runs, fn) {
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    await fn();
    times.push(performance.now() - t0);
  }
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(
    `${label}: avg ${avg.toFixed(1)} ms | min ${Math.min(...times).toFixed(1)} ms | max ${Math.max(...times).toFixed(1)} ms (${runs} runs)`,
  );
  return avg;
}

const text = buildSampleText();
console.log('=== Latency / memory measurement (Node.js proxy — NOT Chrome) ===');
console.log(`Sample text length: ${text.length} chars (target ~2000)`);

const rulesAvg = await timeRuns('Rules only (detectAll)     ', 10, () => detectAll(text));
console.log(`  -> under 1000 ms budget: ${rulesAvg < 1000 ? 'YES' : 'NO'}`);

const rssBefore = process.memoryUsage().rss;
let modelError = null;
let redactor = null;
try {
  const { createModelLoader, createModelServingFetch } = await import('../offscreen/model-loader.js');
  const { createRedactor } = await import('@newmean-ai/pii');
  const modelBytes = await createModelLoader().loadModelBytes();
  redactor = await createRedactor({
    engine: 'builtin',
    size: 'small',
    variant: 'q4',
    fetch: createModelServingFetch(modelBytes),
    cache: false,
    verify: true,
  });
  // Warm-up (excluded from timing): first detect pays JIT/session warm costs.
  await detectPii(text, { modelDetector: (t) => redactor.detect(t) });
} catch (err) {
  modelError = err instanceof Error ? err.message : String(err);
}

const rssAfter = process.memoryUsage().rss;
const deltaMb = (rssAfter - rssBefore) / 1048576;
console.log(`RSS before model load: ${(rssBefore / 1048576).toFixed(1)} MB`);
console.log(`RSS after model load + warmup detect: ${(rssAfter / 1048576).toFixed(1)} MB`);
console.log(`RSS delta (model load proxy): ${deltaMb >= 0 ? '+' : ''}${deltaMb.toFixed(1)} MB`);

if (redactor) {
  const fullAvg = await timeRuns('Full pipeline (rules+model)', 5, () =>
    detectPii(text, { modelDetector: (t) => redactor.detect(t) }),
  );
  console.log(`  -> under 1000 ms budget: ${fullAvg < 1000 ? 'YES' : 'NO'}`);
  await redactor.dispose();
} else {
  console.log(`Full pipeline: UNAVAILABLE in this environment (${modelError})`);
}
console.log('Reminder: Node proxy numbers only — real Chrome/offscreen numbers will differ.');
