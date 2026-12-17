// Isolated-world client for content-script/gemini-bridge.js (the page-world
// half). It asks the bridge to set the composer text through the site's own
// editor API and returns the bridge's reply, read synchronously: the bridge
// answers inside dispatchEvent, so no await or timer is needed.
//
// Protocol and the reasoning behind it are documented in gemini-bridge.js.

export const SET_TEXT_EVENT = 'pii-shield:set-text';
export const SET_TEXT_RESULT_EVENT = 'pii-shield:set-text-result';

let requestSequence = 0;

/**
 * @param {EventTarget} doc  the page document (injected for tests)
 * @param {string} text      the text to put into the composer
 * @returns {{requestId:string, ok:boolean, text:string|null, error:string|null}|null}
 *          null when the bridge is absent or never answered.
 */
export function setTextViaPageBridge(doc, text) {
  if (!doc || typeof doc.dispatchEvent !== 'function' || typeof text !== 'string') return null;
  requestSequence += 1;
  const requestId = `pb-${requestSequence}`;
  let result = null;
  const onResult = (event) => {
    let payload = null;
    try {
      payload = JSON.parse(event.detail);
    } catch {
      payload = null;
    }
    if (payload && payload.requestId === requestId) result = payload;
  };
  doc.addEventListener(SET_TEXT_RESULT_EVENT, onResult);
  try {
    doc.dispatchEvent(new CustomEvent(SET_TEXT_EVENT, { detail: JSON.stringify({ requestId, text }) }));
  } finally {
    doc.removeEventListener(SET_TEXT_RESULT_EVENT, onResult);
  }
  return result;
}
