// Tiny i18n helpers shared by options, onboarding, modal and content script.
// Chrome resolves the message from _locales/<browser-language>/messages.json;
// when chrome.i18n is unavailable (Node tests, dev harness pages) the fallback
// passed by the caller is used, so the UI never shows a raw key.
// Positional substitutions are written as $1, $2 in both places.

export function t(key, fallback = '', subs = []) {
  const list = Array.isArray(subs) ? subs.map(String) : [String(subs)];
  try {
    const value = globalThis.chrome?.i18n?.getMessage?.(key, list);
    if (typeof value === 'string' && value) return value;
  } catch {
    // chrome.i18n unavailable (test / non-extension page)
  }
  return list.reduce((text, sub, idx) => text.split('$' + (idx + 1)).join(sub), fallback);
}

/** Replace text/placeholder/title of static HTML nodes marked with data-i18n*. */
export function applyI18n(root = globalThis.document, titleKey) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  if (titleKey && root.title !== undefined) root.title = t(titleKey, root.title);
  const lang = globalThis.chrome?.i18n?.getUILanguage?.();
  if (lang && root.documentElement) root.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n, el.textContent);
  }
  for (const el of root.querySelectorAll('[data-i18n-placeholder]')) {
    el.setAttribute(
      'placeholder',
      t(el.dataset.i18nPlaceholder, el.getAttribute('placeholder') ?? ''),
    );
  }
  for (const el of root.querySelectorAll('[data-i18n-title]')) {
    el.setAttribute('title', t(el.dataset.i18nTitle, el.getAttribute('title') ?? ''));
  }
}
