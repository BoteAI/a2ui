/**
 * Move a positional argument onto the later optional slot it actually matches.
 * `Row([kids], "between")` puts justify's enum into gap; `Box(..., "100%", 8)`
 * puts a length into border. Schema order decides the slot — not one literal.
 * Values that already fit, and expressions whose type we cannot see, stay put.
 */
import { openuiLibrary } from "./library";

type JsonSchema = {
  type?: string;
  enum?: unknown[];
  anyOf?: JsonSchema[];
  $ref?: string;
  items?: JsonSchema;
  id?: string;
};

type Slot = { name: string; required: boolean; schema: JsonSchema };

type Kind =
  | { kind: "null" }
  | { kind: "bool" }
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "array" }
  | { kind: "object" }
  | { kind: "call" }
  | { kind: "opaque" };

type Scan = { inDouble: boolean; inSingle: boolean };

const IDENT_START = /[A-Za-z_]/;
const IDENT_CONT = /[A-Za-z0-9_]/;

function readIdent(src: string, index: number): string | null {
  if (!IDENT_START.test(src[index] || "")) return null;
  let j = index + 1;
  while (j < src.length && IDENT_CONT.test(src[j])) j += 1;
  return src.slice(index, j);
}

function skipWs(src: string, index: number): number {
  let i = index;
  while (i < src.length && (src[i] === " " || src[i] === "\t" || src[i] === "\n" || src[i] === "\r")) i += 1;
  return i;
}

function advanceString(src: string, i: number, state: Scan): number | null {
  const c = src[i];
  if (state.inDouble) {
    if (c === "\\" && i + 1 < src.length) return i + 2;
    if (c === "\"") state.inDouble = false;
    return i + 1;
  }
  if (state.inSingle) {
    if (c === "\\" && i + 1 < src.length) return i + 2;
    if (c === "'") state.inSingle = false;
    return i + 1;
  }
  if (c === "\"") {
    state.inDouble = true;
    return i + 1;
  }
  if (c === "'") {
    state.inSingle = true;
    return i + 1;
  }
  if (c === "#" || (c === "/" && src[i + 1] === "/")) {
    let j = i;
    while (j < src.length && src[j] !== "\n") j += 1;
    return j;
  }
  return null;
}

function readQuoted(src: string, index: number): { value: string; end: number } | null {
  const quote = src[index];
  if (quote !== "\"" && quote !== "'") return null;
  let value = "";
  let i = index + 1;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") {
      if (src[i + 1] != null) value += src[i + 1];
      i += 2;
      continue;
    }
    if (c === quote) return { value, end: i + 1 };
    value += c;
    i += 1;
  }
  return null;
}

function deref(schema: JsonSchema | undefined, defs: Record<string, JsonSchema>, depth = 0): JsonSchema {
  if (!schema || depth > 6) return schema ?? {};
  if (schema.$ref) {
    const name = schema.$ref.replace("#/$defs/", "");
    const target = defs[name];
    return target ? deref({ ...target, id: name }, defs, depth + 1) : { id: name };
  }
  if (schema.anyOf) return { anyOf: schema.anyOf.map((item) => deref(item, defs, depth + 1)) };
  if (schema.items) return { ...schema, items: deref(schema.items, defs, depth + 1) };
  return schema;
}

let slotCache: Map<string, Slot[]> | null = null;

function componentSlots(): Map<string, Slot[]> {
  if (slotCache) return slotCache;
  const doc = openuiLibrary.toJSONSchema() as { $defs?: Record<string, JsonSchema & { properties?: Record<string, JsonSchema>; required?: string[] }> };
  const defs = doc.$defs ?? {};
  const slots = new Map<string, Slot[]>();
  for (const name of Object.keys(openuiLibrary.components)) {
    const def = defs[name];
    if (!def?.properties) continue;
    const required = new Set(def.required ?? []);
    slots.set(
      name,
      Object.entries(def.properties).map(([prop, schema]) => ({
        name: prop,
        required: required.has(prop),
        schema: deref(schema, defs),
      })),
    );
  }
  slotCache = slots;
  return slots;
}

function classify(arg: string, components: Set<string>): Kind {
  const text = arg.trim();
  if (text === "null") return { kind: "null" };
  if (text === "true" || text === "false") return { kind: "bool" };
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return { kind: "number", value: Number(text) };
  if (text[0] === "\"" || text[0] === "'") {
    const quoted = readQuoted(text, 0);
    if (quoted && !text.slice(quoted.end).trim()) return { kind: "string", value: quoted.value };
  }
  if (text[0] === "[") return { kind: "array" };
  if (text[0] === "{") return { kind: "object" };
  if (text[0] === "$" || text[0] === "@") return { kind: "opaque" };
  if (/[?:<>=!+\-*/%]/.test(text)) return { kind: "opaque" };
  const ident = readIdent(text, 0);
  if (ident && text.slice(ident.length).trimStart().startsWith("(")) {
    return components.has(ident) ? { kind: "call" } : { kind: "opaque" };
  }
  return { kind: "opaque" };
}

function isNodeSchema(schema: JsonSchema): boolean {
  return schema.id === "Node" || (!schema.type && !schema.enum && !schema.anyOf && !schema.$ref);
}

function fits(kind: Kind, schema: JsonSchema): boolean {
  if (kind.kind === "opaque" || kind.kind === "null") return true;
  if (schema.anyOf) return schema.anyOf.some((item) => fits(kind, item));
  if (schema.type === "array") return kind.kind === "array";
  if (isNodeSchema(schema)) return kind.kind === "call" || kind.kind === "array";
  if (schema.enum) {
    if (kind.kind === "string") return schema.enum.includes(kind.value);
    if (kind.kind === "number") return schema.enum.includes(kind.value);
    return false;
  }
  if (schema.type === "string") return kind.kind === "string";
  if (schema.type === "number" || schema.type === "integer") return kind.kind === "number";
  if (schema.type === "boolean") return kind.kind === "bool";
  if (schema.type === "object") return kind.kind === "object";
  return false;
}

