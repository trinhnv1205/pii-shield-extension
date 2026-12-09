import {
  AI_SDK_MESSAGE,
  AI_SDK_SHAPES,
  createMasker,
  plainTree,
  recordTags,
  relaxedSchema,
  storedAs,
  toolTest
} from "./chunk-L6NWQOQJ.js";
import {
  jsonDocument,
  restoreAnswer,
  restoreJson,
  vaultUnchanged
} from "./chunk-ADEZSD6S.js";

// src/ai-sdk.ts
var toolKey = (id) => typeof id === "string" ? `\uE000tool-call:${id}` : void 0;
var parseJson = (s) => {
  if (typeof s !== "string") return s;
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
};
var OPENAI_STRINGS = [{ paths: [["user"], ["safetyIdentifier"], ["promptCacheKey"]] }, { paths: [["metadata", "*"]], endpoints: /\.(chat|completion)$/ }];
var ADAPTER_STRINGS = new Map(Object.entries({
  openai: OPENAI_STRINGS,
  azure: OPENAI_STRINGS,
  anthropic: [{ paths: [["metadata", "userId"]] }]
}));
var adapterStrings = (model) => {
  const id = model?.provider;
  if (typeof id !== "string") return void 0;
  const own = id.split(".")[0].trim();
  const reads = /* @__PURE__ */ new Set([own, ...own === "azure" || own === "openai" ? ["openai"] : []]);
  return (path) => reads.has(path[0]) && (ADAPTER_STRINGS.get(path[0]) ?? []).some(
    (f) => (!f.endpoints || f.endpoints.test(id)) && f.paths.some((p) => p.length === path.length - 1 && p.every((k, i) => k === "*" || k === path[i + 1]))
  );
};
function piiMiddleware(options = {}) {
  const { vault } = options;
  const roles = new Set(options.roles ?? (vault ? ["user", "assistant", "tool"] : ["user"]));
  const masker = createMasker(options);
  const restoresTool = toolTest(options.restoreTools);
  const issued = /* @__PURE__ */ new WeakMap();
  const maskMessage = async (message, call) => {
    if (message === null || typeof message !== "object") return message;
    const detect = roles.has(message.role);
    if (!detect && !vault) return message;
    const model = message.role === "assistant";
    const system = message.role === "system";
    const c = model ? { ...call, model: true } : system ? { ...call, system: true } : call;
    const wrote = async (s) => detect ? masker.mask(s, c) : masker.hide(s, c);
    const got = (s) => masker.received(s, call, detect);
    const str = model || system ? wrote : got;
    const part = async (p) => {
      if (p === null || typeof p !== "object") return p;
      if (p.type === "reasoning" && typeof p.text === "string" && vault && model) {
        const written = vault.recall(p.text);
        if (typeof written === "string") {
          if (options.restoreReasoning) for (const t of recordTags(vault, written, p.text, "text")) call.tags?.add(t);
          return written === p.text ? p : { ...p, text: written };
        }
      }
      if ((p.type === "text" || p.type === "reasoning") && typeof p.text === "string") return { ...p, text: await str(p.text) };
      const inline = p.data;
      if (inline && typeof inline === "object" && inline.type === "text" && typeof inline.text === "string") return { ...p, data: { ...inline, text: await got(inline.text) } };
      const o = p.output;
      if ((p.type === "tool-result" || p.type === "tool-error") && o && typeof o === "object") {
        if ((o.type === "text" || o.type === "error-text") && typeof o.value === "string") return { ...p, output: { ...o, value: await got(o.value) } };
        if (o.type === "json" || o.type === "error-json") return { ...p, output: { ...o, value: await masker.data(o.value, call, detect) } };
        if (o.type === "execution-denied" && typeof o.reason === "string") return { ...p, output: { ...o, reason: await got(o.reason) } };
        if (o.type === "content" && Array.isArray(o.value)) {
          const item = async (x) => x?.type === "text" && typeof x.text === "string" ? { ...x, text: await got(x.text) } : part(x);
          return { ...p, output: { ...o, value: await Promise.all(o.value.map(item)) } };
        }
      }
      if (p.type === "tool-approval-response" && typeof p.reason === "string") return { ...p, reason: await got(p.reason) };
      if (vault && p.type === "tool-call" && p.input !== void 0) {
        const key = toolKey(p.toolCallId);
        const written = key !== void 0 ? vault.recall(key) : void 0;
        if (written !== void 0) for (const t of recordTags(vault, written, parseJson(p.input), "value")) call.tags?.add(t);
        const input = written !== void 0 ? masker.value(written, { ...c, model: true, recall: false }, detect) : masker.value(p.input, { ...c, model: true }, detect);
        return { ...p, input: await input };
      }
      return p;
    };
    const { content } = message;
    if (typeof content === "string") return { ...message, content: await str(content) };
    if (Array.isArray(content)) return { ...message, content: await Promise.all(content.map(part)) };
    return message;
  };
  const callFields = (params, c, model) => {
    const out = {};
    if (params === null || typeof params !== "object") return out;
    const placeholders = c.tags !== void 0 && c.tags.size > 0;
    const text = (x) => masker.options(x, c);
    const schema = (x) => masker.schema(x, c);
    const fields = (x, f) => {
      if (x === null || typeof x !== "object" || Array.isArray(x)) return x;
      const o = x;
      let next = o;
      for (const [k, g] of Object.entries(f)) {
        const given = o[k];
        if (given === void 0) continue;
        const y = g(given);
        if (y !== given || !storedAs(o, k, given)) next = { ...next, [k]: y };
      }
      return next;
    };
    const examples = (x) => masker.schema({ examples: x }, c).examples;
    const args = (id) => (x) => {
      const kind = typeof id === "string" ? id.replace(/_\d{8}$/, "") : "";
      const wrapped = { [kind]: x };
      const out2 = masker.options(wrapped, c, false, "tools");
      return out2 === wrapped ? x : out2[kind];
    };
    const tool = (t) => fields(t, { description: text, inputSchema: schema, inputExamples: examples, providerOptions: text, args: args(t?.id) });
    const { tools, responseFormat, providerOptions } = params;
    if (Array.isArray(tools)) {
      const given = tools.map((t) => t);
      const masked = given.map(tool);
      if (masked.some((t, i) => t !== given[i]) || given.some((t, i) => !storedAs(tools, String(i), t))) out.tools = masked;
    }
    let format = fields(responseFormat, { description: text, schema });
    const options2 = masker.options(providerOptions, c, false, "providers", adapterStrings(model));
    if (options2 !== providerOptions) out.providerOptions = options2;
    if (placeholders) format = fields(format, { schema: relaxedSchema });
    if (format !== responseFormat) out.responseFormat = format;
    return out;
  };
  const middleware = {
    specificationVersion: options.specificationVersion ?? "v3",
    async transformParams({ params, model }) {
      const given = params?.prompt;
      if (!Array.isArray(given)) return params;
      const prompt = vault ? given.map((m, i) => plainTree(m, { how: { shapes: AI_SDK_SHAPES, root: AI_SDK_MESSAGE }, where: `prompt.${i}` })) : given;
      const call = { generation: vault?.generation, tags: /* @__PURE__ */ new Set() };
      let masked;
      for (; ; ) {
        const known = vault?.size;
        call.tags.clear();
        masked = await Promise.all(prompt.map((m) => maskMessage(m, call)));
        masked = masked.map((m) => masker.sweep(m, call, { shapes: AI_SDK_SHAPES, root: AI_SDK_MESSAGE }));
        if (!vault || vault.size === known) break;
      }
      const out = { ...params, ...vault ? callFields(params, call, model) : {}, prompt: masked };
      if (vault) {
        vaultUnchanged(vault, call.generation);
        const json = params?.responseFormat?.type === "json";
        issued.set(out, { generation: vault.generation, values: vault.bindings(call.tags), json });
      }
      return out;
    }
  };
  if (vault) {
    const scope = (params) => (params !== null && typeof params === "object" ? issued.get(params) : void 0) ?? { generation: -1, values: /* @__PURE__ */ new Map() };
    const restoreInput = (input, call) => typeof input === "string" ? restoreJson(vault, input, call.values) : vault.restoreValue(input, { only: call.values });
    const wrote = (key, written, call) => {
      if (key !== void 0 && key !== "") vault.remember(key, written, call.generation);
    };
    const restoreText = (text, call, answer = true) => {
      let restored;
      if (!answer) restored = vault.restore(text, { only: call.values });
      else if (call.json && !jsonDocument(text) && !/^\s*"/.test(text)) {
        const restorer = vault.restorer({ only: call.values, json: true });
        restored = restorer.push(text) + restorer.flush();
      } else restored = restoreAnswer(vault, text, call.values);
      wrote(restored, text, call);
      return restored;
    };
    const restoreCall = (p, call) => {
      wrote(toolKey(p.toolCallId), parseJson(p.input), call);
      return restoresTool(p.toolName) ? { ...p, input: restoreInput(p.input, call) } : p;
    };
    middleware.wrapGenerate = async ({ doGenerate, params }) => {
      const call = scope(params);
      const result = await doGenerate();
      if (!result || typeof result !== "object" || !Array.isArray(result.content)) return result;
      const content = result.content.map((p) => {
        if (p === null || typeof p !== "object") return p;
        if (p.type === "text" && typeof p.text === "string") return { ...p, text: restoreText(p.text, call) };
        if (p.type === "reasoning" && typeof p.text === "string") {
          if (options.restoreReasoning) return { ...p, text: restoreText(p.text, call, false) };
          wrote(p.text, p.text, call);
        }
        if (p.type === "tool-call" && p.input !== void 0) return restoreCall(p, call);
        return p;
      });
      return { ...result, content };
    };
    middleware.wrapStream = async ({ doStream, params }) => {
      const call = scope(params);
      const result = await doStream();
      if (!result || typeof result !== "object" || !(result.stream instanceof ReadableStream)) return result;
      const open = /* @__PURE__ */ new Map();
      const toolNames = /* @__PURE__ */ new Map();
      const toolInputs = /* @__PURE__ */ new Map();
      const restoring = (type, id) => type === "text-delta" || type === "reasoning-delta" && options.restoreReasoning || type === "tool-input-delta" && restoresTool(toolNames.get(id));
      const END = { "text-end": "text-delta", "reasoning-end": "reasoning-delta" };
      const finish = (key, controller) => {
        const o = open.get(key);
        if (!o) return;
        open.delete(key);
        const rest = o.restorer ? o.restorer.flush() : "";
        if (rest !== "") controller.enqueue({ type: o.type, id: o.id, delta: rest });
        wrote(o.out + rest, o.raw, call);
      };
      const finishInput = (id, controller) => {
        const raw = toolInputs.get(id);
        if (raw === void 0) return;
        toolInputs.delete(id);
        const delta = restoreJson(vault, raw, call.values);
        if (delta !== "") controller.enqueue({ type: "tool-input-delta", id, delta });
      };
      const stream = result.stream.pipeThrough(
        new TransformStream({
          transform(part, controller) {
            const type = typeof part?.type === "string" ? part.type : "";
            if (type === "tool-input-start") toolNames.set(part.id, part.toolName);
            if (type === "tool-input-delta" && typeof part.delta === "string" && restoring(type, part.id)) {
              toolInputs.set(part.id, (toolInputs.get(part.id) ?? "") + part.delta);
              return;
            }
            if ((type === "text-delta" || type === "reasoning-delta") && typeof part.delta === "string") {
              const key = `${type}:${String(part.id)}`;
              let o = open.get(key);
              if (!o) {
                const restorer = restoring(type, part.id) ? vault.restorer({ only: call.values, json: type === "text-delta" && call.json === true }) : null;
                open.set(key, o = { restorer, type, id: part.id, raw: "", out: "" });
              }
              o.raw += part.delta;
              const delta = o.restorer ? o.restorer.push(part.delta) : part.delta;
              o.out += delta;
              if (delta !== "") controller.enqueue({ ...part, delta });
              return;
            }
            if (type === "tool-input-end") finishInput(part.id, controller);
            else if (type in END) finish(`${END[type]}:${String(part.id)}`, controller);
            else if (type === "tool-call" && part.input !== void 0) return controller.enqueue(restoreCall(part, call));
            controller.enqueue(part);
          },
          flush(controller) {
            for (const key of [...open.keys()]) finish(key, controller);
            for (const id of [...toolInputs.keys()]) finishInput(id, controller);
          }
        })
      );
      return { ...result, stream };
    };
  }
  return middleware;
}
export {
  piiMiddleware
};
//# sourceMappingURL=ai-sdk.js.map
