import {
  LANGCHAIN_CONTENT,
  LANGCHAIN_KWARGS,
  LANGCHAIN_RECEIVED,
  LANGCHAIN_SHAPES,
  LANGCHAIN_TOOL_CALLS,
  LANGCHAIN_TYPES,
  LANGCHAIN_USER,
  blockForm,
  carriesContent,
  createMasker,
  librarySchema,
  plainTree,
  recordTags,
  relaxedSchema,
  storedAs,
  toolTest,
  writtenOtherwise
} from "./chunk-L6NWQOQJ.js";
import {
  isRecord,
  restoreAnswer,
  restoreJson,
  vaultUnchanged
} from "./chunk-ADEZSD6S.js";

// src/langchain.ts
import { AIMessage, createMiddleware, HumanMessage, ProviderStrategy, SystemMessage, ToolMessage, ToolStrategy } from "langchain";
import { convertToOpenAITool } from "@langchain/core/utils/function_calling";
import { toJsonSchema } from "@langchain/core/utils/json_schema";
import { RunnableLambda } from "@langchain/core/runnables";
var REASONING_FIELDS = { reasoning: "reasoning", thinking: "thinking" };
var INPUT_FIELDS = ["input", "args", "arguments"];
var RESULT_FIELDS = ["content", "output"];
var isTyped = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && typeof v.type === "string";
var isBlock = (v) => isTyped(v) && LANGCHAIN_TYPES.has(v.type);
var isReceivedBlock = (v) => isTyped(v) && carriesContent(v);
var asWritten = (v) => writtenOtherwise(v) ? blockForm(v) : v;
async function mapBlock(b, walk) {
  let out = b;
  if (typeof b.text === "string") out = { ...out, text: await walk.text(b.text, b.type === "reasoning" || b.type === "thinking" ? "reasoning" : "text") };
  const field = typeof b.type === "string" ? REASONING_FIELDS[b.type] : void 0;
  if (field && typeof b[field] === "string") out = { ...out, [field]: await walk.text(b[field], "reasoning") };
  const id = typeof b.call_id === "string" ? b.call_id : b.id;
  if (walk.input) {
    for (const k of INPUT_FIELDS) if (b[k] !== void 0 && b[k] !== null) out = { ...out, [k]: await walk.input(b[k], id) };
  }
  if (walk.result) {
    const received = walk.received ?? ((s) => walk.text(s, "text"));
    const inner = { ...walk, text: received, input: walk.result };
    const block = walk.model ? isBlock : isReceivedBlock;
    const item = (x) => {
      const v = asWritten(x);
      return typeof v === "string" ? received(v) : block(v) ? mapBlock(v, inner) : walk.result(v);
    };
    const src = b.source;
    if (isTyped(src) && src.type === "text" && typeof src.data === "string") out = { ...out, source: { ...src, data: await received(src.data) } };
    else if (isTyped(src) && Array.isArray(src.content)) out = { ...out, source: { ...src, content: await Promise.all(src.content.map(item)) } };
    for (const k of RESULT_FIELDS) {
      const v = b[k];
      if (v === void 0 || v === null) continue;
      const holdsBlocks = LANGCHAIN_SHAPES.slot(b.type, k) !== void 0;
      if (!holdsBlocks) out = { ...out, [k]: typeof v === "string" ? await received(v) : await walk.result(v) };
      else out = { ...out, [k]: Array.isArray(v) && v.some((x) => block(asWritten(x))) ? await Promise.all(v.map(item)) : await item(v) };
    }
  }
  return out;
}
async function mapContent(content, walk, all) {
  if (typeof content === "string") return walk.text(content, "text");
  if (!Array.isArray(content)) return content;
  const items = all && content.some(writtenOtherwise) ? content.map(asWritten) : content;
  const block = walk.model ? isTyped : isReceivedBlock;
  if (all && walk.result && items.some((x) => x !== null && typeof x === "object") && !items.some(block)) return walk.result(items);
  return Promise.all(
    items.map(async (block2) => {
      if (!all) {
        const b = block2;
        return b && typeof b === "object" && b.type === "text" && typeof b.text === "string" ? { ...b, text: await walk.text(b.text, "text") } : block2;
      }
      if (typeof block2 === "string") return walk.text(block2, "text");
      if (block2 === null || typeof block2 !== "object") return block2;
      if (!walk.model && !isReceivedBlock(block2)) return walk.result ? walk.result(block2) : block2;
      return isTyped(block2) ? mapBlock(block2, walk) : walk.result ? walk.result(block2) : block2;
    })
  );
}
var same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
function restoreData(v, x, values) {
  if (typeof x === "string") return v.restore(x, { only: values });
  if (Array.isArray(x)) return x.map((y) => restoreData(v, y, values));
  if (!isRecord(x)) return x;
  const entries = Object.entries(x);
  const before = new Set(entries.map(([k]) => k));
  const used = /* @__PURE__ */ new Set();
  const out = {};
  for (const [k, y] of entries) {
    const restored = v.restore(k, { only: values });
    const key = restored !== k && (before.has(restored) || used.has(restored)) ? k : restored;
    used.add(key);
    Object.defineProperty(out, key, { value: restoreData(v, y, values), enumerable: true, writable: true, configurable: true });
  }
  return out;
}
var toolName = (t) => {
  if (t === null || typeof t !== "object") return void 0;
  const d = t;
  return d.function !== null && typeof d.function === "object" ? d.function.name : d.name;
};
function bindingModel(model, before, after) {
  if (model === null || typeof model !== "object") return void 0;
  const m = model;
  if (typeof m.bindTools === "function") {
    const own = m.bindTools;
    const bindTools = (tools, options) => {
      const bound = own.call(model, ...before(Array.isArray(tools) ? tools : [], options ?? {}));
      return bound instanceof Promise ? bound.then(after) : after(bound);
    };
    return Object.create(model, { bindTools: { value: bindTools, writable: true, configurable: true } });
  }
  const inner = m.bound === void 0 ? void 0 : bindingModel(m.bound, before, after);
  return inner === void 0 ? void 0 : Object.create(model, { bound: { value: inner, writable: true, configurable: true } });
}
var isKwargs = (k) => k !== "lc_kwargs" && /kwargs$/i.test(k);
var strategyOf = (f) => {
  if (f instanceof ToolStrategy) return "tool";
  if (f instanceof ProviderStrategy) return "provider";
  if (f === null || typeof f !== "object") return void 0;
  const name = f.constructor?.name;
  if (name === "ToolStrategy" && "schema" in f && "tool" in f) return "tool";
  if (name === "ProviderStrategy" && "schema" in f) return "provider";
  return void 0;
};
var TOOL_FIELDS = ["name", "description", "schema"];
var MAKERS = ["bindTools", "withConfig", "bind", "withStructuredOutput", "_getModelInstance"];
var isChatModel = (v) => v !== null && typeof v === "object" && typeof v.invocationParams === "function" && typeof v._generate === "function";
function heldFields(model, held, made = true, at = "", seen = /* @__PURE__ */ new Set()) {
  if (model === null || typeof model !== "object" || seen.has(model)) return [];
  seen.add(model);
  const m = model;
  const name = (k) => at === "" ? k : `${at}.${k}`;
  if (typeof m._getModelInstance === "function") return made ? [at === "" ? "(the model initChatModel makes)" : at] : [];
  const out = [];
  if (typeof m.invocationParams === "function") {
    let params;
    try {
      params = m.invocationParams.call(m, {});
    } catch (e) {
      if (failing(e)) throw e;
      out.push(name("invocationParams"));
    }
    if (isRecord(params)) {
      for (const [k, v] of Object.entries(params)) if (held({ [k]: v })) out.push(name(k));
    }
  }
  for (const k of Object.keys(m)) {
    const v = m[k];
    if (isKwargs(k) && v !== null && typeof v === "object") {
      if (held(v)) out.push(name(k));
    } else if (k === "bound" || isChatModel(v)) out.push(...heldFields(v, held, made, name(k), seen));
    else if (k === "config" && "bound" in m && held(v)) out.push(name(k));
  }
  return [...new Set(out)];
}
var failsCall = /* @__PURE__ */ new WeakSet();
var failing = (e) => e !== null && typeof e === "object" && failsCall.has(e);
var machinery = (y) => {
  if (y === null || typeof y !== "object") return false;
  if (librarySchema(y)) return true;
  if (typeof Object.getOwnPropertyDescriptor(y, "invoke")?.value === "function") return true;
  for (let p = Object.getPrototypeOf(y); p !== null && p !== Object.prototype && p !== Array.prototype; p = Object.getPrototypeOf(p))
    for (const k of Object.getOwnPropertyNames(p)) {
      if (k === "constructor" || k === "toJSON") continue;
      if (typeof Object.getOwnPropertyDescriptor(p, k)?.value === "function") return true;
    }
  return false;
};
var fieldNames = (x) => {
  const names = new Set(Object.getOwnPropertyNames(x));
  for (let p = Object.getPrototypeOf(x); p !== null && p !== Object.prototype; p = Object.getPrototypeOf(p))
    for (const k of Object.getOwnPropertyNames(p)) if (Object.getOwnPropertyDescriptor(p, k)?.get !== void 0) names.add(k);
  return [...names];
};
var notData = (_p, y) => y === null || typeof y !== "object" || machinery(y);
function hidingModel(model, hide, check, state) {
  const copies = /* @__PURE__ */ new WeakSet();
  const failed = () => {
    if (state.tracing > 0 || state.failure === void 0) return void 0;
    const e = state.failure;
    state.failure = void 0;
    return e;
  };
  const trace = (report) => {
    state.tracing++;
    let out;
    try {
      out = report();
    } catch (e2) {
      state.tracing--;
      throw failed() ?? e2;
    }
    state.tracing--;
    const e = failed();
    if (e !== void 0) throw e;
    return out;
  };
  const copy = (x, made, at) => {
    if (x === null || typeof x !== "object" || copies.has(x)) return x;
    const done = made.get(x);
    if (done !== void 0) return done;
    const m = x;
    const out = Object.create(x);
    made.set(x, out);
    copies.add(out);
    const name = (k) => at === "" ? k : `${at}.${k}`;
    const own = (value, enumerable2 = true) => ({ value, writable: true, enumerable: enumerable2, configurable: true });
    const props = {};
    const params = m.invocationParams;
    if (typeof params === "function") {
      const report = params;
      props.invocationParams = {
        value(...args) {
          let raw;
          try {
            raw = trace(() => report.apply(this, args));
          } catch (e) {
            if (state.hiding && !failing(e)) {
              let reports = true;
              try {
                report.apply(m, args);
              } catch {
                reports = false;
              }
              if (reports) {
                const why = e instanceof Error ? e.message : String(e);
                const error = new TypeError(
                  `[@newmean-ai/pii] the model${at === "" ? "" : ` (${at})`} cannot be copied for the call: its invocationParams runs on the model and not on a copy of it (${why}; a class with private "#" fields, for one), and the call sends a copy that holds the model's own request fields as they were read once, so the call is not sent`
                );
                failsCall.add(error);
                throw error;
              }
            }
            throw e;
          }
          return state.hiding && state.tracing === 0 ? hide(raw) : raw;
        },
        writable: true,
        configurable: true
      };
    }
    for (const k of Object.keys(m)) {
      const d = Object.getOwnPropertyDescriptor(m, k);
      const v = d !== void 0 && "value" in d ? d.value : void 0;
      if (k === "bound" || isChatModel(v)) props[k] = own(copy(v, made, name(k)));
    }
    for (const k of MAKERS) {
      const f = m[k];
      if (typeof f !== "function") continue;
      props[k] = {
        value(...args) {
          const r = f.apply(this, args);
          const checked = (y) => {
            const c = copy(y, /* @__PURE__ */ new Map(), "");
            check(c);
            return c;
          };
          return r instanceof Promise ? r.then(checked) : checked(r);
        },
        writable: true,
        configurable: true
      };
    }
    Object.defineProperties(out, props);
    const enumerable = new Set(Object.keys(m));
    const fields = fieldNames(m).filter((k) => {
      if (k in props) return false;
      const d = Object.getOwnPropertyDescriptor(m, k);
      return d === void 0 || !("value" in d) || typeof d.value !== "function";
    });
    const snaps = /* @__PURE__ */ new Map();
    const hidden = /* @__PURE__ */ new Map();
    const snapshot = (k, self) => {
      let s = snaps.get(k);
      if (s === void 0) {
        const raw = Reflect.get(m, k, self);
        if (raw !== null && typeof raw === "object" && !machinery(raw)) {
          try {
            s = { value: plainTree(raw, { where: `the model's ${name(k)}`, memo: state.trees, keep: notData }) };
          } catch (e) {
            if (e !== null && typeof e === "object") failsCall.add(e);
            s = { error: e };
          }
        } else s = { value: raw };
        snaps.set(k, s);
      }
      if ("error" in s) {
        if (state.tracing > 0) state.failure ??= s.error;
        throw s.error;
      }
      return s.value;
    };
    for (const k of fields) {
      const kwargs = isKwargs(k);
      Object.defineProperty(out, k, {
        get() {
          if (!snaps.has(k) && !kwargs && state.tracing === 0) return Reflect.get(m, k, this);
          const value = snapshot(k, this);
          if (!kwargs || !state.hiding || value === null || typeof value !== "object") return value;
          if (!hidden.has(k)) hidden.set(k, hide(value));
          return hidden.get(k);
        },
        set(v) {
          snaps.delete(k);
          hidden.delete(k);
          if (!Reflect.set(m, k, v)) throw new TypeError(`Cannot assign to read only property '${k}' of the model`);
        },
        enumerable: enumerable.has(k),
        configurable: true
      });
    }
    return out;
  };
  return copy(model, /* @__PURE__ */ new Map(), "");
}
var toolKey = (id) => typeof id === "string" && id !== "" ? `\uE000tool-call:${id}` : void 0;
function piiMiddleware(options = {}) {
  const { vault } = options;
  const roles = new Set(options.roles ?? (vault ? ["user", "assistant", "tool"] : ["user"]));
  const masker = createMasker(options);
  const restoresTool = toolTest(options.restoreTools);
  const maskMessage = async (m, call) => {
    const system = SystemMessage.isInstance(m);
    const known = HumanMessage.isInstance(m) ? "user" : ToolMessage.isInstance(m) ? "tool" : AIMessage.isInstance(m) ? "assistant" : null;
    const other = known === null && !system && vault !== void 0;
    const role = other ? m._getType?.() === "function" ? "tool" : "user" : known;
    if (role === null && !(system && vault)) return m;
    const detect = role !== null && roles.has(role);
    if (!detect && !vault) return m;
    const model = role === "assistant";
    const c = model ? { ...call, model: true } : call;
    const wrote = (s, kind) => {
      const written = kind === "reasoning" && vault ? vault.recall(s) : void 0;
      if (typeof written !== "string") return detect ? masker.mask(s, c) : masker.hide(s, c);
      if (options.restoreReasoning) for (const t of recordTags(vault, written, s, "text")) call.tags?.add(t);
      return written;
    };
    const got = (s) => masker.received(s, call, detect);
    const result = (value) => masker.data(value, call, detect);
    const input = async (value, id) => {
      const key = vault ? toolKey(id) : void 0;
      const written = key !== void 0 ? vault.recall(key) : void 0;
      const ctx = written !== void 0 ? { ...call, model: true, recall: false } : { ...call, model: true };
      if (typeof value === "string") return masker.json(value, ctx, detect);
      if (written !== void 0) for (const t of recordTags(vault, written, value, "value")) call.tags?.add(t);
      return masker.value(written ?? value, ctx, detect);
    };
    const hidden = (s) => masker.hide(s, { ...call, system: true });
    const text = model ? wrote : system ? hidden : got;
    const walk = vault ? { text, input: model ? input : result, result, received: got, model } : { text };
    const read = await mapContent(m.content, walk, !!vault);
    const ai = vault && AIMessage.isInstance(m) ? m : void 0;
    const calls = ai?.tool_calls ? await Promise.all(ai.tool_calls.map(async (t) => ({ ...t, args: await input(t.args, t.id) }))) : void 0;
    const bad = ai?.invalid_tool_calls ? await Promise.all(ai.invalid_tool_calls.map(async (t) => typeof t.args === "string" ? { ...t, args: await input(t.args, t.id) } : t)) : void 0;
    const sweep = (x, root) => masker.sweep(x, call, { shapes: LANGCHAIN_SHAPES, root });
    const kwargs = masker.sweep(m.additional_kwargs, call, { shapes: LANGCHAIN_SHAPES, root: LANGCHAIN_CONTENT, fields: LANGCHAIN_KWARGS });
    const [content, toolCalls, invalid] = [sweep(read, model || system ? LANGCHAIN_CONTENT : role === "tool" ? LANGCHAIN_RECEIVED : LANGCHAIN_USER), calls && sweep(calls, LANGCHAIN_TOOL_CALLS), bad && sweep(bad, LANGCHAIN_TOOL_CALLS)];
    const name = vault && role === "user" && typeof m.name === "string" && m.name !== "" ? masker.name(m.name, call) : m.name;
    if (same(content, m.content) && (toolCalls === void 0 || same(toolCalls, ai.tool_calls)) && (invalid === void 0 || same(invalid, ai.invalid_tool_calls)) && kwargs === m.additional_kwargs && name === m.name)
      return m;
    return remade(m, { content, additional_kwargs: kwargs, name, tool_calls: toolCalls, invalid_tool_calls: invalid });
  };
  const plainMessage = (m, where) => {
    if (m === null || typeof m !== "object") return m;
    const model = AIMessage.isInstance(m);
    const root = model || SystemMessage.isInstance(m) ? LANGCHAIN_CONTENT : LANGCHAIN_RECEIVED;
    const given = m.content;
    const givenKwargs = m.additional_kwargs;
    const ai = model ? m : void 0;
    const givenCalls = ai?.tool_calls;
    const givenInvalid = ai?.invalid_tool_calls;
    const name = m.name;
    const content = Array.isArray(given) ? plainTree(given, { how: { shapes: LANGCHAIN_SHAPES, root }, where: `${where}.content` }) : given;
    const kwargs = plainTree(givenKwargs, { how: { shapes: LANGCHAIN_SHAPES, root: LANGCHAIN_CONTENT, fields: LANGCHAIN_KWARGS }, where: `${where}.additional_kwargs` });
    const calls = plainTree(givenCalls, { where: `${where}.tool_calls` });
    const invalid = plainTree(givenInvalid, { where: `${where}.invalid_tool_calls` });
    const fields = [["content", given], ["additional_kwargs", givenKwargs], ["name", name]];
    if (ai) fields.push(["tool_calls", givenCalls], ["invalid_tool_calls", givenInvalid]);
    const read = fields.some(([k, v]) => !storedAs(m, k, v));
    if (!read && content === given && kwargs === givenKwargs && calls === givenCalls && invalid === givenInvalid) return m;
    return remade(m, { content, additional_kwargs: kwargs, name, tool_calls: calls, invalid_tool_calls: invalid });
  };
  const remade = (m, f) => {
    const { content, additional_kwargs: kwargs, name } = f;
    const base = { content, id: m.id, name, additional_kwargs: kwargs, response_metadata: m.response_metadata };
    const known = HumanMessage.isInstance(m) || ToolMessage.isInstance(m) || AIMessage.isInstance(m) || SystemMessage.isInstance(m);
    if (!known) {
      const copy = Object.assign(Object.create(Object.getPrototypeOf(m)), m, { content, additional_kwargs: kwargs, name });
      if (copy.lc_kwargs) copy.lc_kwargs = { ...copy.lc_kwargs, content, additional_kwargs: kwargs, ...name === void 0 ? {} : { name } };
      return copy;
    }
    if (SystemMessage.isInstance(m)) return new SystemMessage(base);
    if (ToolMessage.isInstance(m)) return new ToolMessage({ ...base, tool_call_id: m.tool_call_id, status: m.status, artifact: m.artifact });
    if (AIMessage.isInstance(m))
      return new AIMessage({ ...base, tool_calls: f.tool_calls ?? m.tool_calls, invalid_tool_calls: f.invalid_tool_calls ?? m.invalid_tool_calls, usage_metadata: m.usage_metadata });
    return new HumanMessage(base);
  };
  const restoreAnswer2 = async (v, m, generation, values) => {
    const wrote = (id, input) => {
      const key = toolKey(id);
      if (!key) return;
      let written = input;
      if (typeof input === "string") {
        try {
          written = JSON.parse(input);
        } catch {
        }
      }
      v.remember(key, written, generation);
    };
    const content = await mapContent(
      m.content,
      {
        text: (s, kind) => {
          const restored = kind !== "text" ? options.restoreReasoning ? v.restore(s, { only: values }) : s : restoreAnswer(v, s, values);
          if (restored !== "") v.remember(restored, s, generation);
          return restored;
        },
        input: async (value, id) => (wrote(id, value), value),
        // a tool call that is only in a content block
        model: true
      },
      true
    );
    const tool_calls = m.tool_calls?.map((t) => {
      wrote(t.id, t.args);
      return restoresTool(t.name) ? { ...t, args: v.restoreValue(t.args, { only: values }) } : t;
    });
    if (same(content, m.content) && same(tool_calls, m.tool_calls)) return m;
    return new AIMessage({
      content,
      id: m.id,
      name: m.name,
      additional_kwargs: m.additional_kwargs,
      response_metadata: m.response_metadata,
      tool_calls,
      invalid_tool_calls: m.invalid_tool_calls,
      usage_metadata: m.usage_metadata
    });
  };
  const requestFields = (request, c) => {
    const out = {};
    const { text, tool, format } = hiders(c);
    const given = request.tools;
    if (Array.isArray(given)) {
      const read = given.map((t) => t);
      const tools = read.map(tool);
      if (tools.some((t, i) => t !== read[i]) || read.some((t, i) => !storedAs(given, String(i), t))) out.tools = tools;
    }
    const responseFormat = format(request.responseFormat);
    if (responseFormat !== request.responseFormat) out.responseFormat = responseFormat;
    const modelSettings = masker.options(request.modelSettings, c, false, "settings");
    if (modelSettings !== request.modelSettings) out.modelSettings = modelSettings;
    return out;
  };
  const hiders = (c) => {
    const text = (x) => masker.options(x, c);
    const schema = (x, keepTitle = false) => {
      if (x === null || typeof x !== "object") return x;
      const json = toJsonSchema(x);
      const hidden = masker.schema(json, c, keepTitle);
      return hidden === json ? x : hidden;
    };
    const plain = (x) => x !== null && typeof x === "object" && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
    const copy = (x, changes) => Object.assign(Object.create(Object.getPrototypeOf(x)), x, changes);
    const definition = (d) => {
      if (!plain(d)) return d;
      const next = {};
      if (typeof d.description === "string") next.description = text(d.description);
      for (const k of ["parameters", "input_schema", "schema"]) if (d[k] !== void 0) next[k] = schema(d[k]);
      if (plain(d.function)) next.function = definition(d.function);
      return Object.entries(next).some(([k, v]) => v !== d[k]) ? { ...d, ...next } : d;
    };
    const tool = (t) => {
      if (t === null || typeof t !== "object") return t;
      if (typeof t.invoke !== "function") {
        const tree = plainTree(t, { where: "tools", keep: (_p, y) => librarySchema(y) });
        return definition(tree);
      }
      const written = convertToOpenAITool(t);
      if (written === t || !plain(written)) return t;
      const hidden = definition(written);
      return hidden === written && TOOL_FIELDS.every((k) => storedAs(t, k, t[k])) ? t : hidden;
    };
    const format = (f) => {
      if (Array.isArray(f)) {
        const next = f.map(format);
        return next.some((x, i) => x !== f[i]) ? next : f;
      }
      const kind = strategyOf(f);
      if (kind === "tool") {
        const g = f;
        const s = schema(g.schema, true);
        const t = definition(plainTree(g.tool, { where: "responseFormat.tool", keep: (_p, y) => librarySchema(y) }));
        return s === g.schema && t === g.tool ? f : copy(g, { schema: s, tool: t });
      }
      if (kind === "provider") {
        const g = f;
        const s = schema(g.schema, true);
        return s === g.schema ? f : copy(g, { schema: s });
      }
      return f !== null && typeof f === "object" ? schema(f, true) : f;
    };
    return { text, tool, format };
  };
  const binding = (v, call, values, names, parsed) => {
    const state = { mine: /* @__PURE__ */ new Set(), native: false };
    const { tool } = hiders(call);
    const placeholders = values.size > 0;
    const before = (tools, options2) => {
      const known = new Set(call.tags);
      let bound = tools.map(tool);
      let given = masker.options(options2, call, false, "settings");
      const added = [...call.tags].filter((t) => !known.has(t));
      if (added.length > 0) for (const [t, value] of v.bindings(added)) values.set(t, value);
      state.mine = new Set(bound.map(toolName).filter((n) => !names.has(n)));
      const native = given.response_format;
      state.native = native !== null && typeof native === "object";
      if (placeholders) {
        bound = bound.map((t) => state.mine.has(toolName(t)) ? relaxedTool(t) : t);
        given = relaxedOptions(given);
      }
      return [bound, given];
    };
    const restored = (m) => {
      if (values.size === 0 || !AIMessage.isInstance(m)) return m;
      const calls = m.tool_calls?.map((c) => state.mine.has(c.name) ? { ...c, args: v.restoreValue(c.args, { only: values }) } : c);
      const content = state.native && typeof m.content === "string" ? restoreJson(v, m.content, values) : m.content;
      if (content === m.content && (calls === void 0 || calls.every((c, i) => c === m.tool_calls[i]))) return m;
      const copy = new AIMessage({
        content,
        id: m.id,
        name: m.name,
        additional_kwargs: m.additional_kwargs,
        response_metadata: m.response_metadata,
        tool_calls: calls,
        invalid_tool_calls: m.invalid_tool_calls,
        usage_metadata: m.usage_metadata
      });
      parsed.set(copy, m);
      return copy;
    };
    const after = (bound) => {
      const runnable = bound;
      return typeof runnable?.pipe === "function" ? runnable.pipe(RunnableLambda.from(restored)) : bound;
    };
    return { before, after };
  };
  const relaxedTool = (t) => {
    const written = isRecord(t) ? t : convertToOpenAITool(t);
    const fn = isRecord(written.function) ? written.function : written;
    const key = "parameters" in fn ? "parameters" : "input_schema";
    const relaxed = relaxedSchema(fn[key]);
    if (relaxed === fn[key]) return t;
    return fn === written ? { ...written, [key]: relaxed } : { ...written, function: { ...fn, [key]: relaxed } };
  };
  const relaxedOptions = (o) => {
    const out = { ...o };
    const format = o.response_format;
    if (isRecord(format) && isRecord(format.json_schema)) out.response_format = { ...format, json_schema: { ...format.json_schema, schema: relaxedSchema(format.json_schema.schema) } };
    const config = o.outputConfig;
    if (isRecord(config) && isRecord(config.format)) out.outputConfig = { ...config, format: { ...config.format, schema: relaxedSchema(config.format.schema) } };
    if (o.responseSchema !== void 0) out.responseSchema = relaxedSchema(o.responseSchema);
    return Object.keys(out).some((k) => out[k] !== o[k]) || Object.keys(out).length !== Object.keys(o).length ? out : o;
  };
  const restoreStructured = async (v, answer, generation, values) => {
    const messages = await Promise.all(
      answer.messages.map(async (m) => {
        if (AIMessage.isInstance(m)) return restoreAnswer2(v, m, generation, values);
        if (ToolMessage.isInstance(m) && typeof m.content === "string") {
          const content = restoreAnswer(v, m.content, values);
          return content === m.content ? m : new ToolMessage({ content, tool_call_id: m.tool_call_id, name: m.name, id: m.id, status: m.status, artifact: m.artifact });
        }
        return m;
      })
    );
    return { ...answer, structuredResponse: restoreData(v, answer.structuredResponse, values), messages };
  };
  return createMiddleware({
    name: "NewmeanPiiMiddleware",
    wrapModelCall: async (request, handler) => {
      const call = { generation: vault?.generation, tags: /* @__PURE__ */ new Set(), trees: /* @__PURE__ */ new Map() };
      if (!vault) return handler({ ...request, messages: await Promise.all(request.messages.map((m) => maskMessage(m, call))) });
      const given = request;
      const sources = request.messages.map((m, i) => plainMessage(m, `messages.${i}`));
      const systemSource = SystemMessage.isInstance(given.systemMessage) ? plainMessage(given.systemMessage, "systemMessage") : void 0;
      let messages;
      let system;
      for (; ; ) {
        const known = vault.size;
        call.tags.clear();
        messages = await Promise.all(sources.map((m) => maskMessage(m, call)));
        system = {};
        if (systemSource !== void 0) {
          const masked = await maskMessage(systemSource, call);
          if (masked !== given.systemMessage) system.systemMessage = masked;
        } else if (typeof given.systemPrompt === "string") {
          const masked = masker.hide(given.systemPrompt, { ...call, system: true });
          if (masked !== given.systemPrompt) system.systemPrompt = masked;
        }
        if (vault.size === known) break;
      }
      const fields = requestFields(request, call);
      vaultUnchanged(vault, call.generation);
      const generation = vault.generation;
      const values = new Map(vault.bindings(call.tags));
      const requested = request.model;
      let own = requested;
      if (vault.size > 0 && requested !== null && typeof requested === "object") {
        const held = (x) => {
          const tags = /* @__PURE__ */ new Set();
          masker.options(x, { generation: call.generation, tags, trees: call.trees }, false, "settings");
          return tags.size > 0;
        };
        const hide = (x) => {
          const known = new Set(call.tags);
          const out = masker.options(x, call, false, "settings");
          if (out !== x && call.tags.size > known.size) for (const [t, value] of vault.bindings([...call.tags].filter((t2) => !known.has(t2)))) values.set(t, value);
          return out;
        };
        const unreported = (f) => /(^|\.)invocationParams$/.test(f);
        let unheld = /* @__PURE__ */ new Set();
        let named = [];
        const check = (copy) => {
          const left = heldFields(copy, held, false).filter((f) => !unheld.has(f));
          if (left.length === 0) return;
          const shown = left.some(unreported) ? named.filter((f) => !unreported(f)) : left;
          throw new TypeError(`[@newmean-ai/pii] the model's own request field ${(shown.length > 0 ? shown : left).map((f) => `"${f}"`).join(", ")} holds a value the vault knows, and this model cannot be copied to send it hidden`);
        };
        const state = { hiding: false, tracing: 0, trees: call.trees };
        own = hidingModel(requested, hide, check, state);
        named = heldFields(own, held);
        unheld = new Set(named.filter(unreported));
        state.hiding = true;
        check(own);
      }
      const parsed = /* @__PURE__ */ new WeakMap();
      let model = own === requested ? void 0 : own;
      const formatless = "responseFormat" in request && request.responseFormat === void 0;
      if (vault.size > 0 && !formatless) {
        const tools = fields.tools ?? request.tools;
        const { before, after } = binding(vault, call, values, new Set((tools ?? []).map(toolName)), parsed);
        const bound = bindingModel(own, before, after);
        if (bound === void 0 && requested !== void 0 && fields.responseFormat !== void 0)
          throw new TypeError("[@newmean-ai/pii] the response format holds a value the vault knows, and this model cannot be copied to hide it where the agent binds it");
        if (bound !== void 0) model = bound;
      }
      const answer = await handler({ ...request, ...fields, messages, ...system, ...model === void 0 ? {} : { model } });
      const written = (m) => m !== null && typeof m === "object" ? parsed.get(m) ?? m : m;
      if (AIMessage.isInstance(answer)) return restoreAnswer2(vault, written(answer), generation, values);
      const structured = answer;
      if (structured !== null && typeof structured === "object" && "structuredResponse" in structured && Array.isArray(structured.messages))
        return restoreStructured(vault, { ...structured, messages: structured.messages.map(written) }, generation, values);
      return answer;
    }
  });
}
export {
  piiMiddleware
};
//# sourceMappingURL=langchain.js.map
