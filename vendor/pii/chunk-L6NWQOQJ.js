import {
  createRedactor,
  escapedReadings,
  isRecord,
  jsonDocument,
  jsonEscapesView,
  jsonStringValues,
  jsonTokens,
  modelValues,
  plainNumber,
  quoteNumbers,
  redactReadings,
  replaceJsonStrings,
  restoreAnswer,
  tagFound,
  vaultTags,
  vaultUnchanged
} from "./chunk-ADEZSD6S.js";

// src/masker.ts
function nameReading(name) {
  const spaced = name.replace(
    /[_-]+/g,
    (run, at) => /[\p{L}\p{N}\p{M}]$/u.test(name.slice(Math.max(0, at - 2), at)) && /^[\p{L}\p{N}]/u.test(name.slice(at + run.length, at + run.length + 2)) ? " ".repeat(run.length) : run
  );
  const cuts = /* @__PURE__ */ new Set();
  for (const m of spaced.matchAll(/\p{Ll}(?=[\p{Lu}\p{Lt}])/gu)) cuts.add(m.index + m[0].length);
  if (spaced === name && cuts.size === 0) return void 0;
  let text = "";
  const map = [];
  for (let i = 0; i < spaced.length; i++) {
    if (cuts.has(i)) {
      text += " ";
      map.push(i);
    }
    text += spaced[i];
    map.push(i);
  }
  map.push(name.length);
  return { text, map };
}
function bareTags(name, hidden) {
  if (hidden === name) return name;
  const before = new Set(vaultTags(name));
  return hidden.replace(/\[([A-Z][A-Z0-9_]{0,31}_[0-9]{1,12})\]/g, (tag, bare) => before.has(tag) ? tag : bare);
}
var NOT_TEXT = /* @__PURE__ */ new Set([
  "type",
  "role",
  "id",
  "name",
  "index",
  "toolCallId",
  "toolName",
  "approvalId",
  "tool_call_id",
  "tool_use_id",
  "call_id",
  "mediaType",
  "mimeType",
  "mime_type",
  "media_type",
  "url",
  "originalUrl",
  "image_url",
  "file_id",
  "fileId",
  "reference",
  "signature",
  "encrypted_content",
  "providerMetadata",
  "response_metadata",
  "usage_metadata"
]);
var OPTIONS = /* @__PURE__ */ new Set(["type", "providerOptions"]);
var AI_SDK_TYPES = /* @__PURE__ */ new Set([
  // message parts
  "text",
  "file",
  "image",
  "reasoning",
  "reasoning-file",
  "redacted-reasoning",
  "tool-call",
  "tool-result",
  "tool-error",
  "tool-approval-request",
  "tool-approval-response",
  "source",
  "custom",
  // tool outputs
  "json",
  "error-text",
  "error-json",
  "content",
  "execution-denied",
  // items of a "content" output
  "media",
  "file-data",
  "file-url",
  "file-id",
  "file-reference",
  "image-data",
  "image-url",
  "image-file-id",
  "image-file-reference",
  // the data of a file
  "data",
  "url",
  "reference"
]);
var LANGCHAIN_TYPES = /* @__PURE__ */ new Set([
  // standard blocks (langchain-core KNOWN_BLOCK_TYPES) and the block types a tool message takes
  "text",
  "reasoning",
  "refusal",
  "tool_call",
  "tool_call_chunk",
  "invalid_tool_call",
  "server_tool_call",
  "server_tool_call_chunk",
  "server_tool_call_result",
  "server_tool_result",
  "image",
  "video",
  "audio",
  "text-plain",
  "file",
  "non_standard",
  "citation",
  "non_standard_annotation",
  "image_url",
  "json",
  "search_result",
  "custom_tool_call_output",
  "document",
  // Anthropic
  "thinking",
  "redacted_thinking",
  "tool_use",
  "tool_result",
  "server_tool_use",
  "web_search_tool_result",
  "web_fetch_tool_result",
  "code_execution_tool_result",
  "bash_code_execution_tool_result",
  "text_editor_code_execution_tool_result",
  "tool_search_tool_result",
  "mcp_tool_use",
  "mcp_tool_result",
  "container_upload",
  "web_search_result",
  "char_location",
  "page_location",
  "content_block_location",
  "web_search_result_location",
  "search_result_location",
  "base64",
  "url",
  "content",
  "ephemeral",
  // OpenAI chat and Responses
  "input_text",
  "output_text",
  "input_image",
  "input_file",
  "input_audio",
  "function",
  "function_call",
  "function_call_output",
  "custom_tool_call",
  "computer_call",
  "computer_call_output",
  "web_search_call",
  "file_search_call",
  "code_interpreter_call",
  "code_interpreter_output",
  "image_generation_call",
  "mcp_call",
  "mcp_list_tools",
  "mcp_approval_request",
  "mcp_approval_response",
  "local_shell_call",
  "local_shell_call_output",
  "url_citation",
  "file_citation",
  "container_file_citation",
  "file_path",
  "summary_text",
  "logs",
  "message",
  "item_reference",
  // Google
  "media",
  "executable_code",
  "code_execution_result"
]);
var SIGNED = /* @__PURE__ */ new Set(["reasoning", "thinking", "redacted_thinking"]);
var FRAME_KEYS = /* @__PURE__ */ new Set([
  ...NOT_TEXT,
  ...OPTIONS,
  "text",
  "data",
  "value",
  "json",
  "input",
  "args",
  "arguments",
  "output",
  "outputs",
  "content",
  "source",
  "reasoning",
  "thinking",
  "summary",
  "refusal",
  "title",
  "context",
  "citations",
  "annotations",
  "cache_control",
  "extras",
  "kind",
  "filename",
  "status",
  "error",
  "is_error",
  "isError",
  "function",
  "function_call",
  "tool_calls",
  "invalid_tool_calls",
  "approved",
  "reason",
  "providerExecuted",
  "sourceType",
  "server_label",
  "partial_json",
  "format",
  "detail",
  "code",
  "language",
  "logs",
  "base64",
  "source_type",
  "file_data",
  "input_audio",
  "cited_text",
  "start_index",
  "end_index",
  "page_age",
  "encrypted_index"
]);
var slotOf = (types, untyped = false) => ({ types: types && new Set(types), untyped });
var AI_SDK_PARTS = slotOf([
  "text",
  "file",
  "image",
  "reasoning",
  "reasoning-file",
  "redacted-reasoning",
  "tool-call",
  "tool-result",
  "tool-error",
  "tool-approval-request",
  "tool-approval-response",
  "source",
  "custom"
]);
var AI_SDK_OUTPUTS = slotOf(["text", "json", "error-text", "error-json", "content", "execution-denied"]);
var AI_SDK_ITEMS = slotOf([
  "text",
  "media",
  "file",
  "custom",
  "file-data",
  "file-url",
  "file-id",
  "file-reference",
  "image-data",
  "image-url",
  "image-file-id",
  "image-file-reference"
]);
var AI_SDK_FILE_DATA = slotOf(["data", "url", "reference", "text"]);
var AI_SDK_SHAPES = {
  types: AI_SDK_TYPES,
  named: /* @__PURE__ */ new Set(),
  files: /* @__PURE__ */ new Set(["file", "image", "reasoning-file", "media", "file-data", "image-data", "data"]),
  slot(type, field) {
    if (type === void 0) return field === "content" ? AI_SDK_PARTS : void 0;
    if (field === "output") return type === "tool-result" || type === "tool-error" ? AI_SDK_OUTPUTS : void 0;
    if (field === "value") return type === "content" ? AI_SDK_ITEMS : void 0;
    if (field === "data") return type === "file" || type === "reasoning-file" ? AI_SDK_FILE_DATA : void 0;
    return void 0;
  }
};
var AI_SDK_MESSAGE = { types: /* @__PURE__ */ new Set(), untyped: true };
var LANGCHAIN_BLOCKS = slotOf(void 0);
var LANGCHAIN_SOURCES = slotOf(["base64", "url", "text", "content", "file"]);
var LANGCHAIN_FUNCTION = slotOf([], true);
var CONTENT_HOLDERS = /* @__PURE__ */ new Set([
  "tool_result",
  "mcp_tool_result",
  "web_search_tool_result",
  "web_fetch_tool_result",
  "code_execution_tool_result",
  "bash_code_execution_tool_result",
  "text_editor_code_execution_tool_result",
  "tool_search_tool_result",
  "search_result",
  "message",
  "content"
]);
var OUTPUT_HOLDERS = /* @__PURE__ */ new Set(["function_call_output", "custom_tool_call_output", "computer_call_output"]);
var SOURCE_HOLDERS = /* @__PURE__ */ new Set(["image", "document", "file", "audio", "video"]);
var FILE_CONTENT = ["url", "base64", "file_id", "data", "source_type", "source", "file"];
var LANGCHAIN_CONTENT_FIELDS = /* @__PURE__ */ new Map([
  ["text", ["text", "data"]],
  ["text-plain", ["text", "url", "base64", "file_id"]],
  ["image", FILE_CONTENT],
  ["audio", FILE_CONTENT],
  ["video", FILE_CONTENT],
  ["file", FILE_CONTENT],
  ["image_url", ["image_url"]],
  ["document", ["source"]],
  ["json", ["json"]],
  ["search_result", ["content"]],
  ["custom_tool_call_output", ["output"]],
  ["function_call_output", ["output"]],
  ["computer_call_output", ["output"]],
  ["tool_result", ["tool_use_id"]],
  ["mcp_tool_result", ["tool_use_id"]],
  ["input_text", ["text"]],
  ["input_image", ["image_url", "file_id"]],
  ["input_file", ["file_id", "file_data", "file_url"]],
  ["input_audio", ["input_audio"]],
  ["media", ["data", "file_uri", "url"]],
  ["non_standard", ["value"]],
  ["container_upload", ["file_id"]],
  ["message", ["role"]],
  ["base64", ["data"]],
  ["url", ["url"]],
  ["content", ["content"]]
]);
var carriesContent = (x, content = LANGCHAIN_CONTENT_FIELDS) => {
  const fields = typeof x.type === "string" ? content.get(x.type) : void 0;
  return fields !== void 0 && fields.some((f) => x[f] !== void 0 && x[f] !== null);
};
var LANGCHAIN_SHAPES = {
  content: LANGCHAIN_CONTENT_FIELDS,
  types: LANGCHAIN_TYPES,
  named: /* @__PURE__ */ new Set([
    "tool_call",
    "tool_call_chunk",
    "invalid_tool_call",
    "server_tool_call",
    "server_tool_call_chunk",
    "tool_use",
    "server_tool_use",
    "mcp_tool_use",
    "function",
    "function_call",
    "custom_tool_call",
    "mcp_call",
    "mcp_approval_request",
    "mcp_list_tools"
  ]),
  files: /* @__PURE__ */ new Set(["image", "audio", "video", "file", "base64", "media"]),
  slot(type, field) {
    if (type === void 0) return void 0;
    if (field === "content") return CONTENT_HOLDERS.has(type) ? LANGCHAIN_BLOCKS : void 0;
    if (field === "output") return OUTPUT_HOLDERS.has(type) ? LANGCHAIN_BLOCKS : void 0;
    if (field === "source") return SOURCE_HOLDERS.has(type) ? LANGCHAIN_SOURCES : void 0;
    if (field === "function") return type === "function" ? LANGCHAIN_FUNCTION : void 0;
    return void 0;
  }
};
var LANGCHAIN_CONTENT = LANGCHAIN_BLOCKS;
var LANGCHAIN_RECEIVED = { ...LANGCHAIN_BLOCKS, received: true };
var LANGCHAIN_USER = { ...LANGCHAIN_BLOCKS, received: true, ids: true };
var LANGCHAIN_TOOL_CALLS = slotOf(["tool_call", "tool_call_chunk", "invalid_tool_call", "function"], true);
var LANGCHAIN_KWARGS = /* @__PURE__ */ new Map([
  ["function_call", LANGCHAIN_FUNCTION],
  ["tool_calls", LANGCHAIN_TOOL_CALLS]
]);
var binary = (s) => /^data:[^,]*;base64,/.test(s) || s.length >= 64 && /^[A-Za-z0-9+/_\-\r\n]+={0,2}$/.test(s.trimEnd());
var fileUrl = (s) => /^[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s]+$/.test(s);
var SCHEMA_TEXT = /* @__PURE__ */ new Set(["description", "title", "$comment"]);
var SCHEMA_EXAMPLES = /* @__PURE__ */ new Set(["examples", "example"]);
var SCHEMA_MAPS = /* @__PURE__ */ new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas", "dependencies"]);
var SCHEMA_SUBSCHEMAS = /* @__PURE__ */ new Set([
  "items",
  "prefixItems",
  "additionalItems",
  "unevaluatedItems",
  "contains",
  "additionalProperties",
  "unevaluatedProperties",
  "propertyNames",
  "if",
  "then",
  "else",
  "not",
  "allOf",
  "anyOf",
  "oneOf",
  "contentSchema"
]);
function relaxedSchema(schema) {
  const map = (x, f, drop) => {
    if (Array.isArray(x)) {
      const out2 = x.map((y, i) => f(String(i), y));
      return out2.some((y, i) => y !== x[i]) ? out2 : x;
    }
    if (!isRecord(x)) return x;
    let changed = false;
    const out = {};
    for (const [k, y] of Object.entries(x)) {
      if (drop?.has(k)) {
        changed = true;
        continue;
      }
      const next = f(k, y);
      if (next !== y) changed = true;
      Object.defineProperty(out, k, { value: next, enumerable: true, writable: true, configurable: true });
    }
    return changed ? out : x;
  };
  const sub = (x) => Array.isArray(x) ? map(x, (_i, s) => sub(s)) : walk(x);
  const walk = (x) => map(x, (k, y) => SCHEMA_MAPS.has(k) ? map(y, (_name, s) => sub(s)) : SCHEMA_SUBSCHEMAS.has(k) ? sub(y) : y, UNMET);
  return walk(schema);
}
var UNMET = /* @__PURE__ */ new Set(["format", "pattern"]);
var under = (tops, paths) => tops.flatMap((t) => paths.map((p) => [t, ...p]));
var OPENAI = ["openai", "azure"];
var GOOGLE = ["google", "vertex"];
var KNOWN_PROVIDERS = [
  "openai",
  "azure",
  "anthropic",
  "google",
  "vertex",
  "bedrock",
  "mistral",
  "groq",
  "xai",
  "deepseek",
  "cohere",
  "perplexity",
  "fireworks",
  "togetherai",
  "cerebras",
  "deepinfra",
  "gateway",
  "openrouter",
  "openaiCompatible",
  "ollama",
  "huggingface",
  "baseten",
  "vercel",
  "alibaba",
  "moonshotai"
];
var NUMBER_NAMES = [
  "maxTokens",
  "max_tokens",
  "maxOutputTokens",
  "max_output_tokens",
  "maxCompletionTokens",
  "max_completion_tokens",
  "max_tokens_to_sample",
  "temperature",
  "topP",
  "top_p",
  "topK",
  "top_k",
  "minP",
  "min_p",
  "seed",
  "frequencyPenalty",
  "frequency_penalty",
  "presencePenalty",
  "presence_penalty",
  "repetitionPenalty",
  "repetition_penalty",
  "n",
  "candidateCount",
  "candidate_count",
  "logprobs",
  "topLogprobs",
  "top_logprobs",
  "budgetTokens",
  "budget_tokens",
  "thinkingBudget",
  "thinking_budget",
  "maxToolCalls",
  "max_tool_calls",
  "maxRetries",
  "max_retries",
  "timeout",
  "dimensions",
  "numCtx",
  "num_ctx",
  "numPredict",
  "num_predict"
];
var numbersAt = (prefix) => NUMBER_NAMES.map((n) => [...prefix, n]);
var CALL_PATHS = {
  ids: [
    // OpenAI (Responses): the previous response, the conversation (an id or { id }), the response a cache prefix is
    // compared with, a stored prompt's id and version, token ids and their biases, the tools a call may use by name
    ...under(OPENAI, [
      ["previousResponseId"],
      ["conversation"],
      ["conversation", "id"],
      ["promptCacheOptions", "comparisonResponseId"],
      ["prompt", "id"],
      ["prompt", "version"],
      ["logitBias", "*"],
      ["allowedTools", "toolNames", "*"]
    ]),
    // Anthropic: the container (an id, or its id and skills), MCP servers (name, URL, token, the tools allowed), the
    // models to fall back to
    ...under(["anthropic"], [
      ["container"],
      ["container", "id"],
      ["container", "skills", "*", "type"],
      ["container", "skills", "*", "skillId"],
      ["container", "skills", "*", "version"],
      ["mcpServers", "*", "type"],
      ["mcpServers", "*", "name"],
      ["mcpServers", "*", "url"],
      ["mcpServers", "*", "authorizationToken"],
      ["mcpServers", "*", "toolConfiguration", "allowedTools", "*"],
      ["fallbacks", "*", "model"]
    ]),
    // Google: cached content
    ...under(GOOGLE, [["cachedContent"]]),
    // Vercel AI Gateway and OpenRouter: the providers and models to route to, and the gateway's own provider credentials
    ...under(["gateway"], [["order", "*"], ["only", "*"], ["models", "*"], ["byok", "**"]]),
    ...under(["openrouter"], [["provider", "**"], ["models", "*"]])
  ],
  numbers: [
    ...KNOWN_PROVIDERS.flatMap((p) => numbersAt([p])),
    ["anthropic", "thinking", "budgetTokens"],
    ["anthropic", "taskBudget", "total"],
    ["anthropic", "taskBudget", "remaining"],
    ["anthropic", "fallbacks", "*", "max_tokens"],
    ...under(GOOGLE, [["thinkingConfig", "thinkingBudget"]]),
    ["bedrock", "reasoningConfig", "budgetTokens"]
  ],
  schemas: []
};
var MESSAGE_PATHS = {
  ids: [
    ...under(OPENAI, [["itemId"], ["reasoningEncryptedContent"], ["additionalTools", "*", "type"], ["additionalTools", "*", "name"]]),
    ...under(["anthropic"], [
      ["signature"],
      ["redactedData"],
      ["toolChanges", "*", "type"],
      ["toolChanges", "*", "toolName"],
      ["toolChanges", "*", "tool", "type"],
      ["toolChanges", "*", "tool", "id"],
      ["toolChanges", "*", "tool", "name"]
    ]),
    ...under(["bedrock"], [["signature"], ["redactedData"]]),
    ...under(GOOGLE, [["thoughtSignature"]])
  ],
  numbers: [],
  schemas: [...under(OPENAI, [["additionalTools", "*", "parameters"]]), ["anthropic", "toolChanges", "*", "tool", "inputSchema"]]
};
var TOOL_PATHS = {
  ids: [
    ...under(["openai.mcp"], [
      ["serverLabel"],
      ["serverUrl"],
      ["connectorId"],
      ["authorization"],
      ["headers", "*"],
      ["allowedTools", "*"],
      ["allowedTools", "toolNames", "*"],
      ["requireApproval"],
      ["requireApproval", "never", "toolNames", "*"]
    ]),
    ["openai.file_search", "vectorStoreIds", "*"],
    ["openai.code_interpreter", "container"],
    ["openai.code_interpreter", "container", "fileIds", "*"],
    ...under(["openai.web_search", "openai.web_search_preview"], [["filters", "allowedDomains", "*"], ["filters", "blockedDomains", "*"]]),
    ["openai.image_generation", "model"],
    ["openai.image_generation", "inputImageMask", "fileId"],
    ["openai.image_generation", "inputImageMask", "imageUrl"],
    ...under(["openai.shell"], [
      ["environment", "type"],
      ["environment", "containerId"],
      ["environment", "fileIds", "*"],
      ["environment", "networkPolicy", "allowedDomains", "*"],
      ["environment", "networkPolicy", "domainSecrets", "**"]
    ]),
    ["openai.custom", "name"],
    ...under(["anthropic.web_search", "anthropic.web_fetch"], [["allowedDomains", "*"], ["blockedDomains", "*"]])
  ],
  numbers: [
    ["openai.file_search", "maxNumResults"],
    ["openai.file_search", "ranking", "scoreThreshold"],
    ["openai.image_generation", "outputCompression"],
    ["openai.image_generation", "partialImages"],
    ...under(["anthropic.web_search", "anthropic.web_fetch"], [["maxUses"]]),
    ["anthropic.web_fetch", "maxContentTokens"],
    ...under(["anthropic.computer"], [["displayWidthPx"], ["displayHeightPx"], ["displayNumber"]])
  ],
  schemas: [["openai.tool_search", "parameters"]]
};
var SETTINGS_PATHS = {
  ids: [
    // the model, the models and providers to route to (OpenRouter's request fields)
    ["model"],
    ["models", "*"],
    ["provider", "**"],
    // OpenAI: the previous response, the conversation, a stored prompt's id and version
    ["previous_response_id"],
    ["conversation"],
    ["conversation", "id"],
    ["prompt", "id"],
    ["prompt", "version"],
    // Anthropic: the container, MCP servers
    ["container"],
    ["container", "id"],
    ["container", "skills", "*", "type"],
    ["container", "skills", "*", "skill_id"],
    ["container", "skills", "*", "version"],
    ["mcp_servers", "*", "type"],
    ["mcp_servers", "*", "name"],
    ["mcp_servers", "*", "url"],
    ["mcp_servers", "*", "authorization_token"],
    ["mcp_servers", "*", "tool_configuration", "allowed_tools", "*"],
    // Google: cached content
    ["cachedContent"],
    ["cached_content"],
    // the names of tools, functions and response formats, and which tool to call
    ["tools", "*", "type"],
    ["tools", "*", "name"],
    ["tools", "*", "function", "name"],
    ["functions", "*", "name"],
    ["response_format", "type"],
    ["response_format", "json_schema", "name"],
    ["text", "format", "type"],
    ["text", "format", "name"],
    ["tool_choice", "**"],
    ["function_call", "**"],
    // OpenAI's built-in tools given in the request: MCP servers and connectors, vector stores, containers, domains
    ...under(["tools"], [
      ["*", "server_label"],
      ["*", "server_url"],
      ["*", "connector_id"],
      ["*", "authorization"],
      ["*", "headers", "*"],
      ["*", "allowed_tools", "**"],
      ["*", "require_approval", "**"],
      ["*", "vector_store_ids", "*"],
      ["*", "container"],
      ["*", "container", "file_ids", "*"],
      ["*", "filters", "allowed_domains", "*"],
      ["*", "filters", "blocked_domains", "*"],
      ["*", "allowed_domains", "*"],
      ["*", "blocked_domains", "*"]
    ]),
    // token ids and their biases; the call's headers (credentials)
    ["logit_bias", "*"],
    ["logitBias", "*"],
    ["headers", "*"]
  ],
  numbers: [
    ...numbersAt([]),
    ["thinking", "budget_tokens"],
    ["thinking", "budgetTokens"],
    ["thinkingConfig", "thinkingBudget"],
    ["thinking_config", "thinking_budget"],
    ...numbersAt(["generationConfig"]),
    ...numbersAt(["generation_config"])
  ],
  schemas: [
    ["response_format", "json_schema", "schema"],
    ["text", "format", "schema"],
    ["tools", "*", "parameters"],
    ["tools", "*", "input_schema"],
    ["tools", "*", "function", "parameters"],
    ["functions", "*", "parameters"],
    ["responseSchema"],
    ["response_schema"],
    ["responseJsonSchema"],
    ["response_json_schema"],
    ["output_format", "schema"],
    ["outputFormat", "schema"],
    ["output_config", "format", "schema"],
    ["outputConfig", "format", "schema"],
    ["generationConfig", "responseSchema"],
    ["generationConfig", "responseJsonSchema"],
    ["generation_config", "response_schema"],
    ["generation_config", "response_json_schema"]
  ]
};
function pathTree(paths) {
  const root = { next: /* @__PURE__ */ new Map() };
  const add = (p, kind) => {
    let n = root;
    for (const k of p) {
      let m = n.next.get(k);
      if (!m) n.next.set(k, m = { next: /* @__PURE__ */ new Map() });
      n = m;
      if (k === "**") n.rest = true;
    }
    n[kind] = true;
  };
  for (const p of paths.ids) add(p, "id");
  for (const p of paths.numbers) add(p, "number");
  for (const p of paths.schemas) add(p, "schema");
  return root;
}
var PATH_TREES = /* @__PURE__ */ new Map([
  ["call", pathTree(CALL_PATHS)],
  ["message", pathTree(MESSAGE_PATHS)],
  ["tools", pathTree(TOOL_PATHS)],
  ["settings", pathTree(SETTINGS_PATHS)]
]);
function pathStep(nodes, key) {
  const out = [];
  const reach = (n) => {
    if (!n) return;
    out.push(n);
    const rest = n.next.get("**");
    if (rest) out.push(rest);
  };
  for (const n of nodes) {
    if (n.rest) out.push(n);
    reach(n.next.get(key));
    reach(n.next.get("*"));
  }
  return out;
}
var librarySchema = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && !isRecord(x) && ("~standard" in x || "_def" in x || "_zod" in x);
var SETTING_RUNTIME = /* @__PURE__ */ new Set([
  "signal",
  "callbacks",
  "configurable",
  "runName",
  "runId",
  "recursionLimit",
  "maxConcurrency",
  "timeout",
  "store",
  "writer",
  "context",
  "ls_structured_output_format"
]);
var mapped = (x, f) => {
  if (Array.isArray(x)) {
    const out2 = x.map((y, i) => f(String(i), y));
    return out2.some((y, i) => y !== x[i]) ? out2 : x;
  }
  if (!isRecord(x)) return x;
  let changed = false;
  const out = {};
  for (const [k, y] of Object.entries(x)) {
    const next = f(k, y);
    if (next !== y) changed = true;
    Object.defineProperty(out, k, { value: next, enumerable: true, writable: true, configurable: true });
  }
  return changed ? out : x;
};
var CACHE_MAX = 256;
var jsonForm = (value) => plainTree(value);
var isBinary = (x) => ArrayBuffer.isView(x) || x instanceof ArrayBuffer || typeof URL === "function" && x instanceof URL || typeof Blob === "function" && x instanceof Blob;
var GONE = /* @__PURE__ */ Symbol("gone");
var runtimeTypes = (() => {
  try {
    const get = globalThis.process?.getBuiltinModule;
    return typeof get === "function" ? get("node:util")?.types : void 0;
  } catch {
    return void 0;
  }
})();
var isProxy = (() => {
  const f = runtimeTypes?.isProxy;
  return typeof f === "function" ? (x) => f(x) : () => false;
})();
var storedAs = (o, k, read) => {
  for (let p = o; p !== null; p = Object.getPrototypeOf(p)) {
    if (isProxy(p)) return false;
    const d = Object.getOwnPropertyDescriptor(p, k);
    if (d !== void 0) return "value" in d && Object.is(d.value, read);
  }
  return read === void 0;
};
var NOT_BOXED = /* @__PURE__ */ Symbol("not boxed");
var unboxed = (() => {
  const t = runtimeTypes;
  const { isBoxedPrimitive: boxed, isNumberObject: num, isStringObject: str, isBooleanObject: bool, isBigIntObject: big } = t ?? {};
  if (boxed && num && str && bool && big)
    return (x) => {
      if (!boxed(x)) return NOT_BOXED;
      if (num(x)) return +x;
      if (str(x)) return String(x);
      if (bool(x)) return Boolean.prototype.valueOf.call(x);
      if (big(x)) return BigInt.prototype.valueOf.call(x);
      return NOT_BOXED;
    };
  const tag = Object.prototype.toString;
  const slot = (f) => {
    try {
      f();
      return true;
    } catch {
      return false;
    }
  };
  return (x) => {
    switch (tag.call(x)) {
      case "[object Number]":
        return slot(() => Number.prototype.valueOf.call(x)) ? +x : NOT_BOXED;
      case "[object String]":
        return slot(() => String.prototype.valueOf.call(x)) ? String(x) : NOT_BOXED;
      case "[object Boolean]":
        return slot(() => Boolean.prototype.valueOf.call(x)) ? Boolean.prototype.valueOf.call(x) : NOT_BOXED;
      case "[object BigInt]":
        return typeof BigInt === "function" && slot(() => BigInt.prototype.valueOf.call(x)) ? BigInt.prototype.valueOf.call(x) : NOT_BOXED;
      default:
        return NOT_BOXED;
    }
  };
})();
var toLength = (v) => {
  const n = typeof v === "number" ? v : +v;
  if (!(n > 0)) return 0;
  return Math.min(Math.trunc(n), Number.MAX_SAFE_INTEGER);
};
function plainTree(value, o = {}) {
  const { how, keep } = o;
  const path = [];
  const open = /* @__PURE__ */ new Set();
  const fail = (why, e) => {
    const at = [o.where ?? "", ...path].filter((p) => p !== "").join(".");
    const cause = e === void 0 ? "" : `: ${e instanceof Error ? e.message : String(e)}`;
    throw new TypeError(`[@newmean-ai/pii] ${at === "" ? "a value of the call" : at} cannot be written as JSON (${why}${cause}), so the call is not sent`);
  };
  const step = (f, why, k) => {
    try {
      return f();
    } catch (e) {
      if (k !== void 0) path.push(k);
      return fail(why, e);
    }
  };
  const read = (x, k) => step(() => x[k], "reading it throws", k);
  const received = /* @__PURE__ */ new Map();
  const within = (inner, outer) => {
    if (!inner || !outer?.received || inner.received) return inner;
    let out2 = received.get(inner);
    if (!out2) received.set(inner, out2 = { ...inner, received: true });
    return out2;
  };
  const memo = how ? void 0 : o.memo;
  const walk = (x, key, slot, fields = false) => {
    if (keep && keep(path, x)) return x;
    if (memo === void 0 || x === null || typeof x !== "object") return build(x, key, slot, fields);
    if (memo.has(x)) {
      const first = memo.get(x);
      return first !== null && typeof first === "object" ? walk(first, key, slot, fields) : first;
    }
    const tree = build(x, key, slot, fields);
    if (tree !== x) memo.set(x, tree);
    return tree;
  };
  const build = (x, key, slot, fields) => {
    let called = false;
    if (x !== null && typeof x === "object" || typeof x === "function" || typeof x === "bigint") {
      const f = step(() => x.toJSON, "reading its toJSON failed");
      if (typeof f === "function") {
        const self = x;
        x = step(() => f.call(self, key), "its toJSON() throws");
        called = true;
      }
    }
    if (x !== null && typeof x === "object") {
      const self = x;
      const b = step(() => unboxed(self), "its valueOf() or toString() throws");
      if (b !== NOT_BOXED) x = b;
    }
    switch (typeof x) {
      case "string":
      case "boolean":
        return x;
      case "number":
        return Number.isFinite(x) ? x : null;
      case "bigint":
        return fail("a BigInt");
      case "undefined":
      case "function":
      case "symbol":
        return GONE;
    }
    if (x === null) return null;
    const obj = x;
    if (open.has(obj)) fail("it refers to itself");
    open.add(obj);
    try {
      return step(() => Array.isArray(obj), "reading it throws") ? list(obj, called, slot) : record(obj, called, slot, fields);
    } finally {
      open.delete(obj);
    }
  };
  const list = (a, called, slot) => {
    const length = read(a, "length");
    const n = step(() => toLength(length), "its length is not a number", "length");
    let fresh = called || isProxy(a) || Object.getPrototypeOf(a) !== Array.prototype || Reflect.ownKeys(a).length !== n + 1;
    const out2 = [];
    for (let i = 0; i < n; i++) {
      const d = fresh ? void 0 : Object.getOwnPropertyDescriptor(a, i);
      const y = read(a, i);
      if (!fresh && (d === void 0 || !("value" in d) || !Object.is(d.value, y))) fresh = true;
      path.push(i);
      let z = walk(y, String(i), slot);
      path.pop();
      if (z === GONE) z = null;
      if (z !== y) fresh = true;
      out2.push(z);
    }
    return fresh ? out2 : a;
  };
  const record = (x, called, slot, top) => {
    const proxy = isProxy(x);
    const own = step(() => Reflect.ownKeys(x), "reading its keys throws");
    const keys = [];
    const descriptors = [];
    let hiddenGetter = false;
    let symbols = false;
    for (const k of own) {
      if (typeof k !== "string") {
        symbols = true;
        continue;
      }
      const d = step(() => Object.getOwnPropertyDescriptor(x, k), "reading its fields throws", k);
      if (d === void 0) continue;
      if (d.enumerable) {
        keys.push(k);
        descriptors.push(d);
      } else if (!("value" in d)) hiddenGetter = true;
    }
    const byName = how !== void 0 && slot !== void 0 && !called;
    let fresh = called || proxy || hiddenGetter;
    let plainProto = true;
    if (!fresh || byName) {
      const proto = step(() => Object.getPrototypeOf(x), "reading its prototype throws");
      plainProto = proto === Object.prototype || proto === null;
      if (!plainProto) fresh = true;
    }
    if (!fresh && symbols)
      fresh = Object.getOwnPropertySymbols(x).some((k) => {
        const d = Object.getOwnPropertyDescriptor(x, k);
        return d !== void 0 && !("value" in d);
      });
    const take = (i) => {
      const y = read(x, keys[i]);
      const d = descriptors[i];
      if (!("value" in d) || !Object.is(d.value, y)) fresh = true;
      return y;
    };
    const byNameFields = byName && !plainProto;
    const first = how !== void 0 && slot !== void 0 && (!top || byNameFields);
    const values = first ? keys.map((_k, i) => take(i)) : [];
    if (byNameFields) {
      for (const k of READ_BY_NAME) {
        if (keys.includes(k)) continue;
        let y;
        try {
          y = x[k];
        } catch {
          continue;
        }
        if (y === void 0 || typeof y === "function" || typeof y === "symbol") continue;
        keys.push(k);
        values.push(y);
      }
    }
    const get = (k) => {
      const i = keys.indexOf(k);
      return i < 0 ? void 0 : values[i];
    };
    let kind;
    let type;
    if (how && top) kind = "fields";
    else if (first) {
      const t = get("type");
      const content = how.shapes.content;
      if (typeof t !== "string") kind = slot.untyped ? "framework" : void 0;
      else if (slot.received && content && !(content.get(t) ?? []).some((f) => get(f) !== void 0 && get(f) !== null)) kind = void 0;
      else if ((slot.types ?? how.shapes.types).has(t)) [kind, type] = ["framework", t];
    }
    const out2 = new Array(keys.length);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const y = first ? values[i] : take(i);
      let z;
      if (kind === "framework" && (k === "data" && type !== void 0 && how.shapes.files.has(type) || k === "url") && isBinary(y)) z = y;
      else {
        const sub = kind === "framework" ? within(how.shapes.slot(type, k), slot) : kind === "fields" ? how.fields.get(k) : void 0;
        path.push(k);
        z = walk(y, k, sub);
        path.pop();
      }
      if (z !== y) fresh = true;
      out2[i] = z;
    }
    if (!fresh) return x;
    const tree = {};
    for (let i = 0; i < keys.length; i++) if (out2[i] !== GONE) Object.defineProperty(tree, keys[i], { value: out2[i], enumerable: true, writable: true, configurable: true });
    return tree;
  };
  const out = walk(value, "", how?.root, how?.fields !== void 0);
  return out === GONE ? void 0 : out;
}
function recordTags(v, record, given, kind) {
  const strings = [];
  const collect = (x) => {
    if (typeof x === "string") strings.push(x);
    else if (Array.isArray(x)) x.forEach(collect);
    else if (isRecord(x)) Object.values(x).forEach(collect);
  };
  collect(record);
  let shown;
  try {
    shown = typeof given === "string" ? given : JSON.stringify(given) ?? "";
  } catch {
    return [];
  }
  const tags = [...new Set(strings.flatMap(vaultTags))].filter((t) => v.value(t) !== void 0 && !shown.includes(t));
  if (tags.length === 0) return tags;
  const only = v.bindings(tags);
  const restored = kind === "answer" && typeof record === "string" ? restoreAnswer(v, record, only) : kind === "text" && typeof record === "string" ? v.restore(record, { only }) : v.restoreValue(record, { only });
  const same = typeof given === "string" ? restored === given : JSON.stringify(restored) === shown;
  return same ? tags : [];
}
var writtenOtherwise = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && !ArrayBuffer.isView(x) && !(x instanceof ArrayBuffer) && (!isRecord(x) || typeof x.toJSON === "function");
var READ_BY_NAME = [
  .../* @__PURE__ */ new Set(["type", "text", "reasoning", "thinking", "input", "args", "arguments", "content", "output", "source", ...[...LANGCHAIN_CONTENT_FIELDS.values()].flat()])
];
var blockForm = (x) => {
  const json = jsonForm(x);
  if (json === x || !isRecord(json) || typeof x.toJSON === "function") return json;
  let out;
  for (const k of READ_BY_NAME) {
    if (Object.prototype.hasOwnProperty.call(json, k)) continue;
    let y;
    try {
      y = x[k];
    } catch {
      continue;
    }
    if (y === void 0 || typeof y === "function" || typeof y === "symbol") continue;
    (out ??= { ...json })[k] = jsonForm(y);
  }
  return out ?? json;
};
function createMasker(options) {
  let redactor = options.redactor === void 0 ? void 0 : Promise.resolve(options.redactor);
  const { vault } = options;
  const r = options.redact;
  if (vault && r && (r.mode !== void 0 && r.mode !== "tag" || r.replace !== void 0 || r.maskChar !== void 0 || r.vault !== void 0 && r.vault !== vault))
    throw new TypeError('[@newmean-ai/pii] a vault numbers the placeholders and restores the answer: `redact` can only be { mode: "tag" } with it');
  const texts = /* @__PURE__ */ new Map();
  const found = /* @__PURE__ */ new Map();
  const ready = () => redactor ??= createRedactor(options.create);
  const stamp = (r2, text) => `${vault?.generation ?? ""}|${r2.sensitivity ?? ""}|${text}`;
  const cached = (cache, key, make) => {
    let out = cache.get(key);
    if (out !== void 0) cache.delete(key);
    else {
      out = make();
      out.catch(() => cache.delete(key));
    }
    cache.set(key, out);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    return out;
  };
  const source = (v, text, c) => {
    const model = c.model === true;
    const kept = model && c.recall !== false ? v.recall(text) : void 0;
    if (typeof kept === "string") return { text: kept, model: true, loose: false, recorded: recordTags(v, kept, text, "answer") };
    return { text, model, loose: model && c.recall !== false };
  };
  const reading = (s) => s.model && (!s.loose || jsonDocument(s.text) !== void 0) ? void 0 : jsonEscapesView(s.text);
  const detected = async (read) => {
    if (read.trim() === "") return [];
    const r2 = await ready();
    if (typeof r2.detect !== "function") throw new TypeError("[@newmean-ai/pii] with a vault, the redactor must have detect()");
    return cached(found, stamp(r2, read), () => r2.detect(read));
  };
  const apply = (v, s, spans, c, through = (() => {
    const view = reading(s);
    return view ? { view, found: [] } : void 0;
  })()) => {
    vaultUnchanged(v, c.generation ?? v.generation);
    const quoted = s.model && !through ? quoteNumbers(s.text, spans, v, s.loose) : void 0;
    if (quoted) {
      s = { ...s, text: quoted.text };
      spans = quoted.found;
    }
    const tags = s.model || c.system ? vaultTags(through ? through.view.text : s.text) : [];
    const keep = s.model ? new Set(tags.filter((t) => v.value(t) !== void 0)) : c.system ? new Set(tags) : void 0;
    const out = redactReadings(s.text, spans, v, { keep, loose: s.loose, through });
    if (c.tags) for (const t of [...out.tags, ...s.recorded ?? []]) c.tags.add(t);
    return s.model && !through ? distinctModelKeys(s.text, out.text) : out.text;
  };
  const distinctModelKeys = (before, after) => {
    if (after === before) return after;
    const was = jsonDocument(before);
    if (!was || !was.some((t) => t.kind === "key")) return after;
    const now = jsonDocument(after);
    if (!now || now.length !== was.length || now.some((t, i) => t.kind !== was[i].kind || t.scope !== was[i].scope)) return after;
    const values = distinctJsonKeys(was, now.map((t) => t.value));
    return values.some((x, i) => x !== now[i].value) ? replaceJsonStrings(after, now, values) : after;
  };
  const leaves = async (v, items, c, detect) => {
    const ctx = { ...c, model: false, generation: c.generation ?? v.generation };
    const apart = items.map((it) => !it.number && it.value !== "" && jsonDocument(it.value) !== void 0 ? masker.received(it.value, c, detect) : void 0);
    for (const p of apart) p?.catch(() => {
    });
    const views = items.map((it, i) => apart[i] || it.number ? void 0 : jsonEscapesView(it.value));
    const starts = [];
    let doc = "";
    items.forEach((it, i) => {
      if (apart[i]) return void starts.push(-1);
      doc += (doc === "" ? "" : "\n") + (it.key !== void 0 && it.key !== "" ? `${it.key}: ` : "");
      starts.push(doc.length);
      doc += views[i]?.text ?? it.value;
    });
    const spans = detect ? await detected(doc) : [];
    const ownSpans = (all) => {
      let p = 0;
      return (a, length) => {
        while (p < all.length && all[p].end <= a) p++;
        const out = [];
        for (let q = p; q < all.length && all[q].start < a + length; q++) {
          if (all[q].end > a) out.push({ ...all[q], start: Math.max(all[q].start, a) - a, end: Math.min(all[q].end, a + length) - a });
        }
        return out;
      };
    };
    const own = ownSpans(spans);
    return Promise.all(items.map((it, i) => {
      if (apart[i]) return apart[i];
      if (it.value === "") return "";
      const view = views[i];
      const mine = own(starts[i], (view ? view.text : it.value).length);
      if (it.number) {
        vaultUnchanged(v, ctx.generation);
        const whole = wholeNumber(v, it.value, ctx);
        if (whole !== void 0) return whole;
        const tag = mine.length > 0 ? tagFound(v, mine[0].label, plainNumber(it.value)) : void 0;
        if (tag !== void 0) c.tags?.add(tag);
        return tag ?? it.value;
      }
      const known = wholeKnown(v, it.value);
      if (known) {
        vaultUnchanged(v, ctx.generation);
        const read = view ? view.text : it.value;
        for (const s of modelValues(read, mine)) {
          const inner = read.slice(s.start, s.end);
          if (inner.trim() !== "" && !v.whole(inner)) tagFound(v, s.label, inner);
        }
        const tag = v.tag(known.label, known.value);
        c.tags?.add(tag);
        return tag;
      }
      const text = { text: it.value, model: false, loose: false };
      return view ? apply(v, text, [], ctx, { view, found: mine }) : apply(v, text, mine, ctx, void 0);
    }));
  };
  const wholeKnown = (v, value) => value === "" ? void 0 : v.whole(value);
  const wholeValue = (v, value, c) => {
    const known = wholeKnown(v, value);
    if (!known) return void 0;
    vaultUnchanged(v, c.generation ?? v.generation);
    const tag = v.tag(known.label, known.value);
    c.tags?.add(tag);
    return tag;
  };
  const wholeNumber = (v, value, c) => {
    const tag = wholeValue(v, value, c);
    if (tag !== void 0 || !value.startsWith("-") || plainNumber(value) === "0") return tag;
    const unsigned = wholeValue(v, value.slice(1), c);
    return unsigned === void 0 ? void 0 : `-${unsigned}`;
  };
  const hideKey = (v, key, c, keep) => key === "" ? key : wholeValue(v, key, c) ?? apply(v, { text: key, model: false, loose: false }, [], keep ? { ...c, system: true } : c);
  const distinctKeys = (before, after) => {
    const used = /* @__PURE__ */ new Set();
    const masked = /* @__PURE__ */ new Set();
    const all = new Set(after);
    const next = /* @__PURE__ */ new Map();
    const first = /* @__PURE__ */ new Map();
    return after.map((key, i) => {
      const earlier = first.get(before[i]);
      if (earlier !== void 0) return earlier;
      let out = key;
      if (used.has(key) && (key !== before[i] || masked.has(key))) {
        let n = next.get(key) ?? 2;
        while (used.has(`${key} #${n}`) || all.has(`${key} #${n}`)) n++;
        next.set(key, n + 1);
        out = `${key} #${n}`;
      }
      used.add(out);
      if (key !== before[i]) masked.add(key);
      first.set(before[i], out);
      return out;
    });
  };
  const distinctJsonKeys = (tokens, values) => {
    const byObject = /* @__PURE__ */ new Map();
    tokens.forEach((t, i) => {
      if (t.kind !== "key") return;
      const at = byObject.get(t.scope ?? 0);
      if (at) at.push(i);
      else byObject.set(t.scope ?? 0, [i]);
    });
    for (const at of byObject.values()) {
      if (at.length < 2) continue;
      const fixed = distinctKeys(at.map((i) => tokens[i].value), at.map((i) => values[i]));
      at.forEach((i, n) => values[i] = fixed[n]);
    }
    return values;
  };
  const hideText = (v, text, c) => {
    const ctx = { ...c, system: true };
    const tokens = jsonDocument(text);
    if (!tokens) return apply(v, { text, model: false, loose: false }, [], ctx);
    const value = (t) => t.kind === "number" ? wholeNumber(v, t.value, ctx) ?? t.value : t.kind === "key" ? hideKey(v, t.value, ctx, true) : wholeValue(v, t.value, ctx) ?? (t.value === "" ? "" : hideText(v, t.value, c));
    return replaceJsonStrings(text, tokens, distinctJsonKeys(tokens, tokens.map(value)));
  };
  const masker = {
    mask(text, c = {}) {
      if (text === "") return Promise.resolve(text);
      if (!vault) return ready().then((r2) => cached(texts, stamp(r2, text), () => r2.redact(text, options.redact).then((x) => x.text)));
      const ctx = { ...c, generation: c.generation ?? vault.generation };
      const s = source(vault, text, ctx);
      const view = reading(s);
      return detected(view ? view.text : s.text).then((spans) => view ? apply(vault, s, [], ctx, { view, found: spans }) : apply(vault, s, spans, ctx, void 0));
    },
    hide(text, c = {}) {
      if (!vault || text === "") return text;
      return c.system ? hideText(vault, text, c) : apply(vault, source(vault, text, c), [], c);
    },
    async value(value, c = {}, detect) {
      if (typeof value === "string") {
        const tag = vault && wholeValue(vault, value, c);
        if (tag) return tag;
        return detect ? masker.mask(value, c) : masker.hide(value, c);
      }
      if (typeof value === "number" && vault && Number.isFinite(value)) return wholeNumber(vault, String(value), c) ?? value;
      if (value === null || typeof value !== "object") return value;
      if (Array.isArray(value)) return Promise.all(value.map((x) => masker.value(x, c, detect)));
      if (isRecord(value)) return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, x]) => [k, await masker.value(x, c, detect)])));
      return masker.value(plainTree(value), c, detect);
    },
    async json(text, c = {}, detect) {
      const tokens = jsonStringValues(text);
      if (!tokens) return detect ? masker.mask(text, c) : masker.hide(text, c);
      if (vault && c.model !== true) return masker.received(text, c, detect);
      const all = (jsonTokens(text) ?? []).filter((t) => t.kind !== "key");
      const values = all.map((t) => t.kind === "number" ? (vault && wholeNumber(vault, t.value, c)) ?? t.value : masker.value(t.value, c, detect));
      return replaceJsonStrings(text, all, await Promise.all(values));
    },
    async received(text, c = {}, detect) {
      const tokens = vault ? jsonDocument(text) : void 0;
      if (vault && tokens) {
        const values = tokens.filter((t) => t.kind !== "key");
        const masked = await leaves(vault, values.map((t) => ({ key: t.key, value: t.value, number: t.kind === "number" })), c, detect);
        let i = 0;
        return replaceJsonStrings(text, tokens, distinctJsonKeys(tokens, tokens.map((t) => t.kind === "key" ? hideKey(vault, t.value, c, false) : masked[i++])));
      }
      return detect ? masker.mask(text, c) : masker.hide(text, c);
    },
    sweep(value, c, how) {
      if (!vault || vault.size === 0) return value;
      const v = vault;
      const ctx = { ...c, generation: c?.generation ?? v.generation };
      const { shapes } = how;
      const holds = (s) => v.find(s).some((h) => h.value.length >= 6);
      const data = (x) => binary(x) && !holds(x) && !escapedReadings(x).some((r2) => holds(r2.text));
      const text = (x) => x === "" ? x : wholeValue(v, x, ctx) ?? (data(x) ? x : hideText(v, x, ctx));
      const fieldIsData = (kind, k) => kind === "data" || (kind === "foreign" ? !OPTIONS.has(k) : kind === "fields" && !how.fields.has(k));
      const received = /* @__PURE__ */ new Map();
      const within = (inner, outer) => {
        if (!inner || !outer?.received || inner.received) return inner;
        let out = received.get(inner);
        if (!out) received.set(inner, out = { ...inner, received: true });
        return out;
      };
      const walk = (x, slot) => {
        if (typeof x === "string") return text(x);
        if (typeof x === "number" && !slot && Number.isFinite(x)) return wholeNumber(v, String(x), ctx) ?? x;
        if (Array.isArray(x)) {
          const out = x.map((y) => walk(y, slot));
          return out.some((y, i) => y !== x[i]) ? out : x;
        }
        if (!isRecord(x) || typeof x.toJSON === "function") return opaque(x, slot);
        if (!slot) return fields(x, "data", void 0);
        if (typeof x.type !== "string") return fields(x, slot.untyped ? "framework" : "data", void 0, slot);
        if (slot.received && shapes.content && !carriesContent(x, shapes.content)) return fields(x, "data", void 0);
        if (!(slot.types ?? shapes.types).has(x.type)) return fields(x, "foreign", void 0);
        return SIGNED.has(x.type) ? x : fields(x, "framework", x.type, slot);
      };
      const opaque = (x, slot) => {
        if (x === null || typeof x !== "object" || ArrayBuffer.isView(x) || x instanceof ArrayBuffer) return x;
        const json = plainTree(x, slot ? { how: { shapes, root: slot } } : {});
        return json === x ? x : walk(json, slot);
      };
      const fields = (x, kind, type, slot) => {
        let changed = false;
        const out = {};
        const entries = Object.entries(x);
        const hidden = (k) => kind === "framework" ? !FRAME_KEYS.has(k) : fieldIsData(kind, k);
        const keys = entries.some(([k]) => hidden(k)) ? distinctKeys(entries.map(([k]) => k), entries.map(([k]) => hidden(k) ? hideKey(v, k, ctx, true) : k)) : entries.map(([k]) => k);
        for (const [n, [k, y]] of entries.entries()) {
          const key = keys[n];
          let next;
          if (kind !== "framework")
            next = fieldIsData(kind, k) ? walk(y, void 0) : kind === "fields" ? walk(y, how.fields.get(k)) : k === "providerOptions" ? masker.options(y, ctx, true) : y;
          else if (NOT_TEXT.has(k) && (k !== "name" || type === void 0 || shapes.named.has(type)) && !(k === "id" && slot?.received && !slot.ids && x.source_type !== "id")) next = y;
          else if (k === "providerOptions") next = masker.options(y, ctx, true);
          else if (k === "data" && type !== void 0 && shapes.files.has(type) && y !== null && typeof y === "object" && !isRecord(y) && !Array.isArray(y)) next = y;
          else if (k === "data" && type !== void 0 && shapes.files.has(type) && typeof y === "string" && fileUrl(y)) next = wholeValue(v, y, ctx) ?? y;
          else next = walk(y, within(shapes.slot(type, k), slot));
          Object.defineProperty(out, key, { value: next, enumerable: true, writable: true, configurable: true });
          if (key !== k || next !== y) changed = true;
        }
        return changed ? out : x;
      };
      if (how.fields && isRecord(value)) return fields(value, "fields", void 0);
      return walk(value, how.root);
    },
    schema(schema, c = {}, keepTitle = false) {
      if (!vault) return schema;
      const tree = plainTree(schema, { where: "schema", memo: c.trees });
      if (vault.size === 0) return tree;
      const v = vault;
      const ctx = { ...c, generation: c.generation ?? v.generation };
      const text = (x) => x === "" ? x : wholeValue(v, x, ctx) ?? hideText(v, x, ctx);
      const example = (x) => {
        if (typeof x === "string") return text(x);
        if (typeof x === "number" && Number.isFinite(x)) return wholeNumber(v, String(x), ctx) ?? x;
        return mapped(x, (_k, y) => example(y));
      };
      const sub = (x) => Array.isArray(x) ? mapped(x, (_i, s) => sub(s)) : walk(x, false);
      const walk = (x, top) => !isRecord(x) ? x : mapped(x, (k, y) => {
        if (SCHEMA_TEXT.has(k)) return typeof y === "string" ? k === "title" && top && keepTitle ? y : text(y) : y;
        if (SCHEMA_EXAMPLES.has(k)) return example(y);
        if (SCHEMA_MAPS.has(k)) return mapped(y, (_name, s) => sub(s));
        if (SCHEMA_SUBSCHEMAS.has(k)) return sub(y);
        return y;
      });
      return walk(tree, true);
    },
    options(value, c = {}, message = false, top = "providers", strings) {
      if (!vault) return value;
      const v = vault;
      const ctx = { ...c, generation: c.generation ?? v.generation };
      const empty = v.size === 0;
      const text = (x) => x === "" || empty ? x : wholeValue(v, x, ctx) ?? hideText(v, x, ctx);
      const name = top === "settings" ? "modelSettings" : top === "tools" ? "tools" : "providerOptions";
      const tree0 = PATH_TREES.get(top === "providers" ? message ? "message" : "call" : top);
      const path = [];
      const number = (x) => {
        const tag = empty || !Number.isFinite(x) ? void 0 : wholeNumber(v, String(x), ctx);
        if (tag === void 0) return x;
        if (strings?.(path))
          throw new TypeError(`[@newmean-ai/pii] ${[name, ...path].join(".")} is a number the vault holds, where the provider's adapter takes only a string; a placeholder would turn a request it refuses into one it sends, so the call is not sent`);
        return tag;
      };
      const reached = (p) => {
        let nodes = [tree0];
        for (const k of p) nodes = pathStep(nodes, String(k));
        return nodes;
      };
      const tree = plainTree(value, {
        where: name,
        memo: c.trees,
        keep: (p, y) => {
          if (y === null || typeof y !== "object" || p.length === 0) return false;
          if (top === "settings" && p.length === 1 && SETTING_RUNTIME.has(String(p[0]))) return true;
          const nodes = reached(p);
          return nodes.some((n) => n.rest && n.id) || librarySchema(y) && nodes.some((n) => n.schema);
        }
      });
      const walk = (x, nodes) => {
        if (nodes.some((n) => n.rest && n.id)) return x;
        const id = nodes.some((n) => n.id);
        if (typeof x === "string") return id ? x : text(x);
        if (typeof x === "number") return id || nodes.some((n) => n.number) ? x : number(x);
        if (x === null || typeof x !== "object") return x;
        if (nodes.some((n) => n.schema)) return isRecord(x) ? masker.schema(x, ctx) : x;
        if (Array.isArray(x)) return mapped(x, (i, y) => inside(i, () => walk(y, pathStep(nodes, i))));
        if (!isRecord(x)) return x;
        const named = (key) => message && top === "providers" && path.length === 1 && key === "name";
        const entries = Object.entries(x);
        const steps = entries.map(([key]) => pathStep(nodes, key));
        const kept = (key, n) => steps[n].length > 0 || named(key) || top === "tools" && path.length === 0;
        const keys = empty ? entries.map(([key]) => key) : distinctKeys(entries.map(([key]) => key), entries.map(([key], n) => kept(key, n) ? key : hideKey(v, key, ctx, true)));
        let changed = false;
        const out = {};
        entries.forEach(([key, y], n) => {
          let next;
          if (top === "settings" && path.length === 0 && SETTING_RUNTIME.has(key)) next = y;
          else if (named(key) && typeof y === "string") next = masker.name(y, c);
          else next = inside(key, () => walk(y, steps[n]));
          if (next !== y || keys[n] !== key) changed = true;
          Object.defineProperty(out, keys[n], { value: next, enumerable: true, writable: true, configurable: true });
        });
        return changed ? out : x;
      };
      const inside = (k, f) => {
        path.push(k);
        try {
          return f();
        } finally {
          path.pop();
        }
      };
      return walk(tree, [tree0]);
    },
    name(name, c = {}) {
      if (!vault || vault.size === 0 || name === "") return name;
      const v = vault;
      const ctx = { ...c, tags: void 0, generation: c.generation ?? v.generation };
      const whole = wholeValue(v, name, ctx);
      if (whole !== void 0) return bareTags(name, whole);
      const hidden = bareTags(name, hideText(v, name, ctx));
      const read = nameReading(name);
      if (!read) return hidden;
      const words = (value) => /\s/u.test(value);
      const own = v.find(name, { variants: true });
      const known = v.whole(read.text);
      const hits = known && words(known.value) ? [{ start: 0, end: read.text.length, label: known.label, value: known.value }] : v.find(read.text, { variants: true }).filter((h) => words(h.value));
      let out = "";
      let last = 0;
      let k = 0;
      for (const h of hits) {
        const a = read.map[h.start];
        const b = read.map[h.end];
        while (k < own.length && own[k].end <= a) k++;
        if (a < last || k < own.length && own[k].start < b) continue;
        vaultUnchanged(v, ctx.generation);
        out += name.slice(last, a) + bareTags("", v.tag(h.label, h.value));
        last = b;
      }
      if (last === 0) return hidden;
      out += name.slice(last);
      return bareTags(out, hideText(v, out, ctx));
    },
    async data(value, c = {}, detect) {
      const data = plainTree(value);
      if (!vault) return masker.value(data, c, detect);
      const items = [];
      const leaf = (v2) => typeof v2 === "string" || typeof v2 === "number" && Number.isFinite(v2);
      const collect = (v2, key) => {
        if (leaf(v2)) items.push({ key, value: String(v2), number: typeof v2 === "number" });
        else if (Array.isArray(v2)) for (const x of v2) collect(x, key);
        else if (isRecord(v2)) for (const [k, x] of Object.entries(v2)) collect(x, k);
      };
      collect(data);
      const masked = await leaves(vault, items, c, detect);
      const v = vault;
      let i = 0;
      const rebuild = (x) => {
        if (leaf(x)) {
          const m = masked[i++];
          return typeof x === "number" && m === String(x) ? x : m;
        }
        if (Array.isArray(x)) return x.map(rebuild);
        if (!isRecord(x)) return x;
        const entries = Object.entries(x);
        const keys = distinctKeys(entries.map(([k]) => k), entries.map(([k]) => hideKey(v, k, c, false)));
        return Object.fromEntries(entries.map(([, y], n) => [keys[n], rebuild(y)]));
      };
      return rebuild(data);
    }
  };
  return masker;
}
function toolTest(rt) {
  if (typeof rt === "function") return (n) => typeof n === "string" && rt(n);
  const names = new Set(typeof rt === "string" ? [rt] : rt ?? []);
  return (n) => typeof n === "string" && names.has(n);
}

export {
  LANGCHAIN_TYPES,
  AI_SDK_SHAPES,
  AI_SDK_MESSAGE,
  carriesContent,
  LANGCHAIN_SHAPES,
  LANGCHAIN_CONTENT,
  LANGCHAIN_RECEIVED,
  LANGCHAIN_USER,
  LANGCHAIN_TOOL_CALLS,
  LANGCHAIN_KWARGS,
  relaxedSchema,
  librarySchema,
  storedAs,
  plainTree,
  recordTags,
  writtenOtherwise,
  blockForm,
  createMasker,
  toolTest
};
//# sourceMappingURL=chunk-L6NWQOQJ.js.map
