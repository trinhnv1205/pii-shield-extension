// Merge detector spans that overlap each other.
// Rule: when two spans overlap, the LONGER span wins. Ties are broken by
// type priority below, then by earlier start. Non-overlapping spans are
// all kept. The result is sorted by start offset and contains no overlaps.

const TYPE_PRIORITY = {
  API_KEY: 0,
  EMAIL: 1,
  CARD: 2,
  IBAN: 3,
  CCCD: 4,
  CMND: 5,
  PHONE: 6,
  // Model-layer labels (step 2). Lower wins an equal-length tie.
  SECRET: 7,
  FINANCIAL: 8,
  ID_NUMBER: 9,
  PERSON: 10,
  ADDRESS: 11,
  DATE_OF_BIRTH: 12,
  USERNAME: 13,
  URL: 14,
  ORG: 15,
};

function priority(type) {
  return TYPE_PRIORITY[type] ?? 99;
}

function isUsableSpan(span) {
  return (
    span !== null &&
    typeof span === 'object' &&
    typeof span.type === 'string' &&
    Number.isFinite(span.start) &&
    Number.isFinite(span.end) &&
    span.start >= 0 &&
    span.end > span.start
  );
}

const length = (span) => span.end - span.start;
const overlaps = (a, b) => a.start < b.end && b.start < a.end;

/**
 * @param {Array<{type:string, text:string, start:number, end:number}>} spans
 * @returns a new array of non-overlapping spans sorted by start.
 *   The input array and its spans are not mutated. Invalid entries
 *   (non-objects, end <= start, negative/non-finite offsets) are dropped.
 */
export function mergeOverlappingSpans(spans) {
  if (!Array.isArray(spans)) {
    throw new TypeError(`Expected an array of spans, got ${spans === null ? 'null' : typeof spans}`);
  }

  // Earliest start first; for the same start, longest first so it wins.
  const sorted = spans.filter(isUsableSpan).sort((a, b) =>
    a.start - b.start ||
    length(b) - length(a) ||
    priority(a.type) - priority(b.type),
  );

  const result = [];
  for (const span of sorted) {
    const kept = result[result.length - 1];
    if (!kept || !overlaps(kept, span)) {
      result.push(span);
      continue;
    }
    // Overlap with the last kept span: keep the longer one. On equal
    // length prefer the higher-priority type, otherwise the earlier span.
    const spanWins =
      length(span) > length(kept) ||
      (length(span) === length(kept) && priority(span.type) < priority(kept.type));
    if (spanWins) result[result.length - 1] = span;
  }
  return result;
}

export const mergeSpans = mergeOverlappingSpans;
