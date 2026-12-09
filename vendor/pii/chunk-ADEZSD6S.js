// src/models.ts
var MODEL_VERSION = "1.1.0";
var MODEL_FILES = {
  "large": {
    "q4": {
      "bytes": 20693010,
      "sha256": "1f5b371014423eb0c347d1eea68b5112483784b59f65ad91a9951648266e9ea1"
    },
    "q4e": {
      "bytes": 15492704,
      "sha256": "576a030d803517d21423a2dc97d7a83fcb68563eec768ee7fbb0d95da91def40"
    },
    "tokenizer": {
      "bytes": 810589,
      "sha256": "11838f41d00124e43170c8f4e6d025ac5ea301ffee40bc0508b1a412c4fbf11d"
    }
  },
  "medium": {
    "q4": {
      "bytes": 13962065,
      "sha256": "dec417ab148ab203b1cc9051dadf1117a6590ce6bc02585f434c5095c6a37ba5"
    },
    "q4e": {
      "bytes": 11303433,
      "sha256": "a84ba05d2e98e51c6d1a10cc898285862e98c02e1c5604f0a1be0e367e46c6ad"
    },
    "tokenizer": {
      "bytes": 810589,
      "sha256": "11838f41d00124e43170c8f4e6d025ac5ea301ffee40bc0508b1a412c4fbf11d"
    }
  },
  "small": {
    "q4": {
      "bytes": 7112241,
      "sha256": "1cbd7e8e4d840db3d919838fc9dc4496a324af40016508faf71ba2d001ad9e4d"
    },
    "q4e": {
      "bytes": 6159899,
      "sha256": "8a2c26a31858298e96bc34efea534d3e686ab6700c105c724be1db411209c18f"
    },
    "tokenizer": {
      "bytes": 810589,
      "sha256": "11838f41d00124e43170c8f4e6d025ac5ea301ffee40bc0508b1a412c4fbf11d"
    }
  },
  "nano": {
    "q4": {
      "bytes": 2602752,
      "sha256": "24b87d9933a0cbdb42b201b44488ad297f3d7fda000731c6683913d8e9af1360"
    },
    "q4e": {
      "bytes": 2072202,
      "sha256": "6054bb535e245455ba321440b47c6e8394aa11949d9f8dbc121ea82bd62a5d84"
    },
    "tokenizer": {
      "bytes": 810589,
      "sha256": "11838f41d00124e43170c8f4e6d025ac5ea301ffee40bc0508b1a412c4fbf11d"
    }
  }
};

// src/version.ts
var VERSION = "1.7.2";

// src/regex.ts
var W = String.raw`[\p{L}\p{N}_]`;
var D = String.raw`\p{Nd}`;
var B0 = String.raw`(?<!${W})`;
var B1 = String.raw`(?!${W})`;
var EMAIL_LOCAL = String.raw`[\p{L}\p{N}_.+-]+`;
var EMAIL_DOMAIN = String.raw`@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+`;
var EMAIL = new RegExp(EMAIL_LOCAL + EMAIL_DOMAIN, "gu");
var EMAIL_LINEAR = new RegExp(`${EMAIL_LOCAL}(${EMAIL_DOMAIN})?`, "gu");
var REGEX_RULES = [
  ["EMAIL", EMAIL],
  ["URL", new RegExp(String.raw`https?://\S+|www\.\S+`, "gu")],
  ["ID_NUMBER", new RegExp(String.raw`${B0}${D}{6}[-\s]?[1-8]${D}{6}${B1}`, "gu")],
  ["FINANCIAL", new RegExp(String.raw`${B0}(?:${D}{4}[-\s]?){3}${D}{4}${B1}|${B0}${D}{2,6}-${D}{2,6}-${D}{2,8}(?:-${D}{1,3})?${B1}`, "gu")],
  ["PHONE", new RegExp(String.raw`(?:\+${D}{1,3}[\s-]?)?\(?${D}{2,4}\)?[\s.-]?${D}{3,4}[\s.-]?${D}{4}${B1}`, "gu")]
];
function ranges(text, re) {
  const out = [];
  const email = re === EMAIL;
  const run = email ? EMAIL_LINEAR : re;
  re.lastIndex = 0;
  run.lastIndex = 0;
  for (const m of text.matchAll(run)) {
    if (email && m[1] === void 0) continue;
    out.push([m.index, m.index + m[0].length]);
  }
  return out;
}
function regexSpans(text) {
  const out = [];
  let taken = [];
  for (const [label, re] of REGEX_RULES) {
    const added = [];
    let i = 0;
    for (const [start, end] of ranges(text, re)) {
      while (i < taken.length && taken[i].end <= start) i++;
      if (i < taken.length && taken[i].start < end) continue;
      added.push({ start, end, label, source: "regex" });
    }
    if (!added.length) continue;
    for (const span of added) out.push(span);
    const merged = [];
    let a = 0;
    let b = 0;
    while (a < taken.length || b < added.length) {
      merged.push(b >= added.length || a < taken.length && taken[a].start < added[b].start ? taken[a++] : added[b++]);
    }
    taken = merged;
  }
  return out;
}

// src/word_tables.ts
var DELTAS = [
  48,
  9,
  8,
  25,
  7,
  25,
  48,
  0,
  8,
  1,
  2,
  0,
  4,
  1,
  2,
  2,
  2,
  22,
  2,
  30,
  2,
  457,
  5,
  11,
  15,
  4,
  8,
  0,
  2,
  0,
  18,
  116,
  2,
  1,
  3,
  3,
  2,
  0,
  7,
  0,
  2,
  2,
  2,
  0,
  2,
  19,
  2,
  82,
  2,
  138,
  2,
  172,
  2,
  37,
  3,
  0,
  7,
  40,
  9,
  44,
  2,
  0,
  2,
  1,
  2,
  1,
  2,
  0,
  9,
  26,
  5,
  3,
  30,
  10,
  6,
  73,
  5,
  101,
  2,
  7,
  3,
  9,
  2,
  18,
  3,
  0,
  17,
  58,
  3,
  100,
  15,
  53,
  5,
  0,
  3,
  0,
  3,
  45,
  19,
  27,
  5,
  10,
  6,
  23,
  2,
  6,
  8,
  74,
  2,
  128,
  3,
  9,
  2,
  18,
  2,
  7,
  3,
  1,
  3,
  21,
  2,
  6,
  2,
  0,
  4,
  3,
  3,
  8,
  3,
  1,
  3,
  3,
  9,
  0,
  5,
  1,
  2,
  4,
  3,
  11,
  3,
  5,
  3,
  0,
  2,
  0,
  3,
  2,
  2,
  5,
  5,
  1,
  3,
  21,
  2,
  6,
  2,
  1,
  2,
  1,
  2,
  1,
  3,
  0,
  2,
  4,
  5,
  1,
  3,
  2,
  4,
  0,
  8,
  3,
  2,
  0,
  8,
  15,
  12,
  2,
  2,
  8,
  2,
  2,
  2,
  21,
  2,
  6,
  2,
  1,
  2,
  4,
  3,
  9,
  2,
  2,
  2,
  2,
  3,
  0,
  16,
  3,
  3,
  9,
  10,
  6,
  2,
  2,
  2,
  7,
  3,
  1,
  3,
  21,
  2,
  6,
  2,
  1,
  2,
  4,
  3,
  8,
  3,
  1,
  3,
  2,
  8,
  2,
  5,
  1,
  2,
  4,
  3,
  9,
  2,
  6,
  11,
  1,
  2,
  5,
  4,
  2,
  2,
  3,
  4,
  1,
  2,
  0,
  2,
  1,
  4,
  1,
  4,
  2,
  4,
  11,
  5,
  4,
  4,
  2,
  2,
  3,
  3,
  0,
  7,
  0,
  15,
  12,
  14,
  12,
  2,
  2,
  2,
  22,
  2,
  15,
  3,
  8,
  2,
  2,
  2,
  3,
  8,
  1,
  2,
  2,
  2,
  1,
  3,
  3,
  3,
  9,
  9,
  6,
  2,
  3,
  2,
  7,
  2,
  2,
  2,
  22,
  2,
  9,
  2,
  4,
  3,
  8,
  2,
  2,
  2,
  3,
  8,
  1,
  6,
  2,
  2,
  3,
  3,
  9,
  2,
  2,
  13,
  12,
  2,
  2,
  2,
  50,
  2,
  2,
  2,
  4,
  6,
  15,
  3,
  18,
  2,
  5,
  2,
  2,
  2,
  17,
  4,
  23,
  2,
  8,
  2,
  0,
  3,
  6,
  4,
  0,
  5,
  5,
  2,
  0,
  2,
  7,
  7,
  9,
  3,
  1,
  685,
  37,
  2,
  0,
  6,
  0,
  3,
  42,
  2,
  332,
  2,
  3,
  3,
  6,
  2,
  0,
  2,
  3,
  3,
  40,
  2,
  3,
  3,
  32,
  2,
  3,
  3,
  6,
  2,
  0,
  2,
  3,
  3,
  14,
  2,
  56,
  2,
  3,
  3,
  66,
  3,
  2,
  10,
  19,
  4,
  15,
  17,
  85,
  3,
  5,
  4,
  619,
  3,
  16,
  2,
  25,
  6,
  74,
  4,
  10,
  8,
  21,
  10,
  21,
  12,
  19,
  13,
  12,
  2,
  2,
  2,
  1,
  152,
  2,
  2,
  10,
  7,
  88,
  8,
  42,
  6,
  69,
  11,
  30,
  2,
  11,
  5,
  11,
  11,
  39,
  3,
  4,
  12,
  43,
  5,
  25,
  7,
  10,
  38,
  27,
  5,
  62,
  2,
  28,
  3,
  10,
  7,
  9,
  14,
  0,
  9,
  45,
  3,
  11,
  21,
  76,
  4,
  9,
  18,
  8,
  13,
  115,
  13,
  55,
  9,
  9,
  4,
  48,
  3,
  10,
  6,
  42,
  3,
  2,
  17,
  2,
  2,
  38,
  6,
  533,
  3,
  5,
  3,
  37,
  3,
  5,
  3,
  7,
  2,
  0,
  2,
  0,
  2,
  0,
  2,
  30,
  3,
  52,
  2,
  6,
  2,
  0,
  4,
  2,
  2,
  6,
  4,
  3,
  3,
  5,
  5,
  12,
  6,
  2,
  2,
  6,
  116,
  1,
  3,
  5,
  6,
  10,
  7,
  12,
  52,
  32,
  18,
  0,
  5,
  0,
  3,
  9,
  2,
  0,
  4,
  4,
  7,
  0,
  2,
  0,
  2,
  0,
  2,
  3,
  2,
  10,
  3,
  3,
  6,
  4,
  5,
  0,
  2,
  57,
  727,
  59,
  79,
  21,
  631,
  29,
  1133,
  228,
  7,
  8,
  10,
  0,
  3,
  37,
  2,
  0,
  6,
  0,
  3,
  55,
  8,
  0,
  16,
  23,
  10,
  6,
  2,
  6,
  2,
  6,
  2,
  6,
  2,
  6,
  2,
  6,
  2,
  6,
  2,
  6,
  2,
  31,
  48,
  0,
  770,
  93,
  146,
  9,
  31,
  7,
  2,
  14,
  33,
  9,
  40,
  14,
  29201,
  45,
  3,
  268,
  4,
  27,
  21,
  50,
  2,
  9,
  2,
  114,
  38,
  8,
  3,
  102,
  3,
  81,
  21,
  54,
  5,
  0,
  4,
  5,
  11,
  51,
  13,
  69,
  11,
  9,
  7,
  23,
  4,
  0,
  2,
  48,
  3,
  35,
  13,
  28,
  4,
  64,
  15,
  10,
  39,
  54,
  10,
  13,
  3,
  9,
  39,
  66,
  25,
  2,
  3,
  15,
  3,
  4,
  11,
  5,
  3,
  5,
  3,
  5,
  10,
  6,
  2,
  6,
  2,
  42,
  2,
  13,
  7,
  122,
  2,
  1,
  3,
  9,
  7,
  11171,
  13,
  22,
  5,
  48,
  8965,
  6,
  13,
  4,
  6,
  11,
  2,
  12,
  2,
  4,
  2,
  0,
  2,
  1,
  2,
  1,
  2,
  107,
  34,
  362,
  19,
  63,
  3,
  53,
  41,
  11,
  5,
  15,
  17,
  15,
  65,
  4,
  2,
  134,
  20,
  9,
  8,
  25,
  7,
  25,
  70,
  30,
  4,
  5,
  3,
  5,
  3,
  5,
  3,
  2,
  36,
  11,
  2,
  25,
  2,
  18,
  2,
  1,
  2,
  14,
  3,
  13,
  35,
  122,
  13,
  44,
  13,
  56,
  18,
  1,
  114,
  0,
  131,
  28,
  4,
  48,
  16,
  27,
  5,
  35,
  10,
  29,
  6,
  42,
  6,
  29,
  3,
  35,
  5,
  7,
  2,
  4,
  43,
  157,
  3,
  9,
  7,
  35,
  5,
  35,
  5,
  39,
  9,
  51,
  13,
  10,
  2,
  14,
  2,
  6,
  2,
  1,
  2,
  10,
  2,
  14,
  2,
  6,
  2,
  1,
  4,
  51,
  13,
  310,
  10,
  21,
  11,
  7,
  25,
  5,
  2,
  41,
  2,
  8,
  70,
  5,
  3,
  0,
  2,
  43,
  2,
  1,
  4,
  0,
  3,
  22,
  3,
  30,
  3,
  37,
  9,
  8,
  49,
  18,
  2,
  1,
  6,
  32,
  5,
  25,
  7,
  25,
  39,
  55,
  5,
  19,
  3,
  49,
  2,
  1,
  6,
  7,
  2,
  2,
  2,
  28,
  3,
  2,
  5,
  9,
  24,
  30,
  2,
  31,
  33,
  7,
  2,
  29,
  5,
  4,
  17,
  53,
  11,
  21,
  3,
  26,
  6,
  25,
  24,
  6,
  81,
  72,
  56,
  50,
  14,
  50,
  8,
  45,
  9,
  9,
  7,
  37,
  4,
  4,
  2,
  22,
  219,
  30,
  2,
  41,
  2,
  1,
  4,
  1,
  17,
  5,
  51,
  45,
  9,
  36,
  28,
  21,
  43,
  27,
  21,
  22,
  10,
  70,
  12,
  35,
  10,
  59,
  8,
  0,
  14,
  24,
  8,
  9,
  7,
  52,
  2,
  9,
  5,
  3,
  9,
  35,
  3,
  0,
  10,
  68,
  5,
  3,
  2,
  12,
  2,
  0,
  5,
  19,
  12,
  17,
  2,
  36,
  7,
  3,
  63,
  6,
  2,
  0,
  2,
  3,
  2,
  14,
  2,
  9,
  8,
  58,
  6,
  9,
  7,
  3,
  2,
  7,
  3,
  1,
  3,
  21,
  2,
  6,
  2,
  1,
  2,
  4,
  2,
  9,
  3,
  1,
  3,
  2,
  3,
  0,
  7,
  0,
  6,
  6,
  3,
  6,
  4,
  4,
  12,
  9,
  2,
  0,
  3,
  0,
  2,
  37,
  2,
  9,
  2,
  0,
  3,
  0,
  2,
  3,
  2,
  7,
  14,
  1,
  30,
  74,
  6,
  9,
  5,
  3,
  31,
  69,
  2,
  0,
  9,
  9,
  167,
  53,
  3,
  8,
  24,
  5,
  35,
  64,
  4,
  0,
  12,
  9,
  39,
  56,
  8,
  9,
  7,
  19,
  29,
  26,
  3,
  14,
  5,
  11,
  5,
  6,
  186,
  58,
  102,
  82,
  13,
  7,
  3,
  0,
  3,
  7,
  2,
  1,
  2,
  29,
  2,
  1,
  3,
  8,
  13,
  9,
  71,
  7,
  3,
  45,
  3,
  7,
  2,
  1,
  28,
  62,
  9,
  0,
  9,
  73,
  4,
  0,
  19,
  72,
  104,
  7,
  89,
  32,
  16,
  9,
  7,
  8,
  2,
  44,
  2,
  8,
  16,
  28,
  6,
  29,
  3,
  21,
  2,
  13,
  74,
  6,
  2,
  1,
  2,
  43,
  4,
  0,
  2,
  1,
  2,
  8,
  9,
  9,
  7,
  5,
  2,
  1,
  2,
  36,
  2,
  1,
  2,
  5,
  8,
  9,
  7,
  43,
  5,
  9,
  247,
  22,
  10,
  16,
  2,
  40,
  4,
  4,
  14,
  10,
  86,
  0,
  16,
  20,
  44,
  921,
  103,
  110,
  18,
  195,
  2637,
  96,
  16,
  1071,
  17,
  21,
  11,
  3994,
  6,
  582,
  6842,
  57,
  1735,
  568,
  8,
  30,
  2,
  9,
  7,
  78,
  2,
  9,
  7,
  29,
  3,
  4,
  12,
  54,
  10,
  3,
  13,
  9,
  2,
  6,
  2,
  20,
  6,
  18,
  433,
  44,
  4,
  9,
  199,
  86,
  10,
  24,
  3,
  24,
  45,
  74,
  5,
  56,
  8,
  16,
  7521,
  30,
  98,
  114,
  11790,
  106,
  6,
  12,
  4,
  8,
  8,
  9,
  4,
  1,
  4178,
  9,
  519,
  45,
  3,
  22,
  543,
  4,
  4,
  5,
  9,
  7,
  3,
  6,
  31,
  3,
  149,
  2,
  124,
  19,
  13,
  19,
  109,
  24,
  136,
  84,
  2,
  70,
  2,
  1,
  3,
  0,
  3,
  1,
  3,
  3,
  2,
  11,
  2,
  0,
  2,
  6,
  2,
  64,
  2,
  3,
  3,
  7,
  2,
  6,
  2,
  27,
  2,
  3,
  2,
  4,
  2,
  0,
  4,
  6,
  2,
  339,
  3,
  24,
  2,
  24,
  2,
  30,
  2,
  24,
  2,
  30,
  2,
  24,
  2,
  30,
  2,
  24,
  2,
  30,
  2,
  24,
  2,
  7,
  3,
  49,
  513,
  54,
  5,
  49,
  9,
  0,
  15,
  0,
  23,
  4,
  2,
  14,
  1105,
  30,
  7,
  5,
  214,
  6,
  2,
  16,
  3,
  6,
  2,
  1,
  2,
  4,
  6,
  61,
  34,
  0,
  113,
  44,
  4,
  13,
  3,
  9,
  5,
  0,
  322,
  30,
  18,
  57,
  471,
  41,
  215,
  42,
  198,
  30,
  2,
  21,
  9,
  1,
  225,
  6,
  2,
  3,
  2,
  1,
  2,
  14,
  2,
  196,
  3,
  15,
  42,
  75,
  5,
  9,
  792,
  58,
  2,
  2,
  2,
  3,
  77,
  44,
  2,
  14,
  195,
  3,
  2,
  26,
  2,
  1,
  2,
  0,
  3,
  0,
  2,
  9,
  2,
  3,
  2,
  0,
  2,
  0,
  7,
  0,
  5,
  0,
  2,
  0,
  2,
  0,
  2,
  2,
  2,
  1,
  2,
  0,
  3,
  0,
  2,
  0,
  2,
  0,
  2,
  0,
  2,
  0,
  2,
  1,
  2,
  0,
  3,
  3,
  2,
  6,
  2,
  3,
  2,
  3,
  2,
  0,
  2,
  9,
  2,
  16,
  6,
  2,
  2,
  4,
  2,
  16,
  581,
  12,
  2788,
  9,
  787719,
  239
];
var WORD_RANGES = (() => {
  const r = new Uint32Array(DELTAS.length);
  for (let i = 0, x = 0; i < DELTAS.length; i++) r[i] = x += DELTAS[i];
  return r;
})();
var KO_PARTICLES = [
  "\uB2D8",
  "\uC528",
  "\uB4E4",
  "\uAED8",
  "\uAED8\uC11C",
  "\uC774",
  "\uAC00",
  "\uC740",
  "\uB294",
  "\uC744",
  "\uB97C",
  "\uC758",
  "\uC5D0",
  "\uC5D0\uC11C",
  "\uC5D0\uAC8C",
  "\uD55C\uD14C",
  "\uB85C",
  "\uC73C\uB85C",
  "\uC640",
  "\uACFC",
  "\uB791",
  "\uD558\uACE0",
  "\uB3C4",
  "\uB9CC",
  "\uAE4C\uC9C0",
  "\uBD80\uD130",
  "\uCC98\uB7FC",
  "\uBCF4\uB2E4",
  "\uB098",
  "\uB4E0",
  "\uBA70",
  "\uC57C",
  "\uC544",
  "\uC774\uC5EC",
  "\uC774\uB2E4",
  "\uC785\uB2C8\uB2E4",
  "\uC774\uACE0",
  "\uB77C\uACE0",
  "\uB77C",
  "\uC778\uB370",
  "\uB2C8\uAE4C",
  "\uC774\uC5D0\uC694",
  "\uC608\uC694",
  "\uC774\uC694",
  "\uC774\uC8E0",
  "\uC600",
  "\uC774\uC5C8",
  "\uC774\uC5C8\uB2E4",
  "\uC600\uB2E4",
  "\uC774\uC9C0",
  "\uC9C0\uB9CC",
  "\uBA74"
];
var MAX_PARTICLE_RUN = 12;

