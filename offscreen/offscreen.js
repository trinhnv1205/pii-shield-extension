// Offscreen document: runs the ONNX model (WASM) off the chat pages and
// answers detection requests relayed by the background service worker.
//
// Message protocol (shared with background/service-worker.js):
//   request : { to: 'offscreen', action: 'detect'|'warmup'|'ping', text?, requestId? }
//   response: { ok: boolean, requestId?, spans?, modelError?, info?, error? }
// Detection combines layer 1 (rules) and layer 2 (model) via pipeline.js.
// A model failure degrades to rules-only spans plus a `modelError` field;
// only pipeline-level failures (e.g. non-string text) return ok:false.

import { createModelDetector } from './model-runner.js';
import { detectPii } from './pipeline.js';
import { loadSettings } from './settings.js';

let detectorPromise = null;

function getDetector() {
  detectorPromise ??= createModelDetector().catch((err) => {
    detectorPromise = null; // allow a later request to retry from scratch
    throw err;
  });
  return detectorPromise;
}

async function detectWithModel(text) {
  // Fresh settings per request (cheap, small object; the options page may
  // have changed them since the last message). Load failure = defaults.
  const settings = await loadSettings().catch(() => null);
  // Detector creation lives inside the callback so a model load failure is
  // reported by the pipeline as rules+settings spans with a modelError,
  // instead of failing the whole request.
  return detectPii(text, {
    modelDetector: async (t) => (await getDetector()).detect(t),
    settings,
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.to !== 'offscreen') return false;

  if (message.action === 'ping') {
    sendResponse({ ok: true, requestId: message.requestId, pong: true });
    return false;
  }

  if (message.action === 'warmup') {
    (async () => {
      try {
        const detector = await getDetector();
        const { size, variant, engine, version, verified, files } = detector.info;
        sendResponse({
          ok: true,
          requestId: message.requestId,
          info: { size, variant, engine, version, verified, files },
        });
      } catch (err) {
        sendResponse({
          ok: false,
          requestId: message.requestId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
    return true;
  }

  if (message.action === 'detect') {
    (async () => {
      try {
        const { spans, modelError } = await detectWithModel(message.text);
        sendResponse({ ok: true, requestId: message.requestId, spans, modelError });
      } catch (err) {
        sendResponse({
          ok: false,
          requestId: message.requestId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    })();
    return true;
  }

  return false;
});
