import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attachRestoreObserver,
  collectTextNodes,
  findResponseContainer,
  restoreInNodes,
  restoreInText,
  restoreTextNode,
} from './restore.js';
import { createPlaceholderSession, getMapping, maskText } from './placeholders.js';

// Minimal DOM shim (same style as editor.test.js — no jsdom).
class FakeText {
  constructor(value) {
    this.nodeType = 3;
    this.nodeValue = value;
  }
}
class FakeEl {
  constructor(tagName = 'DIV', attrs = {}) {
    this.nodeType = 1;
    this.tagName = tagName;
    this.attrs = attrs;
    this.childNodes = [];
  }
  append(...kids) {
    this.childNodes.push(...kids);
    return this;
  }
  getAttribute(name) {
    return name in this.attrs ? this.attrs[name] : null;
  }
}

describe('restoreInText (pure)', () => {
  const mapping = { '[EMAIL_1]': 'a@x.com', '[PERSON_1]': 'Nguyễn Văn An' };

  test('restores mapped placeholders, leaves unmapped ones untouched', () => {
    const { text, replacements } = restoreInText('Mail [EMAIL_1], gặp [PERSON_1], còn [PHONE_9]', mapping);
    assert.equal(text, 'Mail a@x.com, gặp Nguyễn Văn An, còn [PHONE_9]');
    assert.deepEqual(replacements.map((r) => r.placeholder), ['[EMAIL_1]', '[PERSON_1]']);
  });

  test('works with a Map mapping and $-containing values stay literal', () => {
    const map = new Map([['[EMAIL_1]', 'a$&b@x.com']]);
    assert.equal(restoreInText('x [EMAIL_1] y', map).text, 'x a$&b@x.com y');
  });

  test('ignores partial/lowercase lookalikes', () => {
    const input = '[EMAIL_1 và [email_1] và [EMAIL_x]';
    const { text, replacements } = restoreInText(input, mapping);
    assert.equal(text, input);
    assert.equal(replacements.length, 0);
  });

  test('no mapping / non-string input is a no-op', () => {
    assert.equal(restoreInText('[EMAIL_1]', null).text, '[EMAIL_1]');
    assert.deepEqual(restoreInText(42, mapping), { text: 42, replacements: [] });
  });

  test('restores from the live masking session (same mapping object)', () => {
    const session = createPlaceholderSession();
    const original = 'Gửi tới a@x.com nhé';
    const start = original.indexOf('a@x.com');
    const { maskedText } = maskText(original, [{ type: 'EMAIL', start, end: start + 7 }], session);
    assert.equal(maskedText, 'Gửi tới [EMAIL_1] nhé');
    const { text } = restoreInText('Tôi đã gửi tới [EMAIL_1].', getMapping(session));
    assert.equal(text, 'Tôi đã gửi tới a@x.com.');
  });
});

describe('restoreTextNode', () => {
  test('rewrites nodeValue only when a mapped placeholder is present', () => {
    const node = new FakeText('liên hệ [EMAIL_1] giúp');
    assert.equal(restoreTextNode(node, { '[EMAIL_1]': 'a@x.com' }), true);
    assert.equal(node.nodeValue, 'liên hệ a@x.com giúp');
    assert.equal(restoreTextNode(node, { '[EMAIL_1]': 'a@x.com' }), false);
  });

  test('ignores element nodes and unknown placeholders', () => {
    assert.equal(restoreTextNode(new FakeEl('DIV'), {}), false);
    const node = new FakeText('[PHONE_3]');
    assert.equal(restoreTextNode(node, {}), false);
    assert.equal(node.nodeValue, '[PHONE_3]');
  });
});

describe('collectTextNodes / restoreInNodes', () => {
  test('collects nested text nodes, skipping script/style/contenteditable subtrees', () => {
    const a = new FakeText('A');
    const b = new FakeText('B');
    const root = new FakeEl('DIV').append(
      a,
      new FakeEl('SPAN').append(b),
      new FakeEl('SCRIPT').append(new FakeText('secret()')),
      new FakeEl('DIV', { contenteditable: '' }).append(new FakeText('[EMAIL_9] đang gõ')),
    );
    assert.deepEqual(collectTextNodes(root), [a, b]);
  });

  test('restores across subtrees and dedupes overlapping roots', () => {
    const inner = new FakeText('mail [EMAIL_1]');
    const root = new FakeEl('DIV').append(new FakeEl('P').append(inner));
    const result = restoreInNodes([root, inner], { '[EMAIL_1]': 'a@x.com' });
    assert.equal(inner.nodeValue, 'mail a@x.com');
    assert.deepEqual(result, { scanned: 1, replaced: 1 });
  });
});

describe('findResponseContainer', () => {
  test('prefers adapter response selectors, then main/body', () => {
    const adapter = { responseSelectors: ['[data-message-author-role="assistant"]'] };
    const turn = { id: 'turn' };
    const docWith = (map) => ({ querySelector: (s) => map[s] ?? null, body: { id: 'body' } });
    assert.equal(findResponseContainer(docWith({ '[data-message-author-role="assistant"]': turn }), adapter), turn);
    assert.equal(findResponseContainer(docWith({ main: { id: 'main' } }), adapter).id, 'main');
    assert.equal(findResponseContainer(docWith({}), adapter).id, 'body');
  });
});

describe('attachRestoreObserver (fake MutationObserver)', () => {
  class FakeObserver {
    constructor(cb) {
      this.cb = cb;
      FakeObserver.last = this;
    }
    observe(root, opts) {
      this.root = root;
      this.opts = opts;
    }
    disconnect() {
      this.disconnected = true;
    }
  }

  test('observes subtree and restores on childList + characterData records', () => {
    let mapping = { '[EMAIL_1]': 'a@x.com' };
    const root = new FakeEl('MAIN');
    const observer = attachRestoreObserver(root, {
      getMapping: () => mapping,
      MutationObserver: FakeObserver,
    });
    assert.ok(observer);
    assert.equal(FakeObserver.last.root, root);
    assert.equal(FakeObserver.last.opts.subtree, true);
    assert.equal(FakeObserver.last.opts.characterData, true);

    const added = new FakeText('mail [EMAIL_1]');
    FakeObserver.last.cb([{ type: 'childList', addedNodes: [added] }]);
    assert.equal(added.nodeValue, 'mail a@x.com');

    mapping = { '[PHONE_1]': '0912345678' };
    const streamed = new FakeText('SĐT [PHONE_1]');
    FakeObserver.last.cb([{ type: 'characterData', target: streamed }]);
    assert.equal(streamed.nodeValue, 'SĐT 0912345678');
  });

  test('returns null without a root, provider, or observer constructor', () => {
    assert.equal(attachRestoreObserver(null, { getMapping: () => ({}) }), null);
    assert.equal(attachRestoreObserver(new FakeEl(), { MutationObserver: FakeObserver }), null);
  });
});
