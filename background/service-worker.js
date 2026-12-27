// Background service worker: owns the offscreen document lifecycle and
// relays messages between content scripts and the offscreen document.
//
// Message protocol:
//   content script -> here : { to: 'background', action, text?, requestId? }
//   here -> offscreen      : { to: 'offscreen',  action, text?, requestId }
//   reply goes back on the original sendResponse channel.
// The offscreen document is created lazily on the first forwarded request
// (and reused afterwards); creating concurrent documents is serialized
// through a single in-flight promise.

const OFFSCREEN_DOCUMENT_URL = 'offscreen/offscreen.html';
const FORWARDED_ACTIONS = new Set(['detect', 'warmup', 'ping']);

let creatingOffscreen = null;
let requestSequence = 0;

async function ensureOffscreenDocument() {
  if (await chrome.offscreen.hasDocument()) return;
  creatingOffscreen ??= (async () => {
    try {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_DOCUMENT_URL,
        reasons: ['WORKERS'],
        justification:
          'Run the local ONNX PII-detection model in a WebAssembly offscreen document so detection never blocks the chat pages.',
      });
    } catch (err) {
      // Another context may have created it between the check and the call.
      if (!(await chrome.offscreen.hasDocument())) throw err;
    } finally {
      creatingOffscreen = null;
    }
  })();
  await creatingOffscreen;
}

async function forwardToOffscreen(message, requestId) {
  await ensureOffscreenDocument();
  const result = await chrome.runtime.sendMessage({ ...message, to: 'offscreen', requestId });
  if (result === undefined) {
    throw new Error('Offscreen document did not respond');
  }
  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.to !== 'background') return false;
  if (!FORWARDED_ACTIONS.has(message.action)) return false;

  const requestId = message.requestId ?? `req-${++requestSequence}`;
  (async () => {
    try {
      sendResponse(await forwardToOffscreen(message, requestId));
    } catch (err) {
      sendResponse({
        ok: false,
        requestId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();
  return true; // keep the channel open for the async reply
});

// First-run guide: open the onboarding page once, right after installation.
// Only the "install" reason, never on update or browser restart.
const ONBOARDING_URL = 'onboarding/onboarding.html';

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason !== 'install') return;
  chrome.tabs.create({ url: chrome.runtime.getURL(ONBOARDING_URL) });
  // Fetch the model now, while the guide is open, so the first message does not wait for it.
  // If this fails, the first message fetches it as before.
  forwardToOffscreen({ action: 'warmup' }, 'warmup-install').catch(() => {});
});

// The toolbar icon has no popup, so a click opens the guide.
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL(ONBOARDING_URL) });
});