// src/table.ts
function keyLess(a, b) {
  if (a.start !== b.start) return a.start < b.start;
  if (a.len !== b.len) return a.len > b.len;
  return a.index < b.index;
}
function blockWins(x, w) {
  const xb = x.source === "block";
  const wb = w.source === "block";
  if (xb !== wb) return xb;
  return xb ? keyLess(x.key, w.key) : void 0;
}
function allowFilter(text, spans, lists) {
  return lists?.allowCount ? spans.filter((s) => s.source === "block" || !lists.allowed(text, s.start, s.end, s.label)) : spans;
}
function mergeBlocks(spans, blocks) {
  if (!blocks.length) return spans;
  const out = [];
  let i = 0;
  let j = 0;
  while (i < spans.length || j < blocks.length) {
    const x = j >= blocks.length || i < spans.length && spans[i].start < blocks[j].start ? spans[i++] : blocks[j++];
    const w = out[out.length - 1];
    if (w && x.start < w.end) {
      const end = Math.max(w.end, x.end);
      out[out.length - 1] = blockWins(x, w) ? { ...x, start: w.start, end } : { ...w, end };
    } else out.push({ ...x });
  }
  return out;
}
function finishDetect(text, spans, lists, words2) {
  const merged = lists?.blockCount ? mergeBlocks(spans, lists.blocks(text, 0, text.length)) : spans;
  return allowFilter(text, snapGraphemes(text, merged, void 0, words2), lists);
}
function isSpace(c) {
  return c >= 9 && c <= 13 || c === 32 || c === 160 || c === 5760 || c >= 8192 && c <= 8202 || c === 8232 || c === 8233 || c === 8239 || c === 8287 || c === 12288 || c === 65279;
}
function trim(text, start, end) {
  while (start < end && isSpace(text.charCodeAt(start))) start++;
  while (end > start && isSpace(text.charCodeAt(end - 1))) end--;
  return [start, end];
}
var isHigh = (c) => c >= 55296 && c <= 56319;
var isLow = (c) => c >= 56320 && c <= 57343;
function cpLength(text, start, end) {
  let n = 0;
  for (let i = start; i < end; i++) if (!(isLow(text.charCodeAt(i)) && i > start && isHigh(text.charCodeAt(i - 1)))) n++;
  return n;
}
function nonSpace(text, start, end) {
  let n = 0;
  for (let i = start; i < end; i++) {
    const c = text.charCodeAt(i);
    if (isSpace(c) || isLow(c) && i > start && isHigh(text.charCodeAt(i - 1))) continue;
    n++;
  }
  return n;
}
function words(text, start, end) {
  let n = 0;
  let inWord = false;
  for (let i = start; i < end; i++) {
    const sp = isSpace(text.charCodeAt(i));
    if (!sp && !inWord) n++;
    inWord = !sp;
  }
  return n;
}
function parseCsv(text, d, maxRows = Infinity) {
  const n = text.length;
  const D2 = d.charCodeAt(0);
  const cells = [];
  const fields = [];
  let i = 0;
  while (i < n && fields.length < maxRows) {
    const rec = [];
    for (; ; ) {
      let vs;
      let ve;
      let p;
      if (i < n && text.charCodeAt(i) === 34) {
        vs = i + 1;
        let j = vs;
        for (; ; ) {
          if (j >= n) {
            ve = p = n;
            break;
          }
          if (text.charCodeAt(j) === 34) {
            if (j + 1 < n && text.charCodeAt(j + 1) === 34) {
              j += 2;
              continue;
            }
            ve = j;
            p = j + 1;
            break;
          }
          j++;
        }
        while (p < n && text.charCodeAt(p) !== D2 && text.charCodeAt(p) !== 10) p++;
      } else {
        vs = p = i;
        for (; p < n; p++) {
          const c2 = text.charCodeAt(p);
          if (c2 === D2 || c2 === 10 || c2 === 13 && p + 1 < n && text.charCodeAt(p + 1) === 10) break;
        }
        ve = p;
      }
      rec.push([vs, ve]);
      if (p >= n) {
        i = n;
        break;
      }
      const c = text.charCodeAt(p);
      if (c === D2) {
        i = p + 1;
        continue;
      }
      i = c === 13 ? p + 2 : p + 1;
      break;
    }
    if (rec.length === 1) {
      const [s, e] = trim(text, rec[0][0], rec[0][1]);
      if (e === s) continue;
    }
    const row = fields.length;
    rec.forEach(([start, end], col) => cells.push({ row, col, start, end }));
    fields.push(rec.length);
  }
  return { delimiter: d, rows: fields.length, cells, fields };
}
var SEPARATOR = /^:?-+:?$/;
function parseMarkdown(text) {
  const n = text.length;
  const cells = [];
  let rows = 0;
  for (let ls = 0; ls <= n; ) {
    let le = text.indexOf("\n", ls);
    if (le < 0) le = n;
    let e = le;
    if (e > ls && text.charCodeAt(e - 1) === 13) e--;
    const [ts, te] = trim(text, ls, e);
    if (te > ts && text.charCodeAt(ts) === 124) {
      const pipes = [];
      for (let i = ts; i < te; i++) if (text.charCodeAt(i) === 124) pipes.push(i);
      const segs = [];
      for (let k = 0; k + 1 < pipes.length; k++) segs.push([pipes[k] + 1, pipes[k + 1]]);
      if (text.charCodeAt(te - 1) !== 124) segs.push([pipes[pipes.length - 1] + 1, te]);
      const ranges2 = segs.map(([s, en]) => {
        const [a, b] = trim(text, s, en);
        return b > a ? [a, b] : [s, s];
      });
      if (ranges2.length && !ranges2.every(([a, b]) => SEPARATOR.test(text.slice(a, b)))) {
        ranges2.forEach(([start, end], col) => cells.push({ row: rows, col, start, end }));
        rows++;
      }
    }
    ls = le + 1;
  }
  return { delimiter: "|", rows, cells };
}
function detectDelimiter(text) {
  const lines = [];
  for (let ls = 0; ls <= text.length && lines.length < 5; ) {
    let le = text.indexOf("\n", ls);
    if (le < 0) le = text.length;
    let e = le;
    if (e > ls && text.charCodeAt(e - 1) === 13) e--;
    const [ts, te] = trim(text, ls, e);
    if (te > ts) lines.push([ts, te]);
    ls = le + 1;
  }
  const pipe = ([s]) => text.charCodeAt(s) === 124;
  if (lines.length && pipe(lines[0]) && lines.filter(pipe).length >= 2) return "|";
  let best = null;
  let bestScore = 0;
  for (const d of [",", "	", ";"]) {
    const { fields } = parseCsv(text, d, 20);
    const score = fields.length && fields[0] >= 2 ? fields.filter((f) => f === fields[0]).length : 0;
    if (score > bestScore) {
      best = d;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : null;
}
function checkDelimiter(delimiter) {
  if (delimiter !== "auto" && delimiter !== "markdown" && delimiter !== "," && delimiter !== "	" && delimiter !== ";")
    throw new Error(`[@newmean-ai/pii] unknown table delimiter ${JSON.stringify(delimiter)} ("auto", ",", "\\t", ";", "markdown")`);
}
function parseTable(text, delimiter = "auto") {
  checkDelimiter(delimiter);
  const d = delimiter === "auto" ? detectDelimiter(text) : delimiter === "markdown" ? "|" : delimiter;
  if (!d) return null;
  const t = d === "|" ? parseMarkdown(text) : parseCsv(text, d);
  return t.rows >= 2 ? t : null;
}
var FAMILIES = [
  ["PERSON", ["PERSON", "PERSON_L2"]],
  ["EMAIL", ["EMAIL"]],
  ["PHONE", ["PHONE"]],
  ["USERNAME", ["USERNAME"]]
];
var familyIndex = (label) => FAMILIES.findIndex(([, ls]) => ls.includes(label));
var PLACEHOLDERS = /* @__PURE__ */ new Set(["n/a", "na", "-", "--", "\u2014", "\u2013", "none", "null", "\uC5C6\uC74C"]);
var DIGITS = [
  48,
  1632,
  1776,
  2406,
  2534,
  2662,
  2790,
  2918,
  3046,
  3174,
  3302,
  3430,
  3664,
  3792,
  3872,
  4160,
  6112,
  6160,
  65296
];
var isDigit = (c) => DIGITS.some((z) => c >= z && c <= z + 9);
function headerContextCells(text, t) {
  const header = /* @__PURE__ */ new Map();
  const columns = /* @__PURE__ */ new Map();
  for (const c of t.cells) {
    if (c.row === 0) {
      header.set(c.col, c);
      continue;
    }
    const [s, e] = trim(text, c.start, c.end);
    if (e === s) continue;
    let col = columns.get(c.col);
    if (!col) columns.set(c.col, col = []);
    col.push(text.slice(s, e).replace(/[A-Z]/g, (ch) => ch.toLowerCase()));
  }
  const ok = /* @__PURE__ */ new Set();
  for (const [col, values] of columns) if (5 * new Set(values).size >= 4 * values.length) ok.add(col);
  const out = [];
  for (const c of t.cells) {
    if (c.row === 0 || !ok.has(c.col)) continue;
    const [s, e] = trim(text, c.start, c.end);
    if (e === s) continue;
    const h = header.get(c.col);
    const [hs, he] = h ? trim(text, h.start, h.end) : [0, 0];
    const prefix = he > hs ? `${text.slice(hs, he)}: ` : "";
    out.push({ cell: c, text: prefix + text.slice(c.start, c.end), offset: prefix.length });
  }
  return out;
}
function detectTableSpans(text, spans, options = {}, enabled, extra = [], words2 = false, lists = null) {
  const { spans: out, cells } = tableSteps(text, spans, options, enabled, extra, words2, lists);
  if (!cells) return finishDetect(text, spans, lists, words2);
  return allowFilter(text, snapGraphemes(text, out, cells, words2), lists);
}
function tableSteps(text, spans, options, enabled, extra = [], wholeWords = false, lists = null) {
  const t = parseTable(text, options.delimiter ?? "auto");
  if (!t) return { spans, cells: null };
  const { cells } = t;
  const firstData = options.header ?? true ? 1 : 0;
  const clipped = [];
  const byCell = cells.map(() => []);
  const segs = lists?.allowCount && segmenter ? segmenter.segment(text) : null;
  let k = 0;
  cells.forEach((cell, ci) => {
    if (cell.end <= cell.start) return;
    while (k < spans.length && spans[k].end <= cell.start) k++;
    for (let j = k; j < spans.length && spans[j].start < cell.end; j++) {
      const s = Math.max(spans[j].start, cell.start);
      const e = Math.min(spans[j].end, cell.end);
      if (e <= s || !nonSpace(text, s, e)) continue;
      const c = { start: s, end: e, label: spans[j].label, source: spans[j].source };
      if (lists?.allowCount) {
        const ws = wholeWords ? wordStart(text, s) : s;
        const we = wholeWords ? wordEnd(text, e) : e;
        const a = segs?.containing(ws);
        const b = segs?.containing(we - 1);
        const cs = Math.max(a ? a.index : ws, cell.start);
        const ce = Math.min(b ? b.index + b.segment.length : we, cell.end);
        if (lists.allowed(text, cs, ce, c.label)) continue;
      }
      clipped.push(c);
      byCell[ci].push(c);
    }
  });
  const propagated = [];
  if (options.vote ?? true) {
    const columns = /* @__PURE__ */ new Map();
    cells.forEach((cell, ci) => {
      if (cell.row < firstData) return;
      const [s, e] = trim(text, cell.start, cell.end);
      if (e === s) return;
      let col = columns.get(cell.col);
      if (!col) columns.set(cell.col, col = []);
      col.push({ ci, s, e });
    });
    for (const col of [...columns.keys()].sort((a, b) => a - b)) {
      const list = columns.get(col);
      const n = list.length;
      if (n < 5) continue;
      const lens = list.map(({ s, e }) => cpLength(text, s, e)).sort((a, b) => a - b);
      const wcs = list.map(({ s, e }) => words(text, s, e)).sort((a, b) => a - b);
      const lo = n - 1 >> 1;
      const hi = n >> 1;
      if (lens[lo] + lens[hi] > 80 || wcs[lo] + wcs[hi] > 8) continue;
      const support = FAMILIES.map(() => 0);
      for (const { ci, s, e } of list) {
        const nz = nonSpace(text, s, e);
        const cov = FAMILIES.map(() => 0);
        for (const c of byCell[ci]) {
          const f = familyIndex(c.label);
          const a = Math.max(c.start, s);
          const b = Math.min(c.end, e);
          if (f >= 0 && b > a) cov[f] += nonSpace(text, a, b);
        }
        let best = 0;
        for (let f = 1; f < cov.length; f++) if (cov[f] > cov[best]) best = f;
        if (cov[best] > 0 && 5 * cov[best] >= 4 * nz) support[best]++;
      }
      let top = 0;
      for (let f = 1; f < support.length; f++) if (support[f] > support[top]) top = f;
      if (support[top] < 4 || 5 * support[top] < 4 * n) continue;
      const label = FAMILIES[top][0];
      if (enabled && !enabled.has(label)) continue;
      for (const { s, e } of list) {
        const value = text.slice(s, e);
        if (PLACEHOLDERS.has(value.replace(/[A-Z]/g, (ch) => ch.toLowerCase()))) continue;
        if (label === "EMAIL" && !value.includes("@") && !value.includes("\uFF20")) continue;
        if (label === "PHONE") {
          let digits = 0;
          for (let i = 0; i < value.length; i++) if (isDigit(value.charCodeAt(i))) digits++;
          if (digits < 6) continue;
        }
        propagated.push({ start: s, end: e, label, source: "table" });
      }
    }
  }
  const blocked = [];
  if (lists?.blockCount) for (const cell of cells) for (const b of lists.blocks(text, cell.start, cell.end)) blocked.push(b);
  const all = [...clipped, ...propagated, ...blocked, ...extra].sort((a, b) => a.start - b.start);
  const groups = [];
  for (const s of all) {
    const g = groups[groups.length - 1];
    if (g && s.start < g.end) {
      g.spans.push(s);
      if (s.end > g.end) g.end = s.end;
    } else groups.push({ spans: [s], end: s.end });
  }
  const merged = groups.map(({ spans: g, end }) => {
    let pick = g[0];
    let len = cpLength(text, pick.start, pick.end);
    for (let i = 1; i < g.length; i++) {
      const x = g[i];
      const b = blockWins(x, pick);
      if (b !== void 0) {
        if (b) pick = x;
        continue;
      }
      if (pick.source === "table") continue;
      const l = cpLength(text, x.start, x.end);
      if (x.source === "table" || l > len) [pick, len] = [x, l];
    }
    return { start: g[0].start, end, label: pick.label, source: pick.source, ...pick.key ? { key: pick.key } : {} };
  });
  return { spans: merged, cells };
}
function isWordChar(c) {
  let lo = 0;
  let hi = WORD_RANGES.length >> 1;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (c > WORD_RANGES[2 * mid + 1]) lo = mid + 1;
    else if (c < WORD_RANGES[2 * mid]) hi = mid;
    else return true;
  }
  return false;
}
var isJoiner = (c) => c === 39 || c === 8217 || c === 45 || c === 8208;
var isHangul = (c) => c >= 4352 && c <= 4607 || c >= 12592 && c <= 12687 || c >= 43360 && c <= 43391 || c >= 44032 && c <= 55295 || c >= 65440 && c <= 65500;
var PARTICLES = new Set(KO_PARTICLES);
function particlesOnly(rest) {
  const cps = Array.from(rest);
  if (!cps.length || cps.length > MAX_PARTICLE_RUN) return false;
  const ok = [true];
  for (let i = 1; i <= cps.length; i++) {
    ok[i] = false;
    for (let k = 1; k <= 3 && k <= i && !ok[i]; k++) ok[i] = ok[i - k] && PARTICLES.has(cps.slice(i - k, i).join(""));
  }
  return ok[cps.length];
}
var before = (t, i) => {
  const lo = t.charCodeAt(i - 1);
  if (i >= 2 && lo >= 56320 && lo <= 57343) {
    const hi = t.charCodeAt(i - 2);
    if (hi >= 55296 && hi <= 56319) return [t.codePointAt(i - 2), 2];
  }
  return [lo, 1];
};
var at = (t, i) => {
  const c = t.codePointAt(i);
  return [c, c > 65535 ? 2 : 1];
};
function wordStart(text, i) {
  if (i >= text.length || !isWordChar(at(text, i)[0])) return i;
  const h = isHangul(at(text, i)[0]);
  const same = (c) => isWordChar(c) && isHangul(c) === h;
  while (i > 0) {
    const [c, n] = before(text, i);
    if (same(c)) i -= n;
    else if (isJoiner(c) && i - n > 0 && same(before(text, i - n)[0])) i -= n;
    else break;
  }
  return i;
}
function wordEnd(text, i) {
  if (i <= 0 || !isWordChar(before(text, i)[0])) return i;
  const h = isHangul(before(text, i)[0]);
  const same = (c) => isWordChar(c) && isHangul(c) === h;
  let e = i;
  while (e < text.length) {
    const [c, n] = at(text, e);
    if (same(c)) e += n;
    else if (isJoiner(c) && e + n < text.length && same(at(text, e + n)[0])) e += n;
    else break;
  }
  return h && e > i && particlesOnly(text.slice(i, e)) ? i : e;
}
var segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
function snapGraphemes(text, spans, cells, words2 = false) {
  if (!spans.length || !segmenter && !words2) return spans;
  const segs = segmenter ? segmenter.segment(text) : null;
  let j = 0;
  const snapped = spans.map((s) => {
    const len = cpLength(text, s.start, s.end);
    if (s.end <= s.start) return { span: { ...s }, len };
    const ws = words2 ? wordStart(text, s.start) : s.start;
    const we = words2 ? wordEnd(text, s.end) : s.end;
    const a = segs?.containing(ws);
    const b = segs?.containing(we - 1);
    let start = a ? a.index : ws;
    let end = b ? b.index + b.segment.length : we;
    if (cells) {
      while (j < cells.length && cells[j].end <= s.start) j++;
      const c = cells[j];
      if (c && c.start <= s.start && s.end <= c.end) {
        start = Math.max(start, c.start);
        end = Math.min(end, c.end);
      }
    }
    return { span: { ...s, start, end }, len };
  }).sort((a, b) => a.span.start - b.span.start);
  const out = [];
  let winLen = 0;
  for (const { span: s, len } of snapped) {
    const cur = out[out.length - 1];
    if (cur && s.start < cur.end) {
      const end = Math.max(cur.end, s.end);
      if (blockWins(s, cur) ?? len > winLen) {
        out[out.length - 1] = { ...s, start: cur.start, end };
        winLen = len;
      } else cur.end = end;
    } else {
      out.push(s);
      winLen = len;
    }
  }
  return out;
}

// src/lists.ts
var LABEL_NAMES = ["PERSON", "PERSON_L2", "EMAIL", "PHONE", "ADDRESS", "ID_NUMBER", "FINANCIAL", "ORG", "USERNAME", "URL", "URL_L2", "DATE_OF_BIRTH", "SECRET"];
var MAX_ENTRIES = 1e4;
var MAX_CP = 64;
var MAX_U16 = 256;
var MAX_ID = 128;
var ListError = class extends Error {
  list;
  /** Entry index in that list; undefined for `listsId` and for errors about the list itself. */
  index;
  reason;
  constructor(list, index, reason) {
    super(`[@newmean-ai/pii] ${list === "meta" ? "listsId" : `${list} list`}${index === void 0 ? "" : ` entry ${index}`}: ${reason}`);
    this.name = "ListError";
    this.list = list;
    this.index = index;
    this.reason = reason;
  }
};
var fold = (c) => c >= 65 && c <= 90 ? c + 32 : c;
var family = (label) => label.replace(/_L2$/, "");
var whiteSpace = (c) => c >= 9 && c <= 13 || c === 32 || c === 133 || c === 160 || c === 5760 || c >= 8192 && c <= 8202 || c === 8232 || c === 8233 || c === 8239 || c === 8287 || c === 12288;
var lineBreak = (c) => c === 10 || c === 13 || c === 133 || c === 8232 || c === 8233;
var isJoiner2 = (c) => c === 39 || c === 8217 || c === 45 || c === 8208;
function codePoints(s) {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 55296 && c <= 56319) {
      const d = i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
      if (d < 56320 || d > 57343) return null;
      out.push((c - 55296 << 10) + (d - 56320) + 65536);
      i++;
    } else if (c >= 56320 && c <= 57343) return null;
    else out.push(c);
  }
  return out;
}
function checkText(text) {
  if (text.length > MAX_U16) return "too_long";
  const cps = codePoints(text);
  if (!cps || cps.some((c) => c === 0 || lineBreak(c))) return "bad_text";
  if (!cps.length) return "empty";
  if (cps.length > MAX_CP) return "too_long";
  if (whiteSpace(cps[0]) || whiteSpace(cps[cps.length - 1])) return "edge_space";
  return cps.map(fold);
}
var Lists = class {
  allowCount;
  blockCount;
  allow = /* @__PURE__ */ new Map();
  // compared form -> families (null: any)
  root = { next: /* @__PURE__ */ new Map(), term: -1 };
  blockLabel = [];
  blockIndex = [];
  /** Validates in the order of Section 3: allow, then block, then the checks across entries. Throws ListError. */
  constructor(allow, block) {
    const a = readList(allow, "allow");
    const b = readList(block, "block");
    const firstLabel = /* @__PURE__ */ new Map();
    let bad = -1;
    for (const e of b) {
      const l = firstLabel.get(e.form);
      if (l === void 0) firstLabel.set(e.form, e.label);
      else if (l !== e.label && bad < 0) bad = e.index;
    }
    if (bad >= 0) throw new ListError("block", bad, "label_conflict");
    const allowForms = new Set(a.map((e) => e.form));
    const both = b.find((e) => allowForms.has(e.form));
    if (both) throw new ListError("block", both.index, "in_both");
    for (const e of a) {
      const fams = this.allow.get(e.form);
      if (fams === null) continue;
      if (e.label === null) this.allow.set(e.form, null);
      else if (fams) fams.add(family(e.label));
      else this.allow.set(e.form, /* @__PURE__ */ new Set([family(e.label)]));
    }
    for (const e of b) {
      if (this.blockTerm(e.form) >= 0) continue;
      let node = this.root;
      for (const c of e.cps) {
        let n = node.next.get(c);
        if (!n) node.next.set(c, n = { next: /* @__PURE__ */ new Map(), term: -1 });
        node = n;
      }
      node.term = this.blockLabel.length;
      this.blockLabel.push(e.label);
      this.blockIndex.push(e.index);
    }
    this.allowCount = this.allow.size;
    this.blockCount = this.blockLabel.length;
  }
  blockTerm(form) {
    let node = this.root;
    for (const ch of form) if (!(node = node.next.get(ch.codePointAt(0)))) return -1;
    return node.term;
  }
  /** text[start, end) in compared form is an allow entry whose families include label's. */
  allowed(text, start, end, label) {
    if (!this.allow.size || end <= start || end - start > 2 * MAX_CP) return false;
    const fams = this.allow.get(text.slice(start, end).replace(/[A-Z]/g, (ch) => ch.toLowerCase()));
    return fams === null || fams !== void 0 && fams.has(family(label));
  }
  /** Block regions of text[start, end) (UTF-16 offsets): every match that starts and ends on a word boundary of the range,
   *  overlapping ones unioned, each region with the label and key of its smallest key. In start order. */
  blocks(text, start, end) {
    const out = [];
    if (!this.blockCount || end <= start) return out;
    const cp = [];
    const u16 = [];
    for (let i = start; i < end; ) {
      const c = text.codePointAt(i);
      const w = c > 65535 && i + 1 < end ? 2 : 1;
      cp.push(w === 2 ? c : text.charCodeAt(i));
      u16.push(i);
      i += w;
    }
    u16.push(end);
    const n = cp.length;
    const sameWord = (c, h) => isWordChar(c) && isHangul(c) === h;
    const startsWord = (i) => {
      if (i === 0 || !isWordChar(cp[i])) return true;
      const h = isHangul(cp[i]);
      if (sameWord(cp[i - 1], h)) return false;
      return !(isJoiner2(cp[i - 1]) && i >= 2 && sameWord(cp[i - 2], h));
    };
    const endsWord = (e) => {
      if (e === n || !isWordChar(cp[e - 1])) return true;
      const h = isHangul(cp[e - 1]);
      const lim = h ? MAX_PARTICLE_RUN + 1 : 1;
      let x = e;
      while (x < n && x - e < lim && (sameWord(cp[x], h) || isJoiner2(cp[x]) && x + 1 < n && sameWord(cp[x + 1], h))) x++;
      return x === e || h && particlesOnly(text.slice(u16[e], u16[x]));
    };
    let cur = null;
    for (let i = 0; i < n; i++) {
      if (!startsWord(i)) continue;
      let node = this.root;
      for (let k = i; k < n && k - i < MAX_CP; k++) {
        if (!(node = node.next.get(fold(cp[k])))) break;
        if (node.term < 0 || !endsWord(k + 1)) continue;
        const key = { start: u16[i], len: k + 1 - i, index: this.blockIndex[node.term] };
        const label = this.blockLabel[node.term];
        if (cur && u16[i] < cur.end) {
          if (u16[k + 1] > cur.end) cur.end = u16[k + 1];
          if (keyLess(key, cur.key)) [cur.label, cur.key] = [label, key];
        } else out.push(cur = { start: u16[i], end: u16[k + 1], label, source: "block", key });
      }
    }
    return out;
  }
};
function readList(list, name) {
  if (list === void 0 || list === null) return [];
  if (!Array.isArray(list)) throw new ListError(name, void 0, "bad_shape");
  const out = [];
  for (let i = 0; i < Math.min(list.length, MAX_ENTRIES); i++) {
    const x = list[i];
    let text;
    let label = null;
    if (name === "allow" && typeof x === "string") text = x;
    else if (typeof x === "object" && x !== null && !Array.isArray(x)) {
      text = x.text;
      label = x.label ?? null;
    } else throw new ListError(name, i, "bad_shape");
    if (typeof text !== "string" || label !== null && typeof label !== "string" || name === "block" && label === null)
      throw new ListError(name, i, "bad_shape");
    const cps = checkText(text);
    if (typeof cps === "string") throw new ListError(name, i, cps);
    if (label !== null && !LABEL_NAMES.includes(label)) throw new ListError(name, i, "unknown_label");
    out.push({ form: String.fromCodePoint(...cps), cps, index: i, label });
  }
  if (list.length > MAX_ENTRIES) throw new ListError(name, MAX_ENTRIES, "too_many");
  return out;
}
function checkListsId(id) {
  if (id === void 0 || id === null) return null;
  const cps = typeof id === "string" ? codePoints(id) : null;
  if (!cps || !cps.length || cps.length > MAX_ID || cps.some((c) => c === 0 || lineBreak(c))) throw new ListError("meta", void 0, "bad_lists_id");
  return id;
}
var publicSpans = (spans) => spans.map((s) => ({ start: s.start, end: s.end, label: s.label, source: s.source }));

