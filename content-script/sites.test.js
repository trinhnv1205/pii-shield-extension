import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { findEditor, findSendButton, getSiteAdapter, isInEditor } from './sites.js';

function fakeDoc(map) {
  return {
    querySelector(sel) {
      return map[sel] ?? null;
    },
  };
}

describe('getSiteAdapter', () => {
  test('matches the three chat sites (and subdomains)', () => {
    assert.equal(getSiteAdapter('chatgpt.com').id, 'chatgpt');
    assert.equal(getSiteAdapter('claude.ai').id, 'claude');
    assert.equal(getSiteAdapter('gemini.google.com').id, 'gemini');
    assert.equal(getSiteAdapter('www.claude.ai').id, 'claude');
  });

  test('rejects lookalike and unrelated hosts', () => {
    assert.equal(getSiteAdapter('evilchatgpt.com'), null);
    assert.equal(getSiteAdapter('chatgpt.com.evil.com'), null);
    assert.equal(getSiteAdapter('example.com'), null);
    assert.equal(getSiteAdapter(''), null);
    assert.equal(getSiteAdapter(undefined), null);
  });
});

describe('responseSelectors (restore filter)', () => {
  test('are assistant-only — never the generic per-turn wrappers that also match user messages', () => {
    assert.deepEqual(getSiteAdapter('chatgpt.com').responseSelectors, ['[data-message-author-role="assistant"]']);
    assert.deepEqual(getSiteAdapter('claude.ai').responseSelectors, ['.standard-markdown']);
    assert.deepEqual(getSiteAdapter('gemini.google.com').responseSelectors, ['message-content', 'model-response']);
  });
});

describe('findEditor', () => {
  test('prefers the site-specific selector over generic fallbacks', () => {
    const specific = { id: 'specific' };
    const generic = { id: 'generic' };
    const doc = fakeDoc({ '#prompt-textarea': specific, 'div[contenteditable="true"]': generic });
    assert.equal(findEditor(doc, getSiteAdapter('chatgpt.com')), specific);
  });

  test('falls back to generic contenteditable/textbox selectors', () => {
    const generic = { id: 'generic' };
    const doc = fakeDoc({ 'div[contenteditable="true"]': generic });
    assert.equal(findEditor(doc, getSiteAdapter('claude.ai')), generic);
  });

  test('returns null when nothing matches', () => {
    assert.equal(findEditor(fakeDoc({}), getSiteAdapter('gemini.google.com')), null);
  });
});

describe('findSendButton', () => {
  test('searches the editor form first, then the document', () => {
    const btn = { id: 'send' };
    const form = { querySelector: (sel) => (sel === 'button[data-testid="send-button"]' ? btn : null) };
    const editor = { closest: (sel) => (sel === 'form' ? form : null) };
    assert.equal(findSendButton(fakeDoc({}), getSiteAdapter('chatgpt.com'), editor), btn);
  });

  test('falls back to document-wide generic submit/Send matching', () => {
    const btn = { id: 'submit' };
    const doc = fakeDoc({ 'button[type="submit"]': btn });
    const editor = { closest: () => null };
    assert.equal(findSendButton(doc, getSiteAdapter('gemini.google.com'), editor), btn);
  });
});

describe('findSendButton in any interface language', () => {
  test('finds the button by attributes, not by its English label', () => {
    for (const [host, selector] of [
      ['chatgpt.com', 'button[data-testid="send-button"]'],
      ['claude.ai', 'button[data-testid="chat-input-send"]'],
      ['gemini.google.com', 'button.send-button'],
    ]) {
      const btn = { id: host };
      assert.equal(findSendButton(fakeDoc({ [selector]: btn }), getSiteAdapter(host), null), btn);
    }
  });
});

describe('isInEditor', () => {
  test('true for the editor and its descendants only', () => {
    const child = { id: 'child' };
    const editor = { id: 'editor', contains: (t) => t === child };
    assert.equal(isInEditor(editor, editor), true);
    assert.equal(isInEditor(child, editor), true);
    assert.equal(isInEditor({ id: 'other' }, editor), false);
    assert.equal(isInEditor(null, editor), false);
  });
});