/** True when an enum (not a free string) lists this literal. */
function enumHit(kind: Kind, schema: JsonSchema): boolean {
  if (kind.kind !== "string" && kind.kind !== "number") return false;
  if (schema.anyOf) return schema.anyOf.some((item) => enumHit(kind, item));
  return !!schema.enum && schema.enum.includes(kind.value);
}

/**
 * Nearest later optional slot this literal fits.
 * An enum that lists the value wins over a free string in front of it,
 * so "bold" stays a weight and is not swallowed by color.
 */
function laterSlot(kind: Kind, slots: Slot[], cursor: number): number {
  let nearest = -1;
  for (let j = cursor + 1; j < slots.length; j += 1) {
    if (slots.slice(cursor, j).some((slot) => slot.required)) break;
    if (!fits(kind, slots[j].schema)) continue;
    if (nearest < 0) nearest = j;
    if (enumHit(kind, slots[j].schema)) return j;
  }
  return nearest;
}

function realign(args: string[], slots: Slot[], components: Set<string>): { args: string[]; changed: boolean } {
  const out: string[] = [];
  let cursor = 0;
  let changed = false;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const kind = classify(arg, components);
    // Drop a null placeholder when the next literal is an enum for this slot
    // but not the next one: Row([...], 3, "end", null, "between", true).
    if (kind.kind === "null" && cursor < slots.length && !slots[cursor].required) {
      const next = args[i + 1];
      if (next != null) {
        const nextKind = classify(next, components);
        if (
          enumHit(nextKind, slots[cursor].schema)
          && (cursor + 1 >= slots.length || !fits(nextKind, slots[cursor + 1].schema))
        ) {
          changed = true;
          continue;
        }
      }
    }
    if (cursor >= slots.length || kind.kind === "opaque" || kind.kind === "null" || fits(kind, slots[cursor].schema)) {
      out.push(arg.trim());
      cursor += 1;
      continue;
    }
    const target = laterSlot(kind, slots, cursor);
    if (target > cursor) {
      for (let k = cursor; k < target; k += 1) out.push("null");
      out.push(arg.trim());
      cursor = target + 1;
      changed = true;
      continue;
    }
    out.push(arg.trim());
    cursor += 1;
  }
  return { args: out, changed };
}

function isCallAt(src: string, index: number, name: string): boolean {
  if (index > 0 && IDENT_CONT.test(src[index - 1] || "")) return false;
  const after = skipWs(src, index + name.length);
  return src[after] === "(";
}

function alignOne(
  src: string,
  index: number,
  slots: Map<string, Slot[]>,
): { text: string; end: number; changed: boolean } {
  const name = readIdent(src, index);
  const params = name ? slots.get(name) : undefined;
  if (!name || !params || !isCallAt(src, index, name)) {
    return { text: src[index] || "", end: index + 1, changed: false };
  }
  const open = skipWs(src, index + name.length);
  let i = open + 1;
  const args: string[] = [];
  let arg = "";
  let paren = 1;
  let square = 0;
  let brace = 0;
  let changed = false;
  const state: Scan = { inDouble: false, inSingle: false };
  const n = src.length;

  const pushArg = () => {
    if (arg.trim()) args.push(arg);
    arg = "";
  };

  while (i < n && paren > 0) {
    const jumped = advanceString(src, i, state);
    if (jumped != null) {
      arg += src.slice(i, jumped);
      i = jumped;
      continue;
    }
    // Recurse inside children arrays too — otherwise nested Box/Row never
    // realign (top-level walk skips past the whole outer call).
    if (!state.inDouble && !state.inSingle) {
      const ident = readIdent(src, i);
      if (ident && slots.has(ident) && isCallAt(src, i, ident)) {
        const nested = alignOne(src, i, slots);
        arg += nested.text;
        if (nested.changed) changed = true;
        i = nested.end;
        continue;
      }
    }
    const c = src[i];
    if (c === "(") paren += 1;
    else if (c === ")") {
      paren -= 1;
      if (paren === 0) {
        pushArg();
        i += 1;
        break;
      }
    } else if (c === "[") square += 1;
    else if (c === "]") square = Math.max(0, square - 1);
    else if (c === "{") brace += 1;
    else if (c === "}") brace = Math.max(0, brace - 1);
    else if (c === "," && paren === 1 && square === 0 && brace === 0) {
      pushArg();
      i += 1;
      continue;
    }
    arg += c;
    i += 1;
  }

  if (paren > 0) return { text: src[index] || "", end: index + 1, changed: false };
  const shifted = realign(args, params, new Set(slots.keys()));
  if (!shifted.changed && !changed) return { text: src.slice(index, i), end: i, changed: false };
  return { text: `${name}(${shifted.args.join(", ")})`, end: i, changed: true };
}

/** Insert nulls so each literal lands on an optional slot that accepts it. */
export function alignOptionalArgs(program: string): string {
  if (!program) return program;
  const slots = componentSlots();
  if (slots.size === 0) return program;

  let out = "";
  let i = 0;
  const n = program.length;
  const state: Scan = { inDouble: false, inSingle: false };
  while (i < n) {
    const jumped = advanceString(program, i, state);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }
    const ident = !state.inDouble && !state.inSingle ? readIdent(program, i) : null;
    if (ident && slots.has(ident) && isCallAt(program, i, ident)) {
      const aligned = alignOne(program, i, slots);
      out += aligned.text;
      i = aligned.end;
      continue;
    }
    out += program[i];
    i += 1;
  }
  return out;
}
