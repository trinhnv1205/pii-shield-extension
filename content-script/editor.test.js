import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { clickElement, getInputText, setInputText, triggerEnterKey } from './editor.js';

// Minimal DOM shim: just enough surface for editor.js (no jsdom needed).
class FakeInputEvent {
  constructor(type, init = {}) {
    this.type = type;
    Object.assign(this, init);
  }
}
class FakeKeyboardEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.keyCode = 0;
    Object.assign(this, init);
  }
}

class FakeElement {
  constructor(text = '', tagName = 'DIV') {
    this._text = text;
    this.tagName = tagName;
    this.focused = false;
    this.events = [];
    this.listeners = {};
    this.clicks = 0;
  }
  get innerText() {
    return this._text;
  }
  set innerText(v) {
    this._text = v;
  }
  get textContent() {
    return this._text;
  }
  set textContent(v) {
    this._text = v;
  }
  focus() {
    this.focused = true;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }
  dispatchEvent(ev) {
    this.events.push(ev);
    for (const fn of this.listeners[ev.type] ?? []) fn(ev);
    return true;
  }
  click() {
    this.clicks++;
  }
}

function fakeDoc(execCommandImpl) {
  return {
    defaultView: { InputEvent: FakeInputEvent, KeyboardEvent: FakeKeyboardEvent },
    execCommand: execCommandImpl,
  };
}

describe('getInputText', () => {
  test('reads textarea value, contenteditable innerText, and null safely', () => {
    assert.equal(getInputText({ tagName: 'TEXTAREA', value: 'hello' }), 'hello');
    assert.equal(getInputText(new FakeElement('nội dung')), 'nội dung');
    assert.equal(getInputText({ textContent: 'fallback' }), 'fallback');
    assert.equal(getInputText(null), '');
  });
});

describe('setInputText', () => {
  test('textarea: sets value and fires an input event', () => {
    const el = new FakeElement('', 'TEXTAREA');
    el.value = '';
    const doc = fakeDoc(() => false);
    assert.equal(setInputText(el, 'abc', { doc }), true);
    assert.equal(el.value, 'abc');
    assert.ok(el.events.some((e) => e.type === 'input' && e.inputType === 'insertText'));
  });

  test('contenteditable: execCommand insertText replaces the selection', () => {
    const el = new FakeElement('gốc');
    const doc = fakeDoc((cmd, _ui, value) => {
      if (cmd === 'insertText') {
        el.innerText = value;
        return true;
      }
      return cmd === 'selectAll';
    });
    assert.equal(setInputText(el, '[EMAIL_1] đã che', { doc }), true);
    assert.equal(getInputText(el), '[EMAIL_1] đã che');
    assert.equal(el.focused, true);
  });

  test('contenteditable: beforeinput fallback when execCommand refuses', () => {
    const el = new FakeElement('gốc');
    el.addEventListener('beforeinput', (ev) => {
      el.innerText = ev.data; // simulates an editor applying the event itself
    });
    const doc = fakeDoc(() => false);
    assert.equal(setInputText(el, 'thay bằng beforeinput', { doc }), true);
    assert.equal(getInputText(el), 'thay bằng beforeinput');
    assert.deepEqual(
      el.events.map((e) => e.type),
      ['beforeinput', 'input'],
    );
  });

  test('last resort: direct DOM text replacement still notifies via input', () => {
    const el = new FakeElement('gốc');
    const doc = fakeDoc(() => false);
    assert.equal(setInputText(el, 'dự phòng', { doc }), true);
    assert.equal(getInputText(el), 'dự phòng');
    assert.ok(el.events.some((e) => e.type === 'input'));
  });
});

describe('triggerEnterKey / clickElement', () => {
  test('dispatches Enter keydown with legacy keyCode populated', () => {
    const el = new FakeElement('x');
    const doc = fakeDoc(() => false);
    triggerEnterKey(el, { doc });
    const ev = el.events.at(-1);
    assert.equal(ev.type, 'keydown');
    assert.equal(ev.key, 'Enter');
    assert.equal(ev.keyCode, 13);
    assert.equal(ev.bubbles, true);
  });

  test('clicks buttons via .click() when available', () => {
    const el = new FakeElement('');
    assert.equal(clickElement(el, { doc: fakeDoc(() => false) }), true);
    assert.equal(el.clicks, 1);
    assert.equal(clickElement(null), false);
  });
});
