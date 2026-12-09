// Reading and replacing text in the sites' input boxes.
//
// ChatGPT (ProseMirror), Claude (ProseMirror) and Gemini (Quill) editors are
// contenteditable elements: assigning .textContent/.value does not update
// the editor's internal state, and their Send buttons stay disabled. The
// reliable cross-editor path is a real editing command — select all, then
// document.execCommand('insertText', ...) — with a beforeinput/input event
// fallback for editors that handle those events themselves. Each attempt is
// verified by reading the text back; a direct DOM text replacement is only
// the last resort (still better than sending the original PII), followed by
// an `input` event so frameworks notice the change.
//
// All DOM access goes through the element/document passed in (defaulting to
// the globals), which keeps these helpers testable with a minimal DOM shim.

function docOf(el, doc) {
  return doc ?? el?.ownerDocument ?? globalThis.document;
}

function viewOf(doc) {
  return doc?.defaultView ?? globalThis;
}

export function isFormField(el) {
  return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT');
}

export function getInputText(el) {
  if (!el) return '';
  if (typeof el.value === 'string') return el.value;
  return el.innerText ?? el.textContent ?? '';
}

export function normalizeComparable(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\n+$/, '');
}

function textsMatch(a, b) {
  return normalizeComparable(a) === normalizeComparable(b);
}

function dispatchInputEvent(el, type, init, doc) {
  const view = viewOf(doc);
  const Ctor = view?.InputEvent;
  try {
    if (Ctor) {
      return el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, ...init }));
    }
  } catch {
    // fall through to the legacy path
  }
  const ev = doc.createEvent('Event');
  ev.initEvent(type, true, true);
  Object.assign(ev, init);
  return el.dispatchEvent(ev);
}

function selectAllIn(el, doc) {
  try {
    const selection = viewOf(doc)?.getSelection?.();
    if (selection?.selectAllChildren) {
      selection.selectAllChildren(el);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    return !!doc.execCommand?.('selectAll', false, null);
  } catch {
    return false;
  }
}

/**
 * Replace the editor's whole content with `text` using synthetic input.
 * @returns {boolean} whether the editor now reads back as `text`.
 */
export function setInputText(el, text, { doc } = {}) {
  if (!el) return false;
  const d = docOf(el, doc);
  try {
    el.focus?.();
  } catch {
    // a detached/fake element may not focus; editing can still proceed
  }

  if (isFormField(el)) {
    try {
      el.value = text;
    } catch {
      return false;
    }
    dispatchInputEvent(el, 'input', { inputType: 'insertText', data: text }, d);
    return textsMatch(getInputText(el), text);
  }

  const execInsert = () => {
    if (typeof d.execCommand !== 'function') return false;
    selectAllIn(el, d);
    try {
      return !!d.execCommand('insertText', false, text);
    } catch {
      return false;
    }
  };

  // 1) execCommand('insertText') over a select-all — the native editing path
  //    ProseMirror/Quill observe and turn into real editor transactions.
  if (execInsert() && textsMatch(getInputText(el), text)) return true;

  // 2) beforeinput fallback: some editors apply insertText from the event.
  selectAllIn(el, d);
  dispatchInputEvent(el, 'beforeinput', { inputType: 'insertText', data: text }, d);
  if (textsMatch(getInputText(el), text)) {
    dispatchInputEvent(el, 'input', { inputType: 'insertText', data: text }, d);
    return true;
  }

  // 3) Retry the editing command (selection may have been reset by step 2).
  if (execInsert() && textsMatch(getInputText(el), text)) return true;

  // 4) Last resort: replace the DOM text and notify. Frameworks sync from
  //    DOM mutations (ProseMirror) or the input event (Quill).
  try {
    el.textContent = text;
    dispatchInputEvent(el, 'input', { inputType: 'insertText', data: text }, d);
    return textsMatch(getInputText(el), text);
  } catch {
    return false;
  }
}

/** Dispatch a synthetic Enter keydown (fallback send trigger). */
export function triggerEnterKey(el, { doc } = {}) {
  if (!el) return false;
  const d = docOf(el, doc);
  const Ctor = viewOf(d)?.KeyboardEvent;
  let ev;
  try {
    if (!Ctor) throw new Error('no KeyboardEvent constructor');
    ev = new Ctor('keydown', {
      key: 'Enter',
      code: 'Enter',
      bubbles: true,
      cancelable: true,
    });
    // keyCode/which are read-only legacy props some editors still check;
    // define them explicitly when the constructor left them at 0.
    if (ev.keyCode !== 13) {
      Object.defineProperty(ev, 'keyCode', { value: 13 });
      Object.defineProperty(ev, 'which', { value: 13 });
    }
  } catch {
    ev = d.createEvent('Event');
    ev.initEvent('keydown', true, true);
    Object.assign(ev, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 });
  }
  return el.dispatchEvent(ev);
}

export function clickElement(el, { doc } = {}) {
  if (!el) return false;
  if (typeof el.click === 'function') {
    el.click();
    return true;
  }
  const d = docOf(el, doc);
  const Ctor = viewOf(d)?.MouseEvent;
  try {
    if (!Ctor) throw new Error('no MouseEvent constructor');
    return el.dispatchEvent(new Ctor('click', { bubbles: true, cancelable: true, view: viewOf(d) }));
  } catch {
    const ev = d.createEvent('Event');
    ev.initEvent('click', true, true);
    return el.dispatchEvent(ev);
  }
}