// src/tokenizer.ts
var META = "\u2581";
var UNK_PENALTY = 10;
var WHITESPACE = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/;
function base64ToBytes(b64) {
  if (typeof atob === "function") {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  return new Uint8Array(globalThis.Buffer.from(b64, "base64"));
}
var CharsMap = class {
  trie;
  normalized;
  cache = /* @__PURE__ */ new Map();
  enc = new TextEncoder();
  dec = new TextDecoder();
  constructor(blob) {
    const view = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
    const trieSize = view.getUint32(0, true);
    this.trie = new Uint32Array(trieSize / 4);
    for (let i = 0; i < this.trie.length; i++) this.trie[i] = view.getUint32(4 + i * 4, true);
    this.normalized = blob.subarray(4 + trieSize);
  }
  /** Replacement for the shortest key that is a prefix of `chunk` (same as the Rust `spm_precompiled` crate), or null. */
  transform(chunk) {
    const hit = this.cache.get(chunk);
    if (hit !== void 0) return hit;
    const key = this.enc.encode(chunk);
    const t = this.trie;
    const offset = (u) => u >>> 10 << ((u & 1 << 9) >>> 6);
    let pos = offset(t[0]);
    let result = null;
    for (let i = 0; i < key.length; i++) {
      const c = key[i];
      pos ^= c;
      const u = t[pos];
      if ((u & 2147483903) >>> 0 !== c) break;
      pos ^= offset(u);
      if (u >>> 8 & 1) {
        const start = t[pos] & 2147483647;
        let end = start;
        while (end < this.normalized.length && this.normalized[end] !== 0) end++;
        result = this.dec.decode(this.normalized.subarray(start, end));
        break;
      }
    }
    if (this.cache.size < 5e4) this.cache.set(chunk, result);
    return result;
  }
};
var segmenter2 = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
function utf8Length(s) {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    n += c < 128 ? 1 : c < 2048 ? 2 : c < 65536 ? 3 : 4;
  }
  return n;
}
var Tokenizer = class {
  unkId;
  bosId;
  eosId;
  padId;
  vocabSize;
  scores;
  root = { next: /* @__PURE__ */ new Map(), id: -1 };
  unkScore;
  charsmap;
  specialRe;
  specialIds = /* @__PURE__ */ new Map();
  constructor(file) {
    if (file.format !== 1 || file.type !== "unigram") throw new Error("unsupported tokenizer file");
    const pieces = file.pieces.split("\n");
    const raw = base64ToBytes(file.scores);
    this.scores = new Float32Array(pieces.length);
    const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    for (let i = 0; i < pieces.length; i++) this.scores[i] = dv.getFloat32(i * 4, true);
    let min = Infinity;
    for (const s of this.scores) min = Math.min(min, s);
    this.unkScore = min - UNK_PENALTY;
    const special = new Set(file.special.map((t) => t.id));
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const alts = [...file.special].sort((a, b) => b.content.length - a.content.length).map((t) => (t.lstrip ? "\\s*" : "") + esc(t.content) + (t.rstrip ? "\\s*" : ""));
    this.specialRe = new RegExp(alts.join("|"), "g");
    for (const t of file.special) this.specialIds.set(t.content, t.id);
    pieces.forEach((p, id) => {
      if (special.has(id)) return;
      let node = this.root;
      for (const ch of p) {
        const c = ch.codePointAt(0);
        let n = node.next.get(c);
        if (!n) node.next.set(c, n = { next: /* @__PURE__ */ new Map(), id: -1 });
        node = n;
      }
      node.id = id;
    });
    this.unkId = file.unk_id;
    this.bosId = file.bos_id;
    this.eosId = file.eos_id;
    this.padId = file.pad_id;
    this.vocabSize = pieces.length;
    this.charsmap = new CharsMap(base64ToBytes(file.charsmap));
  }
  /** Normalized characters, each aligned to the range of the original text it came from. */
  normalize(text) {
    const out = [];
    const graphemes = segmenter2 ? Array.from(segmenter2.segment(text), (g) => ({ g: g.segment, i: g.index })) : (() => {
      const a = [];
      let i = 0;
      for (const ch of text) {
        a.push({ g: ch, i });
        i += ch.length;
      }
      return a;
    })();
    for (const { g, i } of graphemes) {
      const end = i + g.length;
      if (utf8Length(g) < 6) {
        const norm = this.charsmap.transform(g);
        if (norm !== null) {
          for (const ch of norm) out.push({ ch, s: i, e: end });
          continue;
        }
      }
      let j = i;
      for (const ch of g) {
        const norm = this.charsmap.transform(ch);
        if (norm === null) out.push({ ch, s: j, e: j + ch.length });
        else for (const n of norm) out.push({ ch: n, s: j, e: j + ch.length });
        j += ch.length;
      }
    }
    return out;
  }
  /** Words after WhitespaceSplit + Metaspace, each starting with "▁". */
  preTokenize(chars) {
    const words2 = [];
    let cur = [];
    const flush = () => {
      if (cur.length) words2.push(cur);
      cur = [];
    };
    for (const c of chars) {
      if (WHITESPACE.test(c.ch)) flush();
      else cur.push(c);
    }
    flush();
    const out = [];
    for (const w of words2) {
      const seq = w[0].ch === META ? w : [{ ch: META, s: w[0].s, e: w[0].e }, ...w];
      let piece = [];
      for (const c of seq) {
        if (c.ch === META && piece.length) {
          out.push(piece);
          piece = [];
        }
        piece.push(c);
      }
      if (piece.length) out.push(piece);
    }
    return out;
  }
  viterbi(word, ids, offsets) {
    const n = word.length;
    const cps = word.map((c) => c.ch.codePointAt(0));
    const bestScore = new Float64Array(n + 1).fill(-Infinity);
    const bestId = new Int32Array(n + 1).fill(-1);
    const bestStart = new Int32Array(n + 1).fill(-1);
    bestScore[0] = 0;
    for (let i = 0; i < n; i++) {
      if (bestStart[i] < 0 && i > 0) continue;
      const base = bestScore[i];
      let node = this.root;
      let single = false;
      for (let j = i; j < n; j++) {
        node = node.next.get(cps[j]);
        if (!node) break;
        if (node.id >= 0) {
          const cand = base + this.scores[node.id];
          if (bestStart[j + 1] < 0 || cand > bestScore[j + 1]) {
            bestScore[j + 1] = cand;
            bestId[j + 1] = node.id;
            bestStart[j + 1] = i;
          }
          if (j === i) single = true;
        }
      }
      if (!single) {
        const cand = base + this.unkScore;
        if (bestStart[i + 1] < 0 || cand > bestScore[i + 1]) {
          bestScore[i + 1] = cand;
          bestId[i + 1] = this.unkId;
          bestStart[i + 1] = i;
        }
      }
    }
    const toks = [];
    for (let e = n; e > 0; e = bestStart[e]) toks.push([bestId[e], bestStart[e], e]);
    toks.reverse();
    let prevUnk = false;
    for (const [id, a, b] of toks) {
      let s = Infinity;
      let e = -Infinity;
      for (let k = a; k < b; k++) {
        s = Math.min(s, word[k].s);
        e = Math.max(e, word[k].e);
      }
      if (id === this.unkId && prevUnk) {
        const last = offsets[offsets.length - 1];
        last[0] = Math.min(last[0], s);
        last[1] = Math.max(last[1], e);
      } else {
        ids.push(id);
        offsets.push([s, e]);
      }
      prevUnk = id === this.unkId;
    }
  }
  /** Token ids and original-text offsets, without <s> and </s>. */
  encode(text) {
    const ids = [];
    const offsets = [];
    let last = 0;
    const run = (a, b) => {
      if (b <= a) return;
      for (const word of this.preTokenize(this.normalize(text.slice(a, b)))) {
        for (const c of word) {
          c.s += a;
          c.e += a;
        }
        this.viterbi(word, ids, offsets);
      }
    };
    for (const m of text.matchAll(this.specialRe)) {
      run(last, m.index);
      ids.push(this.specialIds.get(m[0].trim()));
      offsets.push([m.index, m.index + m[0].length]);
      last = m.index + m[0].length;
    }
    run(last, text.length);
    return { ids, offsets };
  }
};

