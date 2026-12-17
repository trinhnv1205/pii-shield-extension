// Page-world bridge for Gemini's composer (manifest: "world": "MAIN").
//
// Why it exists: the isolated content-script world cannot see Quill, and a
// DOM edit alone does not reach Gemini's Angular model (the send button and
// the sent message read that model). Quill's own setText does update it: the
// send button appears/disappears with the text. So the content script asks
// this bridge to set the composer text through Quill, then reads back.
//
// Protocol (both events carry a JSON string in `detail`, so no object crosses
// the world boundary):
//   request : 'pii-shield:set-text'         {requestId, text}
//   reply   : 'pii-shield:set-text-result'  {requestId, ok, text, error}
// The reply is dispatched synchronously inside the request, so the caller
// can read it right after dispatchEvent returns.
//
// Scope: writes only into this site's Quill composer. It exposes no other
// capability and reads nothing from the page.
(() => {
  const SET = 'pii-shield:set-text';
  const RESULT = 'pii-shield:set-text-result';

  const reply = (requestId, ok, text, error) => {
    document.dispatchEvent(
      new CustomEvent(RESULT, { detail: JSON.stringify({ requestId, ok, text, error }) }),
    );
  };

  document.addEventListener(
    SET,
    (event) => {
      let payload = null;
      try {
        payload = JSON.parse(event.detail);
      } catch {
        payload = null;
      }
      const requestId = payload && typeof payload.requestId === 'string' ? payload.requestId : null;
      if (!payload || typeof payload.text !== 'string') {
        reply(requestId, false, null, 'bad payload');
        return;
      }
      const container = document.querySelector('.ql-container');
      const quill = container && container.__quill;
      if (!quill || typeof quill.setText !== 'function') {
        reply(requestId, false, null, 'composer not found');
        return;
      }
      try {
        quill.setText(payload.text, 'user');
        // Quill always keeps one trailing newline; compare without it.
        reply(requestId, true, quill.getText().replace(/\n+$/, ''), null);
      } catch (err) {
        reply(requestId, false, null, String(err));
      }
    },
    false,
  );
})();
