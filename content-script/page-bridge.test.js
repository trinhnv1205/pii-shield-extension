import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { setTextViaPageBridge } from './page-bridge.js';

// Fake page: an EventTarget that also answers the one query the bridge makes.
let quillText = '0332377516\n';
let quillMissing = false;
const fakeQuill = {
  setText(text) {
    quillText = `${text}\n`;
  },
  getText() {
    return quillText;
  },
};
const page = new EventTarget();
page.querySelector = (selector) => (selector === '.ql-container' && !quillMissing ? { __quill: fakeQuill } : null);

// Install the page-world bridge on the fake document (it runs as an IIFE).
globalThis.document = page;
await import('./gemini-bridge.js');

describe('setTextViaPageBridge + gemini-bridge (protocol)', () => {
  test('sets the composer text through Quill and reads it back synchronously', () => {
    const reply = setTextViaPageBridge(page, '[PHONE_1]');
    assert.equal(reply.ok, true);
    assert.equal(reply.text, '[PHONE_1]');
    assert.equal(quillText, '[PHONE_1]\n');
  });

  test('reports a missing composer instead of pretending the text was set', () => {
    quillMissing = true;
    try {
      const reply = setTextViaPageBridge(page, 'X');
      assert.equal(reply.ok, false);
      assert.equal(reply.error, 'composer not found');
    } finally {
      quillMissing = false;
    }
  });

  test('returns null when no bridge answers (e.g. not on Gemini)', () => {
    const bare = new EventTarget();
    assert.equal(setTextViaPageBridge(bare, 'X'), null);
  });

  test('rejects a non-string text without touching the composer', () => {
    const before = quillText;
    assert.equal(setTextViaPageBridge(page, 42), null);
    assert.equal(quillText, before);
  });

  test('bad document argument returns null', () => {
    assert.equal(setTextViaPageBridge(null, 'X'), null);
  });
});