// src/vault.ts
var family2 = (l) => l.replace(/_L2$/, "");
var TAG = /\[([A-Z][A-Z0-9_]{0,31}_[0-9]{1,12})\]/g;
var TAG_PREFIX = /\[[A-Z0-9_]*$/;
var MAX_FAMILY = 32;
var MAX_TAG = MAX_FAMILY + 15;
var MAX_NUMBER = 999999999999;
var RESERVE_AHEAD = 1e6;
var nextFamily = (family4) => {
  if (family4.length < MAX_FAMILY) return `${family4}_`;
  for (let i = family4.length - 1; i > 0; i--) if (family4[i] !== "_") return `${family4.slice(0, i)}_${family4.slice(i + 1)}`;
  return String.fromCharCode(family4[0] < "Z" ? family4.charCodeAt(0) + 1 : 65) + family4.slice(1);
};
var FAMILY_STEPS = 56;
var ESCAPED_BRACKET = "\uFF3B";
function escapeTags(text) {
  return text.includes("[") ? text.replace(TAG, (t) => ESCAPED_BRACKET + t.slice(1)) : text;
}
function vaultTags(text) {
  return Array.from(text.matchAll(TAG), (m) => m[0]);
}
var NO_SPACE = [
  [3585, 3642],
  [3648, 3662],
  // Thai
  [3713, 3791],
  // Lao
  [4096, 4159],
  [4176, 4239],
  [4250, 4253],
  [43488, 43503],
  [43514, 43518],
  [43616, 43647],
  // Myanmar
  [6016, 6099],
  [6103, 6103],
  [6108, 6109],
  [6624, 6655],
  // Khmer
  [6688, 6750],
  [6752, 6780],
  [6783, 6783],
  [6823, 6823],
  // Tai Tham
  [6912, 6988],
  // Balinese
  [43392, 43456],
  [43471, 43471],
  // Javanese
  [11904, 12255],
  [12293, 12293],
  [12295, 12295],
  [12321, 12329],
  [12344, 12347],
  // Han radicals, marks
  [12353, 12438],
  [12445, 12447],
  // Hiragana
  [12449, 12538],
  [12541, 12543],
  [12784, 12799],
  [65382, 65391],
  [65393, 65437],
  // Katakana
  [110592, 110959],
  // kana supplement and extensions
  [13312, 19903],
  [19968, 40959],
  [63744, 64255],
  [131072, 210047]
  // Han, to Extension J
];
var NO_SPACE_MARKS = [
  [3633, 3633],
  [3636, 3642],
  [3655, 3662],
  // Thai
  [3761, 3761],
  [3764, 3772],
  [3784, 3790],
  // Lao
  [4139, 4158],
  [4182, 4185],
  [4190, 4192],
  [4194, 4196],
  [4199, 4205],
  [4209, 4212],
  [4226, 4237],
  [4239, 4239],
  [4250, 4253],
  [43493, 43493],
  [43643, 43645],
  // Myanmar
  [6068, 6099],
  [6109, 6109],
  // Khmer
  [6741, 6750],
  [6752, 6780],
  [6783, 6783],
  // Tai Tham
  [6912, 6916],
  [6964, 6980],
  // Balinese
  [43392, 43395],
  [43443, 43456]
  // Javanese
];
var HANGUL = [[4352, 4607], [12593, 12686], [43360, 43391], [44032, 55203], [55216, 55295], [65440, 65500]];
var inRanges = (r) => (c) => {
  const cp = c.codePointAt(0);
  return r.some(([a, b]) => cp >= a && cp <= b);
};
var noSpace = inRanges(NO_SPACE);
var noSpaceMark = inRanges(NO_SPACE_MARKS);
var hangul = inRanges(HANGUL);
var WORD = /^[\p{L}\p{N}\p{M}_]$/u;
var isWord = (c) => WORD.test(c);
var NUMBER_CHAR = /^\p{N}$/u;
var isNumber = (c) => NUMBER_CHAR.test(c);
var firstChar = (s) => String.fromCodePoint(s.codePointAt(0));
var lastChar = (s) => Array.from(s.slice(-2)).pop();
var charBefore = (text, i) => i <= 0 ? "" : Array.from(text.slice(Math.max(0, i - 2), i)).pop();
var charAt = (text, i) => i >= text.length ? "" : firstChar(text.slice(i));
var syllable = (c) => {
  const cp = c.codePointAt(0);
  return cp >= 44032 && cp <= 55203;
};
var findable = (v) => {
  const chars = Array.from(v);
  return chars.length >= 3 || chars.length === 2 && (chars.some(noSpace) || chars.every(syllable));
};
var EDGE_SPACE = /* @__PURE__ */ new Set([
  9,
  10,
  11,
  12,
  13,
  32,
  133,
  160,
  5760,
  8192,
  8193,
  8194,
  8195,
  8196,
  8197,
  8198,
  8199,
  8200,
  8201,
  8202,
  8232,
  8233,
  8239,
  8287,
  12288
]);
var EDGE_STOP = /* @__PURE__ */ new Set([46, 44, 59, 58, 33, 63, 8230, 12289, 12290, 65281, 65292, 65294, 65306, 65307, 65311]);
var DOT = 46;
var BRACKETS = [
  [40, 41],
  [91, 93],
  [123, 125],
  [60, 62],
  [8220, 8221],
  [8216, 8217],
  [171, 187],
  [12300, 12301],
  [12302, 12303],
  [65288, 65289],
  [65339, 65341],
  [65371, 65373],
  [12296, 12297],
  [12298, 12299],
  [12304, 12305],
  [65308, 65310],
  [12308, 12309]
];
var CLOSER = new Map(BRACKETS);
var OPENER = new Map(BRACKETS.map(([o, c]) => [c, o]));
var EDGE_QUOTE = /* @__PURE__ */ new Set([34, 39, 96]);
var SMALL_B = 98;
var STAMP = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[Tt][0-9]/;
function valueEdges(text, start, end, label = "") {
  const partner = new Int32Array(end - start).fill(-1);
  const open = /* @__PURE__ */ new Map();
  const quotes = /* @__PURE__ */ new Map();
  for (let i = start; i < end; i++) {
    const c = text.charCodeAt(i);
    if (CLOSER.has(c)) {
      let stack = open.get(c);
      if (!stack) open.set(c, stack = []);
      stack.push(i);
    } else if (OPENER.has(c)) {
      const j = open.get(OPENER.get(c))?.pop();
      if (j !== void 0) {
        partner[i - start] = j;
        partner[j - start] = i;
      }
    } else if (EDGE_QUOTE.has(c)) quotes.set(c, (quotes.get(c) ?? 0) + 1);
  }
  let a = start;
  let b = end;
  while (a < b && EDGE_SPACE.has(text.charCodeAt(b - 1))) b--;
  while (a < b && EDGE_SPACE.has(text.charCodeAt(a))) a++;
  const [ws, we] = [a, b];
  const secret = label === "SECRET";
  while (a < b && !secret) {
    const last = text.charCodeAt(b - 1);
    if (EDGE_SPACE.has(last) || EDGE_STOP.has(last) && !(last === DOT && label === "ORG") || CLOSER.has(last) || // a bracket that opens at the end
    OPENER.has(last) && partner[b - 1 - start] < a || // one that closes what the span does not open
    EDGE_QUOTE.has(last) && quotes.get(last) === 1) {
      if (EDGE_QUOTE.has(last)) quotes.set(last, 0);
      b--;
      continue;
    }
    const first = text.charCodeAt(a);
    if (EDGE_SPACE.has(first) || EDGE_STOP.has(first) && first !== DOT || OPENER.has(first) || // a bracket that closes at the start
    CLOSER.has(first) && !(partner[a - start] >= 0 && partner[a - start] < b) || // one that opens what the span does not close
    EDGE_QUOTE.has(first) && quotes.get(first) === 1) {
      if (EDGE_QUOTE.has(first)) quotes.set(first, 0);
      a++;
      continue;
    }
    if (b - a >= 2 && (CLOSER.has(first) && partner[a - start] === b - 1 || EDGE_QUOTE.has(first) && last === first && quotes.get(first) === 2)) {
      if (EDGE_QUOTE.has(first)) quotes.set(first, 0);
      a++;
      b--;
      continue;
    }
    const q = text.charCodeAt(a + 1);
    if (first === SMALL_B && b - a >= 2 && EDGE_QUOTE.has(q) && !isWord(charBefore(text, a))) {
      quotes.set(q, (quotes.get(q) ?? 1) - 1);
      a += 2;
      continue;
    }
    break;
  }
  if (label === "DATE_OF_BIRTH" && b - a > 11 && STAMP.test(text.slice(a, a + 12))) b = a + 10;
  if (a >= b) return void 0;
  if (a === ws && b === we) return [a, b];
  return findable(text.slice(a, b)) ? [a, b] : [ws, we];
}
function valueSpans(text, spans) {
  let out;
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    const edges = s.source === "block" || s.source === "vault" || !(0 <= s.start && s.start < s.end && s.end <= text.length) ? [s.start, s.end] : valueEdges(text, s.start, s.end, s.label);
    if (edges && edges[0] === s.start && edges[1] === s.end) {
      out?.push(s);
      continue;
    }
    out ??= spans.slice(0, i);
    if (edges) out.push({ ...s, start: edges[0], end: edges[1] });
  }
  return out ?? spans;
}
var JOINS = /^[\p{M}\u1160-\u11ff\ud7b0-\ud7ff]$/u;
var extendsBefore = (cp) => JOINS.test(String.fromCodePoint(cp)) || cp === 8204 || cp === 8205 || cp === 65438 || cp === 65439 || cp >= 127995 && cp <= 127999 || cp >= 917536 && cp <= 917631;
var widen = (text, end) => {
  while (end < text.length) {
    const cp = text.codePointAt(end);
    if (!extendsBefore(cp)) break;
    end += cp > 65535 ? 2 : 1;
  }
  return end;
};
var KO_TAIL = [
  "\uAC00",
  "\uAC19\uC774",
  "\uACE0",
  "\uACFC",
  "\uAE4C\uC9C0",
  "\uAED8",
  "\uAED8\uC11C",
  "\uB098",
  "\uB098\uB9C8",
  "\uB124",
  "\uB294",
  "\uB2C8\uAE4C",
  "\uB2D8",
  "\uB2E4",
  "\uB300\uB85C",
  "\uB354\uB7EC",
  "\uB3C4",
  "\uB4E0",
  "\uB4E0\uC9C0",
  "\uB77C\uACE0",
  "\uB77C\uB294",
  "\uB77C\uB3C4",
  "\uB77C\uC11C",
  "\uB791",
  "\uB85C",
  "\uB85C\uC11C",
  "\uB85C\uC368",
  "\uB97C",
  "\uB9C8\uB2E4",
  "\uB9C8\uC800",
  "\uB9CC",
  "\uB9CC\uD07C",
  "\uBA70",
  "\uBC16\uC5D0",
  "\uBCF4\uB2E4",
  "\uBD80\uD130",
  "\uC528",
  "\uC544",
  "\uC57C",
  "\uC5B4",
  "\uC5C8",
  "\uC5D0",
  "\uC5D0\uAC8C",
  "\uC5D0\uAC8C\uC11C",
  "\uC5D0\uC11C",
  "\uC5EC",
  "\uC600",
  "\uC608\uC694",
  "\uC640",
  "\uC694",
  "\uC73C\uB85C",
  "\uC73C\uB85C\uC11C",
  "\uC73C\uB85C\uC368",
  "\uC740",
  "\uC744",
  "\uC758",
  "\uC774",
  "\uC774\uBA74",
  "\uC778",
  "\uC778\uB370",
  "\uC785\uB2C8\uB2E4",
  "\uC870\uCC28",
  "\uC8E0",
  "\uC9C0",
  "\uC9C0\uB9CC",
  "\uCC98\uB7FC",
  "\uD55C\uD14C",
  "\uD55C\uD14C\uC11C"
];
var KO_TAIL_MAX = 8;
var koTail = (text, at2) => {
  let end = at2;
  while (end < text.length && end - at2 <= KO_TAIL_MAX && syllable(text[end])) end++;
  const run = text.slice(at2, end);
  if (run.length > KO_TAIL_MAX) return false;
  const ok = new Array(run.length + 1).fill(false);
  ok[run.length] = true;
  for (let i = run.length - 1; i >= 0; i--) ok[i] = KO_TAIL.some((p) => run.startsWith(p, i) && ok[i + p.length]);
  return ok[0];
};
var GREEK_BARE = [
  [902, 902, 913],
  [904, 904, 917],
  [905, 905, 919],
  [906, 906, 921],
  [908, 908, 927],
  [910, 910, 933],
  [911, 911, 937],
  [979, 979, 978],
  [7944, 7951, 913],
  [7960, 7965, 917],
  [7976, 7983, 919],
  [7992, 7999, 921],
  [8008, 8013, 927],
  [8025, 8025, 933],
  [8027, 8027, 933],
  [8029, 8029, 933],
  [8031, 8031, 933],
  [8040, 8047, 937],
  [8122, 8123, 913],
  [8136, 8137, 917],
  [8138, 8139, 919],
  [8154, 8155, 921],
  [8170, 8171, 933],
  [8172, 8172, 929],
  [8184, 8185, 927],
  [8186, 8187, 937]
];
var GREEK_DROP = /* @__PURE__ */ new Set([768, 769, 787, 788, 834, 835]);
var greek = (cp) => cp >= 880 && cp <= 1023 || cp >= 7936 && cp <= 8191;
function greekCapitals(up) {
  const cps = Array.from(up, (c) => c.codePointAt(0));
  if (!cps.some(greek)) return void 0;
  const out = [];
  let afterGreek = false;
  for (let cp of cps) {
    if (cp >= 768 && cp <= 879) {
      if (afterGreek) {
        if (GREEK_DROP.has(cp)) continue;
        if (cp === 836) cp = 776;
        const last = out[out.length - 1];
        if (cp === 776 && (last === 921 || last === 933)) {
          out[out.length - 1] = last === 921 ? 938 : 939;
          continue;
        }
      }
      out.push(cp);
      continue;
    }
    afterGreek = greek(cp);
    out.push(GREEK_BARE.find(([a, b]) => cp >= a && cp <= b)?.[2] ?? cp);
  }
  return out.map((cp) => String.fromCodePoint(cp)).join("");
}
var WIDE = /[\uff01-\uff5e\u3000]/;
var WIDE_ALL = /[\uff01-\uff5e\u3000]/g;
var narrow = (s) => s.replace(WIDE_ALL, (c) => c === "\u3000" ? " " : String.fromCharCode(c.charCodeAt(0) - 65248));
var narrowed = (text) => WIDE.test(text) ? narrow(text) : text;
function vaultReading(text) {
  if (!WIDE.test(text) && text.normalize("NFC") === text) return { text };
  let out = "";
  const map = [];
  let i = 0;
  const step = (at2) => text.codePointAt(at2) > 65535 ? 2 : 1;
  while (i < text.length) {
    let j = i + step(i);
    while (j < text.length && JOINS.test(String.fromCodePoint(text.codePointAt(j)))) j += step(j);
    const piece = narrow(text.slice(i, j));
    const read = piece.normalize("NFC");
    for (let k = 0; k < read.length; k++) map.push(read === piece ? i + k : i);
    out += read;
    i = j;
  }
  map.push(text.length);
  return { text: out, map: Int32Array.from(map) };
}
var endIn = (map, i) => {
  if (i <= 0 || i >= map.length - 1 || map[i] !== map[i - 1]) return map[i];
  let lo = i + 1;
  let hi = map.length - 1;
  while (lo < hi) {
    const mid = lo + hi >>> 1;
    if (map[mid] > map[i]) hi = mid;
    else lo = mid + 1;
  }
  return map[lo];
};
var asciiLower = (s) => s.replace(/[A-Z]+/g, (m) => m.toLowerCase());
var twoWords = (v) => v.split(new RegExp(SPACE)).filter((w) => Array.from(w).some(isWord)).length >= 2;
var caselessPart = (label, v) => {
  if (label === "EMAIL" || label === "USERNAME" || twoWords(v)) return v.length;
  if (label !== "URL") return 0;
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//.exec(v);
  const host = scheme ? scheme[0].length : 0;
  const stop = v.slice(host).search(/[/?#]/);
  return stop < 0 ? v.length : host + stop;
};
var SMALL_I = "i";
var CAPITAL_I_DOT = String.fromCharCode(304);
var allAscii = (s) => {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) return false;
  return true;
};
var firstWide = (s) => {
  for (const c of s) if (c.charCodeAt(0) > 127) return c;
  return "";
};
var SHARP_S = String.fromCharCode(223);
var CAPITAL_SHARP_S = String.fromCharCode(7838);
var capitals = (read) => {
  const up = vaultReading(read.toUpperCase()).text;
  const spellings = [up];
  const bare = greekCapitals(up);
  if (bare !== void 0) spellings.push(vaultReading(bare).text);
  if (read.includes(SMALL_I)) spellings.push(vaultReading(read.split(SMALL_I).join(CAPITAL_I_DOT).toUpperCase()).text);
  if (read.includes(SHARP_S)) spellings.push(vaultReading(read.split(SHARP_S).join(CAPITAL_SHARP_S).toUpperCase()).text);
  return spellings.filter((x, i) => x !== read && spellings.indexOf(x) === i);
};
var knownOf = (e) => {
  const read = vaultReading(e.value).text;
  const caseless = caselessPart(e.label, read);
  const lower = caseless > 0 ? asciiLower(read) : "";
  const uppers = capitals(read);
  const covered = (u) => caseless === read.length && u.length === read.length && asciiLower(u) === lower;
  const scan = uppers.filter((u) => !covered(u)).map((u) => ({ text: u, need: firstWide(u) }));
  return { entry: e, read, caseless, lower, uppers, scan, findable: findable(read) };
};
var sameAs = (k, s) => s === k.read || k.uppers.includes(s) || k.caseless > 0 && s.length === k.read.length && asciiLower(s.slice(0, k.caseless)) === k.lower.slice(0, k.caseless) && s.slice(k.caseless) === k.read.slice(k.caseless);
var SPACE = "[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
var SPACES = new RegExp(`${SPACE}+`, "g");
var SPACE_AT_END = new RegExp(`^${SPACE}|${SPACE}$`);
var LINE_BREAK = /[\n\r\u0085\u2028\u2029]/;
var linesOf = (value) => {
  if (value.search(SPACES) < 0 || SPACE_AT_END.test(value)) return [];
  const out = [];
  let line = "";
  let last = 0;
  for (const m of value.matchAll(SPACES)) {
    const comma = value[m.index - 1] === "," && m.index - 1 >= last;
    line += value.slice(last, comma ? m.index - 1 : m.index);
    if (comma || LINE_BREAK.test(m[0])) {
      out.push(line);
      line = "";
    } else line += " ";
    last = m.index + m[0].length;
  }
  out.push(line + value.slice(last));
  return out.includes("") ? [] : out;
};
var SHORT_NEEDLE = 32;
var periodOf = (p) => {
  const fail = new Int32Array(p.length);
  let k = 0;
  for (let j = 1; j < p.length; j++) {
    const c = p.charCodeAt(j);
    while (k > 0 && c !== p.charCodeAt(k)) k = fail[k - 1];
    if (c === p.charCodeAt(k)) k++;
    fail[j] = k;
  }
  return p.length - k;
};
var occurrences = (s, p, first) => {
  const out = [];
  let i = first ?? (p === "" ? -1 : s.indexOf(p));
  if (i < 0) return out;
  const m = p.length;
  if (m <= SHORT_NEEDLE) {
    for (; i >= 0; i = s.indexOf(p, i + 1)) out.push(i);
    return out;
  }
  const q = periodOf(p);
  const tail = p.slice(m - q);
  const skip = Math.max(q, m - q + 1);
  while (i >= 0) {
    out.push(i);
    while (s.startsWith(tail, i + m)) {
      i += q;
      out.push(i);
    }
    i = s.indexOf(p, i + skip);
  }
  return out;
};
var followedBy = (at2, s, offset, p) => {
  if (p.length <= SHORT_NEEDLE) return at2.filter((a) => s.startsWith(p, a + offset));
  if (at2.length === 0) return at2;
  const starts = occurrences(s, p);
  let j = 0;
  return at2.filter((a) => {
    while (j < starts.length && starts[j] < a + offset) j++;
    return j < starts.length && starts[j] === a + offset;
  });
};
var linesAt = (plain, lines, from) => {
  if (!plain.startsWith(lines[0], from)) return -1;
  let end = from + lines[0].length;
  for (let k = 1; end >= 0 && k < lines.length; k++) {
    const next = plain.startsWith(", ", end) ? end + 2 : plain[end] === " " ? end + 1 : -1;
    end = next >= 0 && plain.startsWith(lines[k], next) ? next + lines[k].length : -1;
  }
  return end;
};
var commaless = (plain) => plain.split(", ").join(" ");
var below = (sorted, x) => {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};
var Hay = class {
  constructor(text) {
    this.text = text;
  }
  text;
  starts = /* @__PURE__ */ new Map();
  joined;
  lineAt(line, at2) {
    if (line.length <= SHORT_NEEDLE) return this.text.startsWith(line, at2);
    let starts = this.starts.get(line);
    if (!starts) this.starts.set(line, starts = new Set(occurrences(this.text, line)));
    return starts.has(at2);
  }
  /** [start, end] of every place where `lines` stand one after another in the text, as `linesAt` reads them (between two
   *  lines a space, or a comma and a space), in time linear in the text and the lines. Where no line ends with a comma,
   *  each line stands where the lines joined by " " do in the text with every ", " as " ", unless a space inside a line
   *  was a comma and a space there: only the spaces between lines may be either. A long value that repeats itself is
   *  then found in one pass, and only a place whose part of the text has a comma and a space looks at them. `first`:
   *  where the first line first starts in the text. */
  places(lines, first) {
    const text = this.text;
    const out = [];
    if (lines.length === 1) {
      for (const i of occurrences(text, lines[0], first)) out.push([i, i + lines[0].length]);
      return out;
    }
    if (lines.some((line) => line.endsWith(","))) {
      for (const i of occurrences(text, lines[0], first)) {
        let end = i + lines[0].length;
        for (let k = 1; end >= 0 && k < lines.length; k++) {
          const next = text.startsWith(", ", end) ? end + 2 : text[end] === " " ? end + 1 : -1;
          end = next >= 0 && this.lineAt(lines[k], next) ? next + lines[k].length : -1;
        }
        if (end >= 0) out.push([i, end]);
      }
      return out;
    }
    if (!this.joined) {
      const parts = text.split(", ");
      const commas2 = [];
      let at3 = -1;
      for (let k = 0; k < parts.length - 1; k++) commas2.push(at3 += parts[k].length + 1);
      this.joined = { text: parts.join(" "), commas: commas2 };
    }
    const { text: joined, commas } = this.joined;
    const value = lines.join(" ");
    const between = /* @__PURE__ */ new Set();
    let at2 = -1;
    for (let k = 0; k < lines.length - 1; k++) between.add(at2 += lines[k].length + 1);
    const m = value.length;
    for (const j of occurrences(joined, value)) {
      const lo = below(commas, j);
      const hi = below(commas, j + m);
      let ok = true;
      for (let k = lo; ok && k < hi; k++) ok = between.has(commas[k] - j);
      if (ok) out.push([j + lo, j + m + hi]);
    }
    return out;
  }
};
var spaceReading = (text) => {
  let out = "";
  const map = new Int32Array(text.length + 1);
  let n = 0;
  let from = 0;
  for (const m of text.matchAll(SPACES)) {
    if (m[0] === " ") continue;
    for (let i = from; i <= m.index; i++) map[n++] = i;
    out += `${text.slice(from, m.index)} `;
    from = m.index + m[0].length;
  }
  if (from === 0) return { text };
  for (let i = from; i <= text.length; i++) map[n++] = i;
  return { text: out + text.slice(from), map: map.subarray(0, n) };
};
var NUMBER_ONLY = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
var NUMBERS = /\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
var SIGNED_NUMBER = /^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
var ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
var DATE_CALL = /(?:date|datetime)\([ \t]*(\d{4}),[ \t]*(\d{1,2}),[ \t]*(\d{1,2})(?=[ \t]*[,)])/g;
var isDigit2 = (c) => c.length === 1 && c >= "0" && c <= "9";
function atEdges(text, start, end, v, stamp = false) {
  const before2 = charBefore(text, start);
  const after = charAt(text, end);
  const first = firstChar(v);
  const last = lastChar(v);
  const okBefore = before2 === "" || !isWord(before2) || !isWord(first) || noSpace(first) || noSpace(before2) || hangul(before2) !== hangul(first);
  const markAfter = noSpace(last) && noSpaceMark(after);
  const twoSyllables = after !== "" && syllable(after) && v.length === 2 && syllable(first) && syllable(last);
  const okAfter = twoSyllables ? koTail(text, end) : after === "" || !isWord(after) || !isWord(last) || !markAfter && (noSpace(last) || noSpace(after)) || hangul(after) || hangul(last) || stamp && (after === "T" || after === "t") && isDigit2(charAt(text, end + 1)) && ISO_DATE.test(v);
  return okBefore && okAfter && !joinedToNumber(text, start, end, v);
}
function joinedToNumber(text, start, end, v) {
  const first = firstChar(v);
  const last = lastChar(v);
  const before2 = charBefore(text, start);
  const second = charBefore(text, start - before2.length);
  const third = charBefore(text, start - before2.length - second.length);
  const after = charAt(text, end);
  const sign = (c) => c === "+" || c === "-";
  const exponent = (c) => c === "e" || c === "E";
  const number = SIGNED_NUMBER.test(v);
  const exponentBefore = number && sign(before2) && exponent(second) && isNumber(third);
  const joinedBefore = isNumber(first) && (before2 === "." && isNumber(second) || exponentBefore) || number && sign(first) && isNumber(charAt(v, first.length)) && exponent(before2) && isNumber(second);
  const joinedAfter = isNumber(last) && after === "." && isNumber(charAt(text, end + after.length));
  return joinedBefore || joinedAfter;
}
var INTERNAL = /* @__PURE__ */ new WeakMap();
function tagFound(vault, label, value) {
  const inside = INTERNAL.get(vault);
  return inside ? inside.same(value)?.tag ?? inside.learn(label, value) : vault.tag(label, value);
}
function vaultReach(vault) {
  const longest = INTERNAL.get(vault)?.longest();
  return longest === void 0 ? void 0 : longest + 16;
}
var isRecord = (v) => {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
};
var copy = (v) => v === null || typeof v !== "object" ? v === void 0 ? null : v : JSON.parse(JSON.stringify(v));
var mapStrings = (value, f) => {
  if (typeof value === "string") return f(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, f));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, f)]));
  return value;
};
function applyVault(text, spans, vault, keep) {
  const kept = [];
  if (keep && keep.size > 0) {
    for (const m of text.matchAll(TAG)) if (keep.has(m[0])) kept.push([m.index, m.index + m[0].length]);
  }
  const gap = (t) => t.includes("[") ? t.replace(TAG, (m) => keep?.has(m) ? m : ESCAPED_BRACKET + m.slice(1)) : t;
  const tags = [];
  let out = "";
  let last = 0;
  const piece = (start, end, label) => {
    if (start >= end || start < last) return;
    const original = text.slice(start, end);
    out += gap(text.slice(last, start));
    if (original.trim() === "") out += original;
    else {
      const tag = tagFound(vault, label, original);
      tags.push(tag);
      out += tag;
    }
    last = end;
  };
  let k = 0;
  for (const s of spans) {
    let start = s.start;
    while (k < kept.length && kept[k][1] <= start) k++;
    for (let j = k; j < kept.length && kept[j][0] < s.end; j++) {
      piece(start, kept[j][0], s.label);
      start = Math.max(start, kept[j][1]);
    }
    piece(start, s.end, s.label);
  }
  return { text: out + gap(text.slice(last)), tags };
}
var NUMBER = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
function jsonTokens(text) {
  try {
    JSON.parse(text);
  } catch {
    return void 0;
  }
  const out = [];
  let key;
  const under = [];
  const inside = [];
  let objects = 0;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === "{" || c === "[") {
      under.push(key);
      inside.push(c === "{" ? ++objects : 0);
      if (c === "{") key = void 0;
      i++;
    } else if (c === "}" || c === "]") {
      key = under.pop();
      inside.pop();
      i++;
    } else if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      let k = j + 1;
      while (k < text.length && (text[k] === " " || text[k] === "	" || text[k] === "\n" || text[k] === "\r")) k++;
      const value = JSON.parse(text.slice(i, j + 1));
      if (text[k] === ":") {
        out.push({ kind: "key", start: i, end: j + 1, value, scope: inside[inside.length - 1] });
        key = value;
      } else out.push({ kind: "string", start: i, end: j + 1, value, key });
      i = j + 1;
    } else if (c === "-" || c >= "0" && c <= "9") {
      NUMBER.lastIndex = i;
      const m = NUMBER.exec(text);
      const end = m ? i + m[0].length : i + 1;
      if (m) out.push({ kind: "number", start: i, end, value: m[0], key });
      i = end;
    } else i++;
  }
  return out;
}
function jsonStringValues(text) {
  return jsonTokens(text)?.filter((t) => t.kind === "string");
}
var HEX4 = /^[0-9a-fA-F]{4}$/;
var SHORT = /* @__PURE__ */ new Map([["n", "\n"], ["r", "\r"], ["t", "	"], ["b", "\b"], ["f", "\f"], ['"', '"'], ["/", "/"], ["'", "'"]]);
var escapeAt = (text, end, short) => {
  const c = text[end];
  if (c === "u") return HEX4.test(text.slice(end + 1, end + 5)) ? [String.fromCharCode(parseInt(text.slice(end + 1, end + 5), 16)), 5] : void 0;
  const d = short && c !== void 0 ? SHORT.get(c) : void 0;
  return d === void 0 ? void 0 : [d, 1];
};
var HEX2 = /^[0-9a-fA-F]{2}$/;
var HEX8 = /^[0-9a-fA-F]{8}$/;
var pyEscapeAt = (text, end) => {
  if (text[end] === "U") {
    const h = text.slice(end + 1, end + 9);
    const code2 = HEX8.test(h) ? parseInt(h, 16) : -1;
    return code2 >= 0 && code2 <= 1114111 && !(code2 >= 55296 && code2 <= 57343) ? [String.fromCodePoint(code2), 9] : void 0;
  }
  const byteAt = (i) => text[i - 1] === "\\" && text[i] === "x" && HEX2.test(text.slice(i + 1, i + 3)) ? parseInt(text.slice(i + 1, i + 3), 16) : -1;
  const first = byteAt(end);
  if (first < 0) return void 0;
  const more = first < 128 ? 0 : first >= 194 && first <= 223 ? 1 : first >= 224 && first <= 239 ? 2 : first >= 240 && first <= 244 ? 3 : -1;
  let code = more > 0 ? first & 63 >> more : -1;
  let stop = end + 3;
  for (let k = 0; code >= 0 && k < more; k++, stop += 4) {
    const next = text[stop] === "\\" && text[stop + 2] !== void 0 ? byteAt(stop + 1) : -1;
    code = next >= 0 && (next & 192) === 128 ? code << 6 | next & 63 : -1;
  }
  const least = [0, 128, 2048, 65536][more] ?? 0;
  if (more > 0 && code >= least && code <= 1114111 && !(code >= 55296 && code <= 57343)) return [String.fromCodePoint(code), stop - end];
  return [String.fromCharCode(first), 3];
};
function readEscapes(text, short, whole, py = false) {
  let out = "";
  const map = new Int32Array(text.length + 1);
  let n = 0;
  let from = 0;
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "\\") {
      map[n++] = i++;
      continue;
    }
    let end = i + 1;
    while (end < text.length && text[end] === "\\") end++;
    const u = escapeAt(text, end, short);
    const p = u === void 0 && py && end - i & 1 ? pyEscapeAt(text, end) : void 0;
    const d = u ?? p;
    const stay = d === void 0 ? end - i : p ? end - i - 1 : whole ? 0 : end - i - (end - i & -(end - i));
    for (let k = 0; k < stay; k++) map[n++] = i + k;
    if (d === void 0) {
      i = end;
      continue;
    }
    out += text.slice(from, i + stay) + d[0];
    for (let k = 0; k < d[0].length; k++) map[n++] = i + stay;
    i = from = end + d[1];
  }
  if (from === 0) return void 0;
  map[n++] = text.length;
  return { text: out + text.slice(from), map: map.subarray(0, n) };
}
function unescapeOnce(text, py = false) {
  let out = "";
  const map = new Int32Array(text.length + 1);
  let n = 0;
  let from = 0;
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "\\") {
      map[n++] = i++;
      continue;
    }
    let end = i + 1;
    while (end < text.length && text[end] === "\\") end++;
    const pairs = end - i >> 1;
    const d = end - i & 1 ? (py ? pyEscapeAt(text, end) : void 0) ?? escapeAt(text, end, true) : void 0;
    if (pairs === 0 && d === void 0) {
      map[n++] = i++;
      continue;
    }
    out += text.slice(from, i) + "\\".repeat(pairs);
    for (let k = 0; k < pairs; k++) map[n++] = i + 2 * k;
    if (d !== void 0) {
      out += d[0];
      for (let k = 0; k < d[0].length; k++) map[n++] = end - 1;
      i = from = end + d[1];
    } else i = from = i + 2 * pairs;
  }
  if (from === 0) return void 0;
  map[n++] = text.length;
  return { text: out + text.slice(from), map: map.subarray(0, n) };
}
function percentReading(text, plus) {
  const hex = (i2) => {
    const c = text.charCodeAt(i2);
    return c >= 48 && c <= 57 || c >= 65 && c <= 70 || c >= 97 && c <= 102;
  };
  const byteAt = (i2) => text[i2] === "%" && hex(i2 + 1) && hex(i2 + 2) ? parseInt(text.slice(i2 + 1, i2 + 3), 16) : -1;
  let out = "";
  const map = new Int32Array(text.length + 1);
  let n = 0;
  let from = 0;
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    let read;
    let end = i + 1;
    if (c === "+" && plus) read = " ";
    else if (c === "%") {
      const first = byteAt(i);
      const more = first < 0 ? -1 : first < 128 ? 0 : first >= 194 && first <= 223 ? 1 : first >= 224 && first <= 239 ? 2 : first >= 240 && first <= 244 ? 3 : -1;
      let code = more === 0 ? first : more > 0 ? first & 63 >> more : -1;
      end = i + 3;
      for (let k = 0; code >= 0 && k < more; k++, end += 3) {
        const next = byteAt(end);
        code = next >= 0 && (next & 192) === 128 ? code << 6 | next & 63 : -1;
      }
      const least = [0, 128, 2048, 65536][more] ?? 0;
      if (code >= least && code <= 1114111 && !(code >= 55296 && code <= 57343)) read = String.fromCodePoint(code);
    }
    if (read === void 0) {
      map[n++] = i++;
      continue;
    }
    out += text.slice(from, i) + read;
    for (let k = 0; k < read.length; k++) map[n++] = i;
    i = from = end;
  }
  if (from === 0) return void 0;
  map[n++] = text.length;
  return { text: out + text.slice(from), map: map.subarray(0, n) };
}
var MAX_DEPTH = 4;
var ESCAPE_REACH = 16;
var PART_LENGTH = 4096;
var SIGNS = /[\\%+]+/g;
var SIGN = /[\\%+]/;
function changedParts(text) {
  const out = [];
  for (const m of text.matchAll(SIGNS)) {
    const end = Math.min(text.length, m.index + m[0].length + (m[0].includes("\\") || m[0].includes("%") ? ESCAPE_REACH : 0));
    const last = out[out.length - 1];
    if (last && m.index <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([m.index, end]);
  }
  return out;
}
function unchangedLength(text) {
  const t = WIDE.test(text) ? narrow(text) : text;
  let n = 0;
  let from = 0;
  for (const [a, b] of [...changedParts(t), [t.length, t.length]]) {
    for (let i = from; i < a; i++) if (!isSpaceCode(t.charCodeAt(i))) n++;
    from = b;
  }
  return n;
}
var SPACE_ONE = new RegExp(SPACE);
var SPACE_CODES = Uint8Array.from({ length: 12289 }, (_, c) => SPACE_ONE.test(String.fromCharCode(c)) ? 1 : 0);
var isSpaceCode = (c) => c < SPACE_CODES.length && SPACE_CODES[c] === 1;
function stepOver(text, at2, n, back) {
  let i = at2;
  for (let k = 0; k < n; k++) {
    if (back ? i <= 0 : i >= text.length) break;
    if (isSpaceCode(text.charCodeAt(back ? i - 1 : i))) {
      if (back) while (i > 0 && isSpaceCode(text.charCodeAt(i - 1))) i--;
      else while (i < text.length && isSpaceCode(text.charCodeAt(i))) i++;
    } else i += back ? -1 : 1;
  }
  return i;
}
var numberChar = (c) => c !== void 0 && (c >= "0" && c <= "9" || c === "." || c === "e" || c === "E" || c === "+" || c === "-");
var inNumber = (t, i) => {
  const c = t[i];
  if (c >= "0" && c <= "9" || c === ".") return true;
  if (c === "e" || c === "E") return isDigit2(t[i - 1] ?? "");
  return (c === "+" || c === "-") && (t[i - 1] === "e" || t[i - 1] === "E");
};
function numberStart(t, at2, floor) {
  if (at2 <= floor || at2 >= t.length || !numberChar(t[at2 - 1]) || !numberChar(t[at2])) return at2;
  let i = at2;
  while (i > floor && inNumber(t, i - 1)) i--;
  return i;
}
function numberEnd(t, at2, ceil) {
  if (at2 <= 0 || at2 >= ceil || !numberChar(t[at2 - 1]) || !numberChar(t[at2])) return at2;
  let i = at2;
  while (i < ceil && inNumber(t, i)) i++;
  return i;
}
function readingsOf(text) {
  const steps = [
    (t) => t.includes("\\") ? readEscapes(t, true, true) : void 0,
    (t) => t.includes("\\") ? unescapeOnce(t) : void 0,
    (t) => t.includes("%") ? percentReading(t, false) : void 0,
    (t) => t.includes("%") || t.includes("+") ? percentReading(t, true) : void 0,
    (t) => t.includes("\\x") || t.includes("\\U") ? unescapeOnce(t, true) : void 0
  ];
  const out = [];
  const seen = /* @__PURE__ */ new Set([text]);
  let level = [void 0];
  for (let depth = 0; depth < MAX_DEPTH && level.length > 0; depth++) {
    const next = [];
    for (const from of level) {
      for (const step of steps) {
        const r = step(from ? from.text : text);
        if (!r) continue;
        const read = WIDE.test(r.text) ? narrow(r.text) : r.text;
        if (seen.has(read)) continue;
        seen.add(read);
        const reading = { text: read, map: from ? r.map.map((at2) => from.map[at2]) : r.map };
        out.push(reading);
        next.push(reading);
      }
    }
    level = next;
  }
  return out;
}
function escapedReadings(text, reach) {
  const t = WIDE.test(text) ? narrow(text) : text;
  if (!SIGN.test(t)) return [];
  if (reach === void 0) return readingsOf(t);
  const parts = changedParts(t);
  const out = [];
  let floor = 0;
  for (let i = 0; i < parts.length; ) {
    let j = i;
    while (j + 1 < parts.length && (parts[j + 1][1] - parts[i][0] <= PART_LENGTH || stepOver(t, parts[j][1], reach, false) >= parts[j + 1][0])) j++;
    const core = [parts[i][0], parts[j][1]];
    const from = numberStart(t, stepOver(t, core[0], reach, true), floor);
    const to = numberEnd(t, stepOver(t, core[1], reach, false), j + 1 < parts.length ? Math.max(core[1], parts[j + 1][0]) : t.length);
    for (const r of readingsOf(t.slice(from, to))) out.push({ text: r.text, map: from === 0 ? r.map : r.map.map((at2) => at2 + from), base: text, core });
    floor = from;
    i = j + 1;
  }
  return out;
}
function plainNumber(written) {
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(written);
  if (!m) return written;
  const exp = Number(m[4] ?? 0);
  if (Math.abs(exp) > 64) return written;
  const all = m[2] + (m[3] ?? "");
  let lead = 0;
  while (lead < all.length && all[lead] === "0") lead++;
  if (lead === all.length) return "0";
  const digits = all.slice(lead);
  const point = digits.length + exp - (m[3]?.length ?? 0);
  const whole = point <= 0 ? "0" : point >= digits.length ? digits + "0".repeat(point - digits.length) : digits.slice(0, point);
  const rest = point <= 0 ? "0".repeat(-point) + digits : digits.slice(point);
  let end = rest.length;
  while (end > 0 && rest[end - 1] === "0") end--;
  return m[1] + whole + (end === 0 ? "" : `.${rest.slice(0, end)}`);
}
function jsonEscapesView(text) {
  const py = text.includes("\\x") || text.includes("\\U");
  return text.includes("\\u") || py ? readEscapes(text, false, false, py) : void 0;
}
function tagRanges(text) {
  return text.includes("[") ? Array.from(text.matchAll(TAG), (m) => ({ start: m.index, end: m.index + m[0].length, tag: m[0] })) : [];
}
function applyVaultRanges(text, ranges2, vault, brackets = []) {
  const tags = [];
  let out = "";
  let pos = 0;
  let m = 0;
  const gap = (to) => {
    for (; m < brackets.length && brackets[m][0] < to; m++) {
      if (brackets[m][0] < pos) continue;
      out += text.slice(pos, brackets[m][0]) + ESCAPED_BRACKET;
      pos = brackets[m][1];
    }
    if (pos < to) {
      out += text.slice(pos, to);
      pos = to;
    }
  };
  for (const r of ranges2) {
    if (r.b <= pos || r.a >= r.b) continue;
    gap(Math.max(pos, r.a));
    const tag = tagFound(vault, r.label, r.value);
    tags.push(tag);
    out += tag;
    pos = Math.max(pos, r.b);
  }
  gap(text.length);
  return { text: out, tags };
}
function jsonDocument(text) {
  return /^\s*[{[]/.test(text) ? jsonTokens(text) : void 0;
}
function replaceJsonStrings(text, tokens, values) {
  let out = "";
  let last = 0;
  tokens.forEach((t, i) => {
    out += text.slice(last, t.start) + (values[i] === t.value ? text.slice(t.start, t.end) : JSON.stringify(values[i]));
    last = t.end;
  });
  return out + text.slice(last);
}
function restoreJson(vault, text, only) {
  const tokens = jsonStringValues(text);
  if (!tokens) return text;
  return replaceJsonStrings(text, tokens, tokens.map((t) => vault.restore(t.value, { only })));
}
function restoreAnswer(vault, text, only) {
  const tokens = /^\s*[{["]/.test(text) ? jsonTokens(text)?.filter((t) => t.kind !== "number") : void 0;
  return tokens ? replaceJsonStrings(text, tokens, tokens.map((t) => vault.restore(t.value, { only }))) : vault.restore(text, { only });
}
function quoteNumbers(text, found, vault, loose) {
  const numbers = /[0-9]/.test(text) ? jsonDocument(text)?.filter((t) => t.kind === "number") : void 0;
  if (!numbers || numbers.length === 0) return void 0;
  const cover = [];
  for (const h of [...found, ...vault.find(text, { loose, variants: true })].sort((a, b) => a.start - b.start)) {
    const last2 = cover[cover.length - 1];
    if (last2 && h.start <= last2[1]) last2[1] = Math.max(last2[1], h.end);
    else cover.push([h.start, h.end]);
  }
  const quotes = [];
  let out = "";
  let last = 0;
  let k = 0;
  for (const t of numbers) {
    while (k < cover.length && cover[k][1] <= t.start) k++;
    if (k >= cover.length || cover[k][0] >= t.end) continue;
    out += `${text.slice(last, t.start)}"${text.slice(t.start, t.end)}"`;
    last = t.end;
    quotes.push(t.start, t.end);
  }
  if (quotes.length === 0) return void 0;
  const before2 = (p, opening) => {
    let lo = 0;
    let hi = quotes.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (opening ? quotes[mid] <= p : quotes[mid] < p) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return { text: out + text.slice(last), found: found.map((s) => ({ ...s, start: s.start + before2(s.start, true), end: s.end + before2(s.end, false) })) };
}
function createVault(state = []) {
  const byValue = /* @__PURE__ */ new Map();
  const byTag = /* @__PURE__ */ new Map();
  const byNumber = /* @__PURE__ */ new Map();
  const byDate = /* @__PURE__ */ new Map();
  const spaced = /* @__PURE__ */ new Map();
  const bySpelling = /* @__PURE__ */ new Map();
  const known = /* @__PURE__ */ new Map();
  const byRead = /* @__PURE__ */ new Map();
  const byUpper = /* @__PURE__ */ new Map();
  const byLower = /* @__PURE__ */ new Map();
  const age = /* @__PURE__ */ new Map();
  const counters = /* @__PURE__ */ new Map();
  const replays = /* @__PURE__ */ new Map();
  const local = /* @__PURE__ */ new Set();
  const REPLAY_MAX = 4096;
  let generation = 0;
  let longest = 0;
  const index = (e) => {
    if (NUMBER_ONLY.test(e.value) && !byNumber.has(plainNumber(e.value))) byNumber.set(plainNumber(e.value), e);
    if (ISO_DATE.test(e.value)) byDate.set(e.value, e);
    const k = knownOf(e);
    known.set(e.value, k);
    longest = Math.max(longest, e.value.length, e.value.normalize("NFD").length, ...k.uppers.map((u) => Math.max(u.length, u.normalize("NFD").length)));
    if (!byRead.has(k.read)) byRead.set(k.read, k);
    for (const u of k.uppers) if (!byUpper.has(u)) byUpper.set(u, k);
    if (k.caseless > 0) byLower.set(k.lower, [...byLower.get(k.lower) ?? [], k]);
    const fold2 = k.caseless === k.read.length;
    const lines = linesOf(k.read).map((l) => fold2 ? asciiLower(l) : l);
    if (lines.length > 0) {
      const forms = [{ entry: e, lines, fold: fold2, findable: k.findable, need: firstWide(lines.join("")) }];
      for (const u of k.uppers) {
        const upper = linesOf(u);
        const another = !fold2 || upper.length !== lines.length || upper.some((l, i) => asciiLower(l) !== lines[i]);
        if (upper.length > 0 && another) forms.push({ entry: e, lines: upper, fold: false, findable: k.findable, need: firstWide(upper.join("")) });
      }
      spaced.set(e.value, forms);
      for (const f of forms) {
        const key = asciiLower(commaless(f.lines.join(" ")));
        bySpelling.set(key, [...bySpelling.get(key) ?? [], { entry: e, lines: f.lines, fold: f.fold }]);
      }
    }
  };
  const add = (e, restoreOnly2 = false) => {
    const m = /^\[([A-Z][A-Z0-9_]*)_([0-9]+)\]$/.exec(e.tag);
    if (!m || m[1].length > MAX_FAMILY || m[2].length > 12 || typeof e.value !== "string" || e.value === "")
      throw new Error(`[@newmean-ai/pii] not a vault entry: ${JSON.stringify(e.tag)}`);
    if (byTag.has(e.tag)) throw new Error(`[@newmean-ai/pii] duplicate vault tag ${e.tag}`);
    byTag.set(e.tag, e);
    if (!byValue.has(e.value)) {
      byValue.set(e.value, e);
      age.set(e.value, age.size);
      if (restoreOnly2) {
        local.add(e.value);
        known.set(e.value, knownOf(e));
      } else index(e);
    }
    counters.set(m[1], Math.max(counters.get(m[1]) ?? 0, Number(m[2])));
  };
  const given = Array.isArray(state) ? { entries: state, replays: [] } : state;
  const restoreOnly = new Set(Array.isArray(given.local) ? given.local : []);
  for (const e of given.entries) add({ tag: e.tag, label: family2(e.label), value: e.value }, restoreOnly.has(e.tag));
  const reserve = (written) => void mapStrings(written, (t) => {
    for (const m of t.matchAll(TAG)) {
      if (byTag.has(m[0])) continue;
      const cut = m[1].lastIndexOf("_");
      const [fam, n] = [m[1].slice(0, cut), Number(m[1].slice(cut + 1))];
      if (n <= (counters.get(fam) ?? 0) + RESERVE_AHEAD) counters.set(fam, Math.max(counters.get(fam) ?? 0, n));
    }
    return t;
  });
  for (const [k, v] of given.replays ?? []) {
    if (typeof k !== "string") continue;
    replays.set(k, copy(v));
    reserve(v);
  }
  for (const [fam, n] of Object.entries(given.counters ?? {})) {
    if (!/^[A-Z][A-Z0-9_]{0,31}$/.test(fam) || !Number.isInteger(n) || n < 0 || n > MAX_NUMBER) throw new Error(`[@newmean-ai/pii] not a vault state: counter ${JSON.stringify(fam)}`);
    counters.set(fam, Math.max(counters.get(fam) ?? 0, n));
  }
  const sameRead = (read) => {
    const found = sameExactly(read);
    if (found) return found;
    let cut = read.length;
    for (let c = charBefore(read, cut); cut > 0 && extendsBefore(c.codePointAt(0)); c = charBefore(read, cut)) cut -= c.length;
    if (cut === 0 || cut === read.length || !atEdges(read, 0, cut, read.slice(0, cut))) return void 0;
    return sameExactly(read.slice(0, cut));
  };
  const sameExactly = (read) => {
    let best;
    const take = (k) => {
      if (k && (!best || age.get(k.entry.value) < age.get(best.entry.value))) best = k;
    };
    take(byRead.get(read));
    take(byUpper.get(read));
    if (byLower.size > 0) {
      for (const k of byLower.get(asciiLower(read)) ?? []) if (sameAs(k, read)) take(k);
    }
    return best?.entry;
  };
  const make = (label, value, restoreOnly2) => {
    const fam = family2(label.toUpperCase()).replace(/[^A-Z0-9_]/gu, "_").slice(0, MAX_FAMILY).replace(/^[^A-Z]+/, "") || "PII";
    let numbered = fam;
    for (let left = FAMILY_STEPS; left > 0 && (counters.get(numbered) ?? 0) >= MAX_NUMBER; left--) numbered = nextFamily(numbered);
    if ((counters.get(numbered) ?? 0) >= MAX_NUMBER) return `[${fam.replace(/(_[0-9]*)+$/, "")}]`;
    const e = { tag: `[${numbered}_${(counters.get(numbered) ?? 0) + 1}]`, label: fam, value };
    add(e, restoreOnly2);
    return e.tag;
  };
  const replaceTags = (text, options = {}) => text.replace(TAG, (whole) => {
    const { only } = options;
    const v = only instanceof Map ? only.get(whole) : only && !only.has(whole) ? void 0 : byTag.get(whole)?.value;
    if (v === void 0) return whole;
    return options.json ? JSON.stringify(v).slice(1, -1) : v;
  });
  const vault = {
    get size() {
      return byTag.size;
    },
    get generation() {
      return generation;
    },
    tag(label, value) {
      if (value === "") return "";
      const known2 = byValue.get(value);
      if (known2) {
        if (local.delete(value)) index(known2);
        return known2.tag;
      }
      return make(label, value, false);
    },
    value: (tag) => byTag.get(tag)?.value,
    restore: (text, options) => byTag.size === 0 && !(options?.only instanceof Map) ? text : replaceTags(text, options),
    restoreValue: (value, options) => mapStrings(value, (s) => replaceTags(s, { only: options?.only })),
    bindings(tags) {
      const out = /* @__PURE__ */ new Map();
      for (const t of tags) {
        const v = byTag.get(t)?.value;
        if (v !== void 0) out.set(t, v);
      }
      return out;
    },
    restorer(options) {
      const given2 = options?.only;
      const only = given2 instanceof Map ? given2 : vault.bindings(given2 ?? byTag.keys());
      const fixed = { ...options, only };
      let held = "";
      return {
        push(chunk) {
          held += chunk;
          const m = TAG_PREFIX.exec(held.slice(-MAX_TAG));
          const cut = m ? held.length - m[0].length : held.length;
          const out = replaceTags(held.slice(0, cut), fixed);
          held = held.slice(cut);
          return out;
        },
        flush() {
          const out = replaceTags(held, fixed);
          held = "";
          return out;
        }
      };
    },
    find(text, options) {
      const loose = options?.loose === true;
      const hits = [];
      if (known.size === 0) return [];
      const stamp = options?.variants === true;
      const reading = vaultReading(text);
      const r = reading.text;
      const rmap = reading.map;
      const at2 = rmap ? (i) => rmap[i] : (i) => i;
      const atEnd = rmap ? (i) => endIn(rmap, i) : (i) => i;
      let lower;
      let wide;
      const ascii = allAscii(r);
      const holds = (c) => {
        if (c === "") return true;
        if (ascii) return false;
        wide ??= /* @__PURE__ */ new Map();
        let x = wide.get(c);
        if (x === void 0) wide.set(c, x = r.includes(c));
        return x;
      };
      for (const k of known.values()) {
        if (!loose && !k.findable) continue;
        const e = k.entry;
        const take = (i, length) => {
          if (loose || atEdges(r, i, i + length, r.slice(i, i + length), stamp))
            hits.push({ start: at2(i), end: atEnd(widen(r, i + length)), label: e.label, value: e.value, age: age.get(e.value) });
        };
        if (k.caseless > 0) {
          lower ??= asciiLower(r);
          const first = lower.indexOf(k.lower);
          if (first >= 0) for (const i of followedBy(occurrences(lower, k.lower, first), r, k.caseless, k.read.slice(k.caseless))) take(i, k.read.length);
        } else {
          const first = r.indexOf(k.read);
          if (first >= 0) for (const i of occurrences(r, k.read, first)) take(i, k.read.length);
        }
        for (const { text: u, need } of k.scan) {
          if (need !== "" && (ascii || !holds(need))) continue;
          const first = r.indexOf(u);
          if (first >= 0) for (const i of occurrences(r, u, first)) take(i, u.length);
        }
      }
      if (options?.variants && byDate.size > 0) {
        for (const m of r.matchAll(DATE_CALL)) {
          if (isWord(charBefore(r, m.index))) continue;
          const e = byDate.get(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
          if (!e) continue;
          const start = m.index + m[0].indexOf(m[1], m[0].indexOf("("));
          hits.push({ start: at2(start), end: atEnd(widen(r, m.index + m[0].length)), label: e.label, value: e.value, age: age.get(e.value) });
        }
      }
      if (options?.variants && spaced.size > 0) {
        const plain = spaceReading(r);
        const pmap = plain.map;
        const pat = pmap ? (i) => at2(pmap[i]) : at2;
        const patEnd = pmap ? (i) => atEnd(pmap[i]) : atEnd;
        let plainLower;
        const hays = /* @__PURE__ */ new Map();
        for (const { entry: e, lines, fold: fold2, findable: f, need } of [...spaced.values()].flat()) {
          if (!loose && !f || need !== "" && (ascii || !holds(need))) continue;
          const hayText = fold2 ? plainLower ??= asciiLower(plain.text) : plain.text;
          const first = hayText.indexOf(lines[0]);
          if (first < 0) continue;
          let hay = hays.get(fold2);
          if (!hay) hays.set(fold2, hay = new Hay(hayText));
          let written;
          const asWritten = (start, stop) => stop - start === e.value.length && (e.value.length <= SHORT_NEEDLE ? text.startsWith(e.value, start) : (written ??= new Set(occurrences(text, e.value))).has(start));
          for (const [i, end] of hay.places(lines, first)) {
            const start = pat(i);
            if (!asWritten(start, patEnd(end)) && (loose || atEdges(plain.text, i, end, plain.text.slice(i, end))))
              hits.push({ start, end: patEnd(widen(plain.text, end)), label: e.label, value: e.value, age: age.get(e.value) });
          }
        }
      }
      if (options?.variants && byNumber.size > 0) {
        for (const m of r.matchAll(NUMBERS)) {
          let start = m.index;
          const end = start + m[0].length;
          if (r[start - 1] === "-" && !isWord(charBefore(r, start - 1))) start--;
          const written = r.slice(start, end);
          if (!NUMBER_ONLY.test(written)) continue;
          const plain = plainNumber(written);
          let e = byNumber.get(plain);
          if (!e && plain.startsWith("-")) {
            e = byNumber.get(plain.slice(1));
            start++;
          }
          if (!e || r.slice(start, end) === e.value) continue;
          if (loose || plain.replace("-", "").length >= 3 && atEdges(r, start, end, r.slice(start, end)))
            hits.push({ start: at2(start), end: atEnd(widen(r, end)), label: e.label, value: e.value, age: age.get(e.value) });
        }
      }
      hits.sort((a, b) => a.start - b.start || b.end - a.end || (a.age ?? 0) - (b.age ?? 0));
      const out = [];
      const merged = /* @__PURE__ */ new Set();
      for (const { age: _age, ...h } of hits) {
        const prev = out[out.length - 1];
        if (prev && h.start < prev.end) {
          if (h.end > prev.end) {
            prev.end = h.end;
            merged.add(out.length - 1);
          }
        } else out.push(h);
      }
      for (const i of merged) out[i].value = text.slice(out[i].start, out[i].end);
      return out;
    },
    whole(text) {
      let oldest;
      const signs = SIGN.test(text) || WIDE.test(text) && SIGN.test(narrow(text));
      const readings = signs && unchangedLength(text) <= longest + 16 ? escapedReadings(text) : [];
      for (const written of [text, ...readings.map((r) => r.text)]) {
        const read = vaultReading(written).text;
        const found = [sameRead(read), NUMBER_ONLY.test(read) ? byNumber.get(plainNumber(read)) : void 0];
        if (bySpelling.size > 0 && read.search(SPACES) >= 0) {
          const plain = spaceReading(read).text;
          const low = asciiLower(plain);
          found.push(bySpelling.get(commaless(low))?.find((x) => linesAt(x.fold ? low : plain, x.lines, 0) === plain.length)?.entry);
        }
        for (const e of found) if (e && (!oldest || age.get(e.value) < age.get(oldest.value))) oldest = e;
      }
      return oldest;
    },
    age: (value) => age.get(value),
    hide(text, options) {
      const hits = byValue.size === 0 ? [] : vault.find(text, { loose: options?.loose });
      if (options?.escape) return applyVault(text, hits, vault, options.keep).text;
      let out = "";
      let last = 0;
      for (const h of hits) {
        out += text.slice(last, h.start) + (byValue.get(h.value)?.tag ?? vault.tag(h.label, h.value));
        last = h.end;
      }
      return out + text.slice(last);
    },
    remember(key, masked, expected) {
      if (expected !== void 0 && expected !== generation) return false;
      let record = copy(masked);
      const old = replays.get(key);
      if (old !== void 0 && (old === null || JSON.stringify(old) !== JSON.stringify(record))) record = null;
      reserve(masked);
      replays.delete(key);
      replays.set(key, record);
      if (replays.size > REPLAY_MAX) {
        let oldest;
        for (const [k, v] of replays) {
          if (v !== null) {
            oldest = k;
            break;
          }
        }
        replays.delete(oldest ?? replays.keys().next().value);
      }
      return true;
    },
    recall(key) {
      const kept = replays.get(key);
      if (kept === void 0) return void 0;
      replays.delete(key);
      replays.set(key, kept);
      return kept === null ? void 0 : copy(kept);
    },
    // (a string that is a known value as a whole, in a spelling `find` matches: "AL" for a known "Al", whatever its length)
    hideValue: (value) => byValue.size === 0 ? value : mapStrings(value, (s) => sameRead(vaultReading(s).text)?.tag ?? vault.hide(s)),
    entries: () => [...byTag.values()].map((e) => ({ ...e })),
    toJSON: () => ({
      entries: [...byTag.values()].map((e) => ({ ...e })),
      replays: [...replays].map(([k, v]) => [k, copy(v)]),
      counters: Object.fromEntries(counters),
      ...local.size > 0 ? { local: [...local].map((v) => byValue.get(v).tag) } : {}
    }),
    clear() {
      byValue.clear();
      byNumber.clear();
      byDate.clear();
      spaced.clear();
      bySpelling.clear();
      known.clear();
      byRead.clear();
      byUpper.clear();
      byLower.clear();
      age.clear();
      byTag.clear();
      counters.clear();
      replays.clear();
      local.clear();
      longest = 0;
      generation++;
    }
  };
  INTERNAL.set(vault, {
    same: (text) => known.size === 0 ? void 0 : sameRead(vaultReading(text).text),
    longest: () => longest,
    learn: (label, value) => value === "" ? "" : byValue.get(value)?.tag ?? make(label, value, !findable(vaultReading(value).text))
  });
  return vault;
}

// src/decode.ts
function makeWindows(ids, bos, eos, window = 256, stride = 64) {
  const win = window - 2;
  const starts = [];
  if (ids.length > win) {
    for (let s = 0; s < Math.max(1, ids.length - stride); s += win - stride) starts.push(s);
  } else starts.push(0);
  return starts.map((s) => ({ start: s, ids: [bos, ...ids.slice(s, s + win), eos] }));
}
function bestTags(nTokens, windows, logits, nTags, oBias = 0, personBias = 0) {
  const tag = new Int32Array(nTokens).fill(0);
  const dist = new Int32Array(nTokens).fill(-1);
  windows.forEach((w, k) => {
    const n = w.ids.length - 2;
    const lg = logits[k];
    for (let j = 0; j < n; j++) {
      const base = (j + 1) * nTags;
      let best = 0;
      let bestV = lg[base] + oBias;
      for (let t = 1; t < nTags; t++) {
        const v = lg[base + t] + (t <= 4 ? personBias : 0);
        if (v > bestV) {
          bestV = v;
          best = t;
        }
      }
      const c = Math.min(j, n - 1 - j);
      const pos = w.start + j;
      if (c > dist[pos]) {
        dist[pos] = c;
        tag[pos] = best;
      }
    }
  });
  return tag;
}
function decodeSpans(text, enc, tags, tagNames) {
  const spans = [];
  let cur = null;
  enc.offsets.forEach(([s, e], j) => {
    if (s === e) return;
    const raw = tagNames[tags[j]];
    if (raw === "O") {
      cur = null;
      return;
    }
    const label = raw.slice(2);
    if (cur && cur.label === label && !raw.startsWith("B-")) cur.end = e;
    else {
      cur = { start: s, end: e, label, source: "model" };
      spans.push(cur);
    }
  });
  return mergeAdjacent(spans, text);
}
function mergeAdjacent(spans, text) {
  const out = [];
  for (const sp of [...spans].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && last.label === sp.label && text.slice(last.end, sp.start).trim() === "") last.end = Math.max(last.end, sp.end);
    else out.push({ ...sp });
  }
  return out;
}

// src/loader.ts
var CACHE_NAME = "newmean-pii-models";
async function sha256(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const d = new Uint8Array(await subtle.digest("SHA-256", bytes));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}
async function readBody(res, name, total, opts) {
  if (!res.body || !opts.onProgress) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    opts.onProgress({ file: name, loaded, total, cached: false });
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
async function loadFile(url, name, info, opts) {
  const cache = opts.cache && typeof caches !== "undefined" ? await caches.open(CACHE_NAME).catch(() => null) : null;
  const check = async (bytes2) => {
    if (!opts.verify || !info) return "unchecked";
    if (bytes2.length !== info.bytes) return "bad";
    const h = await sha256(bytes2);
    if (h === null) {
      console.warn("[@newmean-ai/pii] crypto.subtle is unavailable (insecure context); model files are not verified");
      return "unchecked";
    }
    return h === info.sha256 ? "ok" : "bad";
  };
  if (cache) {
    const hit = await cache.match(url).catch(() => void 0);
    if (hit) {
      const bytes2 = new Uint8Array(await hit.arrayBuffer());
      const c2 = await check(bytes2);
      if (c2 !== "bad") {
        opts.onProgress?.({ file: name, loaded: bytes2.length, total: bytes2.length, cached: true });
        return { bytes: bytes2, verified: c2 === "ok" };
      }
      await cache.delete(url);
    }
  }
  let bytes = null;
  let c = "bad";
  if (info?.gzBytes && typeof DecompressionStream !== "undefined") {
    try {
      const res = await opts.fetch(url + ".gz");
      if (res.ok) {
        const gz = await readBody(res, name, info.gzBytes, opts);
        const plain = new Uint8Array(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
        if (plain.length === info.bytes && (c = await check(plain)) !== "bad") bytes = plain;
      }
    } catch {
      bytes = null;
    }
  }
  if (!bytes) {
    const res = await opts.fetch(url);
    if (!res.ok) throw new Error(`[@newmean-ai/pii] failed to download ${url}: HTTP ${res.status}`);
    const total = Number(res.headers.get("content-length")) || info?.bytes || 0;
    bytes = await readBody(res, name, total, opts);
    c = await check(bytes);
    if (c === "bad") {
      throw new Error(`[@newmean-ai/pii] ${url} does not match the published model file (size or SHA-256 differs)`);
    }
  }
  if (cache) {
    await cache.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })).catch(() => void 0);
  }
  return { bytes, verified: c === "ok" };
}

// src/pictographic.ts
var PICTOGRAPHIC = [169, 169, 174, 174, 8252, 8252, 8265, 8265, 8482, 8482, 8505, 8505, 8596, 8601, 8617, 8618, 8986, 8987, 9e3, 9e3, 9167, 9167, 9193, 9203, 9208, 9210, 9410, 9410, 9642, 9643, 9654, 9654, 9664, 9664, 9723, 9726, 9728, 9732, 9742, 9742, 9745, 9745, 9748, 9749, 9752, 9752, 9757, 9757, 9760, 9760, 9762, 9763, 9766, 9766, 9770, 9770, 9774, 9775, 9784, 9786, 9792, 9792, 9794, 9794, 9800, 9811, 9823, 9824, 9827, 9827, 9829, 9830, 9832, 9832, 9851, 9851, 9854, 9855, 9874, 9879, 9881, 9881, 9883, 9884, 9888, 9889, 9895, 9895, 9898, 9899, 9904, 9905, 9917, 9918, 9924, 9925, 9928, 9928, 9934, 9935, 9937, 9937, 9939, 9940, 9961, 9962, 9968, 9973, 9975, 9978, 9981, 9981, 9986, 9986, 9989, 9989, 9992, 9997, 9999, 9999, 10002, 10002, 10004, 10004, 10006, 10006, 10013, 10013, 10017, 10017, 10024, 10024, 10035, 10036, 10052, 10052, 10055, 10055, 10060, 10060, 10062, 10062, 10067, 10069, 10071, 10071, 10083, 10084, 10133, 10135, 10145, 10145, 10160, 10160, 10175, 10175, 10548, 10549, 11013, 11015, 11035, 11036, 11088, 11088, 11093, 11093, 12336, 12336, 12349, 12349, 12951, 12951, 12953, 12953, 126980, 126980, 127020, 127023, 127124, 127135, 127151, 127152, 127168, 127168, 127183, 127184, 127222, 127231, 127344, 127345, 127358, 127359, 127374, 127374, 127377, 127386, 127406, 127461, 127489, 127503, 127514, 127514, 127535, 127535, 127538, 127546, 127548, 127551, 127561, 127583, 127590, 127777, 127780, 127891, 127894, 127895, 127897, 127899, 127902, 127984, 127987, 127989, 127991, 127994, 128e3, 128253, 128255, 128317, 128329, 128334, 128336, 128359, 128367, 128368, 128371, 128378, 128391, 128391, 128394, 128397, 128400, 128400, 128405, 128406, 128420, 128421, 128424, 128424, 128433, 128434, 128444, 128444, 128450, 128452, 128465, 128467, 128476, 128478, 128481, 128481, 128483, 128483, 128488, 128488, 128495, 128495, 128499, 128499, 128506, 128591, 128640, 128709, 128715, 128722, 128725, 128741, 128745, 128745, 128747, 128752, 128755, 128767, 128986, 129023, 129036, 129039, 129096, 129103, 129114, 129119, 129160, 129167, 129198, 129199, 129212, 129215, 129218, 129231, 129241, 129279, 129292, 129338, 129340, 129349, 129351, 129535, 129624, 129631, 129646, 129791, 130048, 131069];

// src/emoji.ts
var JS_SPACE = /\s/;
function isPictographic(c) {
  let lo = 0;
  let hi = PICTOGRAPHIC.length / 2 - 1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (c < PICTOGRAPHIC[2 * mid]) hi = mid - 1;
    else if (c > PICTOGRAPHIC[2 * mid + 1]) lo = mid + 1;
    else return true;
  }
  return false;
}
function isBase(c) {
  return c >= 127462 && c <= 127487 || isPictographic(c);
}
function isKeycapBase(c) {
  return c >= 48 && c <= 57 || c === 35 || c === 42;
}
function isKeycapMark(c) {
  return c === 65039 || c === 8419;
}
function isPart(c) {
  return isBase(c) || c === 8205 || c === 65038 || c === 65039 || c === 8419 || c >= 127995 && c <= 127999 || c >= 917536 && c <= 917631;
}
function stripEmoji(text) {
  const keep = [];
  let out = "";
  let removed = false;
  for (let i = 0; i < text.length; ) {
    const c = text.codePointAt(i);
    const w = c > 65535 ? 2 : 1;
    if (isBase(c)) {
      removed = true;
      i += w;
      while (i < text.length) {
        const d = text.codePointAt(i);
        if (!isPart(d)) break;
        i += d > 65535 ? 2 : 1;
      }
      continue;
    }
    let j = i + 1;
    if (isKeycapBase(c) && text.charCodeAt(j) === 65039) j++;
    if (isKeycapBase(c) && text.charCodeAt(j) === 8419) {
      removed = true;
      keep.push(i);
      out += text[i];
      i = j + 1;
      continue;
    }
    const prev = out.charCodeAt(out.length - 1);
    if (w === 1 && c >= 56320 && c <= 57343 && prev >= 55296 && prev <= 56319 && keep[keep.length - 1] !== i - 1)
      out = out.slice(0, -1) + "\uFFFD";
    for (let k = 0; k < w; k++) keep.push(i + k);
    out += text.slice(i, i + w);
    i += w;
  }
  return removed ? { text: out, keep } : null;
}
function marksOnly(text, a, b) {
  for (let i = a; i < b; i++) if (!isKeycapMark(text.charCodeAt(i))) return false;
  return true;
}
function restoreSpans(text, spans, keep) {
  const out = [];
  for (const s of spans) {
    for (let k = s.start; k < s.end; ) {
      let e = k + 1;
      while (e < s.end && marksOnly(text, keep[e - 1] + 1, keep[e])) e++;
      let a = keep[k];
      let b = keep[e - 1] + 1;
      const next = e < keep.length ? keep[e] : text.length;
      while (b < next && isKeycapMark(text.charCodeAt(b))) b++;
      if (k > s.start) while (a < b && JS_SPACE.test(text[a])) a++;
      if (e < s.end) while (b > a && JS_SPACE.test(text[b - 1])) b--;
      if (a < b) out.push({ ...s, start: a, end: b });
      k = e;
    }
  }
  return out;
}

// src/redactor.ts
var TAGS = [
  "O",
  ...["PERSON", "PERSON_L2", "EMAIL", "PHONE", "ADDRESS", "ID_NUMBER", "FINANCIAL", "ORG", "USERNAME", "URL", "URL_L2", "DATE_OF_BIRTH", "SECRET"].flatMap((l) => [`B-${l}`, `I-${l}`])
];
var LABELS = ["PERSON", "PERSON_L2", "EMAIL", "PHONE", "ADDRESS", "ID_NUMBER", "FINANCIAL", "ORG", "USERNAME", "URL", "URL_L2", "DATE_OF_BIRTH", "SECRET"];
var LEVEL1_LABELS = LABELS.filter((l) => !l.endsWith("_L2"));
var DEFAULT_VARIANT = { large: "q4e", medium: "q4e", small: "q4", nano: "q4" };
var SHORT_TOKENS = 8;
var SHORT_PERSON_BIAS = -3;
var family3 = (l) => l.replace(/_L2$/, "");
function oBiasFor(sensitivity) {
  const b = -sensitivity;
  if (!Number.isFinite(b)) throw new Error("[@newmean-ai/pii] sensitivity must be a finite number");
  return b;
}
function combine(model, regex, enabled) {
  const all = [...model, ...regex].sort((a, b) => a.start - b.start || b.end - a.end);
  const groups = [];
  let end = -1;
  for (const s of all) {
    if (groups.length && s.start < end) {
      groups[groups.length - 1].push(s);
      end = Math.max(end, s.end);
    } else {
      groups.push([s]);
      end = s.end;
    }
  }
  const out = [];
  for (const g of groups) {
    const m = g.filter((s) => s.source === "model").sort((a, b) => b.end - b.start - (a.end - a.start));
    const modelFamilies = new Set(m.map((s) => family3(s.label)));
    const r = g.filter((s) => s.source === "regex" && !modelFamilies.has(s.label));
    const use = [...m, ...r].filter((s) => enabled.has(s.label));
    if (!use.length) continue;
    const hasModel = use.some((s) => s.source === "model");
    const hasRegex = use.some((s) => s.source === "regex");
    let lo = use[0].start;
    let hi = use[0].end;
    for (const s of use) {
      if (s.start < lo) lo = s.start;
      if (s.end > hi) hi = s.end;
    }
    out.push({
      start: lo,
      end: hi,
      label: use[0].label,
      source: hasModel && hasRegex ? "model+regex" : hasModel ? "model" : "regex"
    });
  }
  return out;
}
function withVaultSpans(text, spans, vault, options) {
  const found = vault.find(text, { loose: options?.loose });
  const drop = options?.drop;
  const hits = drop ? found.filter((h) => !drop(h)) : found;
  if (hits.length === 0) return spans;
  const sorted = spans.every((s, i2) => i2 === 0 || spans[i2 - 1].start <= s.start) ? spans : [...spans].sort((a, b) => a.start - b.start);
  const out = [];
  let i = 0;
  for (const h of hits) {
    while (i < sorted.length && sorted[i].end <= h.start) out.push(sorted[i++]);
    const over = [];
    if (out.length > 0 && out[out.length - 1].end > h.start) over.push(out.pop());
    while (i < sorted.length && sorted[i].start < h.end) over.push(sorted[i++]);
    if (over.length > 0 && over.every((s) => s.start <= h.start && s.end >= h.end)) {
      out.push(...over);
      continue;
    }
    let start = h.start;
    let end = h.end;
    for (const s of over) {
      if (s.start < start) start = s.start;
      if (s.end > end) end = s.end;
    }
    const label = start === h.start && end === h.end ? h.label : over[0]?.label ?? h.label;
    out.push({ start, end, label, source: "vault" });
  }
  while (i < sorted.length) out.push(sorted[i++]);
  return out;
}
function modelValues(text, spans) {
  return valueSpans(text, spans);
}
function redactWithVault(text, given, vault, options) {
  const found = valueSpans(text, given);
  let spans = withVaultSpans(text, found, vault, options);
  let out = applyVault(text, spans, vault, options?.keep);
  for (const s of found) {
    const value = text.slice(s.start, s.end);
    if (value.trim() !== "" && !(options?.keep && vaultTags(value).some((t) => options.keep.has(t)))) tagFound(vault, s.label, value);
  }
  for (; ; ) {
    const next = withVaultSpans(text, spans, vault, options);
    if (next.length === spans.length && next.every((s, i) => s.start === spans[i].start && s.end === spans[i].end)) break;
    spans = next;
    out = applyVault(text, spans, vault, options?.keep);
  }
  return { text: out.text, spans, tags: out.tags };
}
function withKnownRanges(ranges2, view, hits, age) {
  if (hits.length === 0) return ranges2;
  const { map } = view;
  const at2 = map ? (i2) => map[i2] : (i2) => i2;
  const index = (place, up) => {
    if (!map) return place;
    let lo = 0;
    let hi = map.length - 1;
    while (lo < hi) {
      const mid = up ? lo + hi >> 1 : lo + hi + 1 >> 1;
      if (up ? map[mid] >= place : map[mid] > place) hi = up ? mid : mid - 1;
      else lo = up ? mid + 1 : mid;
    }
    return lo;
  };
  const out = [];
  let i = 0;
  for (const h of hits) {
    const a = at2(h.start);
    const b = at2(h.end);
    while (i < ranges2.length && ranges2[i].b <= a) out.push(ranges2[i++]);
    const over = [];
    if (out.length > 0 && out[out.length - 1].b > a) over.push(out.pop());
    while (i < ranges2.length && ranges2[i].a < b) over.push(ranges2[i++]);
    if (over.length === 1 && over[0].a <= a && over[0].b >= b) {
      const mine = age(over[0].value);
      const theirs = age(h.value);
      const keep = mine !== void 0 && theirs !== void 0 && mine <= theirs;
      out.push(over[0].a === a && over[0].b === b && !keep ? { a, b, label: h.label, value: h.value } : over[0]);
      continue;
    }
    let lo = a;
    let hi = b;
    for (const r of over) {
      if (r.a < lo) lo = r.a;
      if (r.b > hi) hi = r.b;
    }
    if (lo === a && hi === b) out.push({ a, b, label: h.label, value: h.value });
    else {
      const from = index(lo, false);
      const to = index(hi, true);
      const { base } = view;
      const [start, end] = [at2(from), at2(to)];
      const before2 = base !== void 0 && lo < start ? base.slice(lo, start) : "";
      const after = base !== void 0 && hi > end ? base.slice(end, hi) : "";
      out.push({ a: Math.min(lo, start), b: Math.max(hi, end), label: over[0].label, value: before2 + view.text.slice(from, to) + after });
    }
  }
  while (i < ranges2.length) out.push(ranges2[i++]);
  return out;
}
function redactReadings(text, given, vault, options) {
  const keep = options?.keep;
  const loose = options?.loose;
  const found = valueSpans(text, given);
  const given2 = options?.through;
  const through = given2 && { view: given2.view, found: valueSpans(given2.view.text, given2.found) };
  const at2 = through ? (i) => through.view.map[i] : (i) => i;
  const brackets = tagRanges(through ? through.view.text : text).filter((t) => !keep?.has(t.tag)).map((t) => [at2(t.start), at2(t.start + 1)]);
  const others = escapedReadings(text, vaultReach(vault)).filter((r) => r.text !== through?.view.text);
  const views = [...through ? [through.view] : [], ...others];
  const wholes = views.filter((r) => r.core === void 0);
  const parts = views.filter((r) => r.core !== void 0);
  const holds = (r, a, b, value) => {
    const i = placeIn(r.map, a);
    const j = i < 0 ? -1 : placeIn(r.map, b);
    return j >= 0 && joinedToNumber(r.text, i, j, value);
  };
  const plain = narrowed(text);
  const joined = (a, b, value) => {
    if (joinedToNumber(plain, a, b, value) || wholes.some((r) => holds(r, a, b, value))) return true;
    let lo = 0;
    let hi = parts.length;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (parts[mid].map[0] <= a) lo = mid + 1;
      else hi = mid;
    }
    for (let k = lo - 1; k >= 0 && parts[k].map[parts[k].map.length - 1] >= b; k--) if (holds(parts[k], a, b, value)) return true;
    return false;
  };
  const masked = (read, spans, map) => {
    const kept = keep && keep.size > 0 ? tagRanges(read).filter((t) => keep.has(t.tag)) : [];
    const out = [];
    const piece = (start, end, label) => {
      const value = read.slice(start, end);
      if (start < end && value.trim() !== "") out.push({ start, end, label, value });
    };
    const same = [];
    const other = spans.filter((s) => {
      const written = read.slice(s.start, s.end);
      const known = vault.whole(written);
      if (known && known.value !== written) {
        same.push({ start: s.start, end: s.end, label: known.label, value: known.value });
        return false;
      }
      if (!known && written.trim() !== "" && !(keep && vaultTags(written).some((t) => keep.has(t)))) tagFound(vault, s.label, written);
      return true;
    });
    let k = 0;
    const place = (i) => map ? map[i] : i;
    const drop = loose ? void 0 : (h) => joined(place(h.start), place(h.end), h.value);
    for (const s of redactWithVault(read, other, vault, { keep, loose, drop }).spans) {
      let start = s.start;
      while (k < kept.length && kept[k].end <= start) k++;
      for (let j = k; j < kept.length && kept[j].start < s.end; j++) {
        piece(start, kept[j].start, s.label);
        start = Math.max(start, kept[j].end);
      }
      piece(start, s.end, s.label);
    }
    return { out, same };
  };
  let ranges2 = [];
  const rounds = 4 * text.length + 4;
  for (let round = 0; round < rounds; round++) {
    const written = masked(text, found);
    ranges2 = withKnownRanges(written.out.map((p) => ({ a: p.start, b: p.end, label: p.label, value: p.value })), { text }, written.same, vault.age);
    if (through) {
      const read = masked(through.view.text, through.found, through.view.map);
      ranges2 = withKnownRanges(withKnownRanges(ranges2, through.view, read.out, vault.age), through.view, read.same, vault.age);
    }
    for (const r of [{ text }, ...views]) {
      const { map, core } = r;
      const place = (i) => map ? map[i] : i;
      let hits = vault.find(r.text, { loose, variants: true });
      if (map && core) hits = hits.filter((h) => map[h.start] <= core[1] && map[h.end] >= core[0]);
      ranges2 = withKnownRanges(ranges2, r, loose ? hits : hits.filter((h) => !joined(place(h.start), place(h.end), h.value)), vault.age);
    }
    const size = vault.size;
    for (const r of ranges2) tagFound(vault, r.label, r.value);
    if (vault.size === size) break;
  }
  return applyVaultRanges(text, ranges2, vault, brackets);
}
function placeIn(map, place) {
  let lo = 0;
  let hi = map.length;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (map[mid] < place) lo = mid + 1;
    else hi = mid;
  }
  return lo < map.length && map[lo] === place ? lo : -1;
}
function vaultUnchanged(vault, started) {
  if (vault && vault.generation !== started) throw new Error("[@newmean-ai/pii] the vault was cleared while this text was masked");
}
function applyRedaction(text, spans, options = {}) {
  if (options.vault) return applyVault(text, valueSpans(text, spans), options.vault, options.keep).text;
  const mode = options.mode ?? "tag";
  let out = "";
  let last = 0;
  for (const s of spans) {
    const orig = text.slice(s.start, s.end);
    out += text.slice(last, s.start);
    out += options.replace ? options.replace(s, orig) : mode === "tag" ? `[${family3(s.label)}]` : mode === "mask" ? (options.maskChar ?? "*").repeat(Array.from(orig).length) : "";
    last = s.end;
  }
  return out + text.slice(last);
}
async function createRedactor(options = {}) {
  const size = options.size ?? "medium";
  if (!(size in MODEL_FILES)) throw new Error(`[@newmean-ai/pii] unknown size "${size}" (nano, small, medium, large)`);
  const variant = options.variant ?? DEFAULT_VARIANT[size];
  const files = MODEL_FILES[size];
  const base = options.modelUrl ?? `https://huggingface.co/newmean-ai/pii-${size}/resolve/v${MODEL_VERSION}/`;
  const listsId = checkListsId(options.listsId);
  const userLists = new Lists(options.allow, options.block);
  const lists = userLists.allowCount || userLists.blockCount ? userLists : null;
  let oBias = oBiasFor(options.sensitivity ?? 0);
  const load = {
    cache: options.cache ?? true,
    verify: options.verify ?? true,
    fetch: options.fetch ?? globalThis.fetch.bind(globalThis),
    onProgress: options.onProgress
  };
  const engineName = options.engine ?? "builtin";
  if (engineName !== "builtin" && engineName !== "onnxruntime") throw new Error(`[@newmean-ai/pii] unknown engine "${engineName}" (builtin, onnxruntime)`);
  const [tokFile, modelFile] = await Promise.all([
    loadFile(base + "tokenizer.web.json", "tokenizer.web.json", files.tokenizer, load),
    loadFile(base + `onnx/model_${variant}.onnx`, `model_${variant}.onnx`, files[variant], load)
  ]);
  const tokenizer = new Tokenizer(JSON.parse(new TextDecoder().decode(tokFile.bytes)));
  const engine = engineName === "builtin" ? await (await import("./builtin-ORJI2AX4.js")).createBuiltinEngine(modelFile.bytes, TAGS.length, options) : await (await import("./onnxruntime-SWLXAOUO.js")).createOrtEngine(modelFile.bytes, tokenizer.padId, TAGS.length, options);
  const enabled = new Set(options.labels ?? LABELS);
  const useRegex = options.regex ?? false;
  const keepEmoji = options.keepEmoji ?? false;
  const wholeWords = options.wholeWords ?? true;
  const strictShortNames = options.strictShortNames ?? false;
  let queue = Promise.resolve();
  let lastRun = null;
  async function modelSpans(text, bias) {
    const t0 = performance.now();
    const enc = tokenizer.encode(text);
    if (!enc.ids.length) {
      lastRun = { tokens: 0, windows: 0, ms: performance.now() - t0 };
      return [];
    }
    const windows = makeWindows(enc.ids, tokenizer.bosId, tokenizer.eosId);
    const logits = await engine.run(windows);
    const personBias = strictShortNames && enc.ids.length <= SHORT_TOKENS ? SHORT_PERSON_BIAS : 0;
    const tags = bestTags(enc.ids.length, windows, logits, TAGS.length, bias, personBias);
    const spans = decodeSpans(text, enc, tags, TAGS);
    lastRun = { tokens: enc.ids.length, windows: windows.length, ms: performance.now() - t0 };
    return spans;
  }
  async function modelSpansNoEmoji(text, bias) {
    const stripped = keepEmoji ? null : stripEmoji(text);
    return stripped ? restoreSpans(text, await modelSpans(stripped.text, bias), stripped.keep) : modelSpans(text, bias);
  }
  async function detectRaw(text, bias = oBias) {
    const run = queue.then(() => modelSpansNoEmoji(text, bias));
    queue = run.catch(() => void 0);
    const model = await run;
    return combine(model, useRegex ? regexSpans(text) : [], enabled);
  }
  async function detect(text) {
    return publicSpans(finishDetect(text, await detectRaw(text), lists, wholeWords));
  }
  async function detectTable(text, table = {}) {
    checkDelimiter(table.delimiter ?? "auto");
    const context = table.context ?? "none";
    if (context !== "none" && context !== "header") throw new Error(`[@newmean-ai/pii] unknown table context ${JSON.stringify(context)} ("none", "header")`);
    const bias = oBias;
    const raw = await detectRaw(text, bias);
    const extra = [];
    const t = context === "header" && (table.header ?? true) ? parseTable(text, table.delimiter ?? "auto") : null;
    if (t) {
      for (const { cell, text: sub, offset } of headerContextCells(text, t)) {
        const run = queue.then(() => modelSpansNoEmoji(sub, bias));
        queue = run.catch(() => void 0);
        for (const s of combine(await run, [], enabled)) {
          if (s.end <= offset) continue;
          const start = cell.start + Math.max(s.start - offset, 0);
          const end = Math.min(cell.start + s.end - offset, cell.end);
          if (start < end) extra.push({ ...s, start, end });
        }
      }
    }
    return publicSpans(detectTableSpans(text, raw, table, enabled, extra, wholeWords, lists));
  }
  return {
    engine: engineName,
    size,
    variant,
    version: MODEL_VERSION,
    info: {
      packageVersion: VERSION,
      modelVersion: MODEL_VERSION,
      size,
      variant,
      engine: engineName,
      modelUrl: base,
      files: { model: { path: `onnx/model_${variant}.onnx`, ...files[variant] }, tokenizer: { path: "tokenizer.web.json", ...files.tokenizer } },
      verified: tokFile.verified && modelFile.verified,
      lists: { allow: userLists.allowCount, block: userLists.blockCount, id: listsId }
    },
    detect,
    async redact(text, opts) {
      const started = opts?.vault?.generation;
      const found = await detect(text);
      if (!opts?.vault) return { text: applyRedaction(text, found, opts), spans: found };
      vaultUnchanged(opts.vault, started);
      const out = redactWithVault(text, found, opts.vault, { keep: opts.keep });
      return { text: out.text, spans: out.spans };
    },
    detectTable,
    async redactTable(text, table, opts) {
      const started = opts?.vault?.generation;
      const found = await detectTable(text, table);
      vaultUnchanged(opts?.vault, started);
      const spans = opts?.vault ? valueSpans(text, found) : found;
      return { text: applyRedaction(text, spans, opts), spans };
    },
    setSensitivity(value) {
      oBias = oBiasFor(value);
    },
    get sensitivity() {
      return 0 - oBias;
    },
    get lastRun() {
      return lastRun;
    },
    async dispose() {
      await queue;
      await engine.dispose();
    }
  };
}

export {
  MODEL_VERSION,
  MODEL_FILES,
  VERSION,
  REGEX_RULES,
  regexSpans,
  ListError,
  Tokenizer,
  escapeTags,
  vaultTags,
  tagFound,
  isRecord,
  jsonTokens,
  jsonStringValues,
  escapedReadings,
  plainNumber,
  jsonEscapesView,
  jsonDocument,
  replaceJsonStrings,
  restoreJson,
  restoreAnswer,
  quoteNumbers,
  createVault,
  TAGS,
  LABELS,
  LEVEL1_LABELS,
  DEFAULT_VARIANT,
  combine,
  withVaultSpans,
  modelValues,
  redactReadings,
  vaultUnchanged,
  applyRedaction,
  createRedactor
};
//# sourceMappingURL=chunk-ADEZSD6S.js.map
