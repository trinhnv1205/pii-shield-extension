// Placeholder assignment + masked-text layout. Pure logic, no DOM, no
// chrome.* APIs — unit-tested directly.
//
// A "session" is created once per tab by the content script and kept in a
// plain module-scope variable there (never in chrome.storage: the mapping
// holds original PII values and must die with the tab). Within a session,
// the same (type, value) always reuses the same placeholder, e.g. the
// second occurrence of an email still maps to [EMAIL_1], and counters keep
// increasing across messages sent from the same tab.

function sanitizeType(type) {
  return String(type).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
}

export function createPlaceholderSession() {
  return {
    byKey: new Map(), // `${TYPE}\0${value}` -> placeholder
    byPlaceholder: new Map(), // placeholder -> original value
    counters: new Map(), // TYPE -> last used counter
  };
}

export function placeholderFor(session, type, value) {
  const cleanType = sanitizeType(type);
  const key = `${cleanType}\u0000${value}`;
  const existing = session.byKey.get(key);
  if (existing) return existing;
  const next = (session.counters.get(cleanType) ?? 0) + 1;
  session.counters.set(cleanType, next);
  const placeholder = `[${cleanType}_${next}]`;
  session.byKey.set(key, placeholder);
  session.byPlaceholder.set(placeholder, value);
  return placeholder;
}

/** Plain-object copy of placeholder -> original value for this session. */
export function getMapping(session) {
  return Object.fromEntries(session.byPlaceholder);
}

function usableSpans(text, spans) {
  if (!Array.isArray(spans)) return [];
  const valid = spans.filter(
    (s) =>
      s &&
      typeof s.type === 'string' &&
      s.type.length > 0 &&
      Number.isFinite(s.start) &&
      Number.isFinite(s.end) &&
      s.start >= 0 &&
      s.end > s.start &&
      s.end <= text.length,
  );
  // Earliest first; longest wins a same-start tie.
  valid.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  let cursor = -1;
  for (const span of valid) {
    if (span.start < cursor) continue; // overlaps an already-kept span
    kept.push(span);
    cursor = span.end;
  }
  return kept;
}

/**
 * Replace every detected span in `text` with its session placeholder.
 *
 * @returns {{ maskedText: string,
 *             entries: Array<{placeholder,type,value,start,end}>,
 *             segments: Array<{kind:'text',text}|{kind:'placeholder',text,type,value}> }}
 * `segments` tiles the masked text left-to-right (plain runs + highlighted
 * placeholders) for the preview modal; concatenating segment.text values
 * reproduces maskedText exactly.
 */
export function maskText(text, spans, session = createPlaceholderSession()) {
  if (typeof text !== 'string') {
    throw new TypeError(`Expected a string, got ${text === null ? 'null' : typeof text}`);
  }
  const kept = usableSpans(text, spans);
  const entries = [];
  const segments = [];
  let maskedText = '';
  let cursor = 0;

  const pushText = (chunk) => {
    if (!chunk) return;
    maskedText += chunk;
    segments.push({ kind: 'text', text: chunk });
  };

  for (const span of kept) {
    pushText(text.slice(cursor, span.start));
    const value = text.slice(span.start, span.end);
    const type = sanitizeType(span.type);
    const placeholder = placeholderFor(session, type, value);
    entries.push({ placeholder, type, value, start: span.start, end: span.end });
    maskedText += placeholder;
    segments.push({ kind: 'placeholder', text: placeholder, type, value });
    cursor = span.end;
  }
  pushText(text.slice(cursor));

  return { maskedText, entries, segments };
}
