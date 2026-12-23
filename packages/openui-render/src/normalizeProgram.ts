import { alignOptionalArgs } from "./alignCallArgs";

/**
 * openui-lang tokenizer only accepts ASCII identifiers ([A-Za-z_][A-Za-z0-9_]*).
 * Bare Unicode object keys like `{维度: 1, 北京: 9}` are skipped, and parseObj
 * collapses them to `{"?": lastValue}` — Chart then draws empty bars.
 *
 * Quote those bare keys before the upstream parser runs. Already-quoted keys,
 * ASCII keys, $state keys, numbers and string contents are left untouched.
 *
 * Also repairs a few LLM layout mistakes that shift a gap number into `align`:
 * - stray `]` inside Col/Row when that call's `[]` depth is already 0
 *   (e.g. `Spacer()], 2` → `Spacer(), 2`)
 * - Col/Row Card-style null placeholder before gap (`Col([...], null, 3` → `Col([...], 3`)
 * - bare names of `$name` state (`states.code` → `$states.code`) when no value statement shadows them
 * - unclosed Card/Col/Row/Box `(`/`[` before the next top-level assignment
 *   (e.g. `filters = Card([Col([...], 3)\nprios =` → close with `])` so later
 *   statements are not swallowed as Card args — that otherwise puts a string into `/gap`)
 * - `"between"` written into Row/Box `align` (the justify slot) is moved to `justify`
 * - Table rows written as List items `{title, description, marker}` become cell arrays
 *   so `/rows/N` validates as an array. A `2.x …；3.x …` description is split across
 *   the version columns; the marker is kept on the dimension cell.
 * - `$rows = [...]` (or `rows = [...]`) defined after `Table(..., rows)` is hoisted
 *   before the first Table use so `/rows` is not null during `$state` init order.
 * - `$x = @Find(...)` then `$x.field` is rewritten to `@Find(...).field` and the
 *   dead `$x = @Find(...)` dropped — library @Find cannot initialize `$state`
 *   (stateDefault only evaluates core builtins), so the Card/Title would stay blank.
 * - `@Each(list, "t", taskCard(t))` and `@Each(list, "t", taskCard)` both leave the
 *   loop variable unbound: the helper is a separate statement, evaluated outside
 *   the loop, so titles and amounts render blank. A real `taskCard = Card(...)`
 *   statement is inlined into the template. Nested statements that helper names
 *   (`imgRow`, `metrics`, …) are inlined too when they read the loop variable.
 *   The same unbound helpers also appear inside a larger template, e.g.
 *   `@Each(items, "it", Pressable([dateBlock(it), Card(itCard(it))]))`; those
 *   nested `helper(loopVar)` calls and bare helper names are inlined as well.
 *   A null stub such as `taskCard = @Each([0], "_", null)` (or a missing helper)
 *   is replaced with a card built from the iterated objects' fields — otherwise
 *   every row evaluates to null and kanban / list columns stay empty.
 * - `$showForm ? Box(...) : null` (and the same shape for other components) that no
 *   other statement reads is appended to `root`'s children. Otherwise a button that
 *   only `@Set`s the flag changes state and the page stays the same.
 * - `@Filter(rows, field, "==", "")` (literal empty equality) is rewritten to `"!="`
 *   so progressive stubs that meant "no filter" do not empty every row.
 * - Table rows built as `cellValue = @Each(rows, "o", …)` then
 *   `@Each(@Range(0, @Count(rows)), "ri", Row(cellValue[ri]))` often render empty
 *   cells in the React path; rewrite to `@Each(rows, "o", Row(…))` and expand
 *   nested `@Each(@Range(0, N), "ci", ci == 0 ? …)` cell templates into `[…]`.
 * - Header `@Each(@Range(0, N)` with N == tableCols.length misses the trailing
 *   column (checkbox + N headers need Range(0, N+1)).
 * - Derived `$weekCount = @Count($weekRows)` / `$tableRows = @Each($sorted, …)`
 *   freeze at first evaluation, so Table stays empty and KPIs stay 0 after
 *   `$records` changes. `$` bindings that are not form fields or `@Set` targets
 *   become value statements (`tableRows = @Each(sorted, …)`).
 */

const ASCII_IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const KEY_START = /^[\p{L}_]$/u;
const KEY_CONT = /^[\p{L}\p{N}_]$/u;

function isAsciiIdent(key: string): boolean {
  return ASCII_IDENT.test(key);
}

/** True when the cursor sits right after `{` or `,` (ignoring whitespace already skipped). */
function atObjectKeySite(src: string, index: number): boolean {
  let i = index - 1;
  while (i >= 0 && (src[i] === " " || src[i] === "\t" || src[i] === "\r" || src[i] === "\n")) {
    i -= 1;
  }
  return i >= 0 && (src[i] === "{" || src[i] === ",");
}

type ScanState = {
  inDouble: boolean;
  inSingle: boolean;
};

function advanceStringOrComment(src: string, i: number, state: ScanState): number | null {
  const c = src[i];
  const n = src.length;

  if (state.inDouble) {
    if (c === "\\" && i + 1 < n) {
      return i + 2;
    }
    if (c === "\"") {
      state.inDouble = false;
    }
    return i + 1;
  }

  if (state.inSingle) {
    if (c === "\\" && i + 1 < n) {
      return i + 2;
    }
    if (c === "'") {
      state.inSingle = false;
    }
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
    while (j < n && src[j] !== "\n") {
      j += 1;
    }
    return j;
  }

  return null;
}

/**
 * Rewrite bare non-ASCII object keys to quoted string keys.
 * Example: `{维度: 9, 北京: 6}` → `{"维度": 9, "北京": 6}`
 */
export function quoteUnicodeObjectKeys(program: string): string {
  if (!program) {
    return program;
  }

  let out = "";
  let i = 0;
  const n = program.length;
  let inDouble = false;
  let inSingle = false;

  while (i < n) {
    const c = program[i];

    if (inDouble) {
      out += c;
      if (c === "\\" && i + 1 < n) {
        out += program[i + 1];
        i += 2;
        continue;
      }
      if (c === "\"") {
        inDouble = false;
      }
      i += 1;
      continue;
    }

    if (inSingle) {
      out += c;
      if (c === "\\" && i + 1 < n) {
        out += program[i + 1];
        i += 2;
        continue;
      }
      if (c === "'") {
        inSingle = false;
      }
      i += 1;
      continue;
    }

    if (c === "\"") {
      inDouble = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      out += c;
      i += 1;
      continue;
    }

    // Line comments
    if (c === "#" || (c === "/" && program[i + 1] === "/")) {
      while (i < n && program[i] !== "\n") {
        out += program[i];
        i += 1;
      }
      continue;
    }

    if (KEY_START.test(c) && atObjectKeySite(program, i)) {
      const start = i;
      i += 1;
      while (i < n && KEY_CONT.test(program[i])) {
        i += 1;
      }
      const key = program.slice(start, i);
      let j = i;
      while (j < n && (program[j] === " " || program[j] === "\t")) {
        j += 1;
      }
      if (program[j] === ":" && !isAsciiIdent(key)) {
        out += `"${key.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
        out += program.slice(i, j);
        i = j;
        continue;
      }
      out += key;
      continue;
    }

    out += c;
    i += 1;
  }

  return out;
}

function isColOrRowCallStart(src: string, index: number): boolean {
  if (src[index] !== "C" && src[index] !== "R") {
    return false;
  }
  const name = src[index] === "C" ? "Col" : "Row";
  if (!src.startsWith(name, index)) {
    return false;
  }
  const after = index + name.length;
  if (after < src.length && /[A-Za-z0-9_]/.test(src[after])) {
    return false;
  }
  if (index > 0 && /[A-Za-z0-9_]/.test(src[index - 1])) {
    return false;
  }
  let j = after;
  while (j < src.length && (src[j] === " " || src[j] === "\t")) {
    j += 1;
  }
  return src[j] === "(";
}

function skipWs(src: string, i: number): number {
  const n = src.length;
  while (i < n && (src[i] === " " || src[i] === "\t" || src[i] === "\n" || src[i] === "\r")) {
    i += 1;
  }
  return i;
}

type RepairOpts = {
  nullBeforeNumber: boolean;
  strayBrackets: boolean;
};

/**
 * Repair one Col/Row call starting at `index` (points at "C"/"R").
 * Nested Col/Row calls are repaired recursively so bracket depth stays local.
 */
function repairColRowCall(
  src: string,
  index: number,
  opts: RepairOpts,
): { text: string; end: number } {
  const name = src.startsWith("Col", index) ? "Col" : "Row";
  let i = skipWs(src, index + name.length);
  let out = src.slice(index, i + 1);
  i += 1;

  let paren = 1;
  let square = 0;
  let brace = 0;
  const state: ScanState = { inDouble: false, inSingle: false };
  const n = src.length;

  while (i < n && paren > 0) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      out += src.slice(i, jumped);
      i = jumped;
      continue;
    }

    if (!state.inDouble && !state.inSingle && isColOrRowCallStart(src, i)) {
      const nested = repairColRowCall(src, i, opts);
      out += nested.text;
      i = nested.end;
      continue;
    }

    const c = src[i];

    // Top-level `, null, <number>` → `, <number>` (do not copy Card's null padding onto Col/Row).
    if (opts.nullBeforeNumber && paren === 1 && square === 0 && brace === 0 && c === ",") {
      const k = skipWs(src, i + 1);
      if (src.startsWith("null", k) && (k + 4 >= n || !/[A-Za-z0-9_]/.test(src[k + 4]))) {
        const m = skipWs(src, k + 4);
        if (src[m] === ",") {
          const p = skipWs(src, m + 1);
          if (/[0-9]/.test(src[p] || "")) {
            out += ",";
            i = m + 1;
            continue;
          }
        }
      }
    }

    if (c === "(") {
      paren += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === ")") {
      paren -= 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "[") {
      square += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "]") {
      if (opts.strayBrackets && square === 0) {
        // Stray closer inside this Col/Row — omit (upstream would turn it into Null).
        i += 1;
        continue;
      }
      if (square > 0) {
        square -= 1;
      }
      out += c;
      i += 1;
      continue;
    }
    if (c === "{") {
      brace += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "}") {
      brace = Math.max(0, brace - 1);
      out += c;
      i += 1;
      continue;
    }

    out += c;
    i += 1;
  }

  return { text: out, end: i };
}

function repairAllColRowCalls(program: string, opts: RepairOpts): string {
  if (!program) {
    return program;
  }

  let out = "";
  let i = 0;
  const n = program.length;
  const state: ScanState = { inDouble: false, inSingle: false };

  while (i < n) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }

    if (!state.inDouble && !state.inSingle && isColOrRowCallStart(program, i)) {
      const repaired = repairColRowCall(program, i, opts);
      out += repaired.text;
      i = repaired.end;
      continue;
    }

    out += program[i];
    i += 1;
  }

  return out;
}

/**
 * Drop stray `]` inside Col/Row when that call's array depth is already 0.
 * Upstream parsePrefix turns those into Null args, so `Spacer()], 2` becomes
 * Row(children, null, 2) and puts 2 into align.
 * Scoped to Col/Row so Card([...], …) closers are untouched.
 */
export function dropStrayClosingBrackets(program: string): string {
  return repairAllColRowCalls(program, { nullBeforeNumber: false, strayBrackets: true });
}

/**
 * Col/Row are (children, gap?, align?, …). LLMs often copy Card's
 * `..., null, 3` padding placeholder onto them, which puts 3 into align.
 * Card([...], null, 3) is left unchanged.
 */
export function dropColRowNullBeforeNumber(program: string): string {
  return repairAllColRowCalls(program, { nullBeforeNumber: true, strayBrackets: false });
}

const IDENT_START = /[A-Za-z_]/;
const IDENT_CONT = /[A-Za-z0-9_]/;

function readIdent(src: string, index: number): string | null {
  if (!IDENT_START.test(src[index] || "")) {
    return null;
  }
  let j = index + 1;
  while (j < src.length && IDENT_CONT.test(src[j])) {
    j += 1;
  }
  return src.slice(index, j);
}

function skipInlineWs(src: string, index: number): number {
  let i = index;
  while (i < src.length && (src[i] === " " || src[i] === "\t")) {
    i += 1;
  }
  return i;
}

/**
 * `$states = ...` is a different symbol from bare `states`. Models often
 * declare the dollar form and then read `states.code`, which stays unresolved
 * and renders as empty text. Prefix those bare names with `$`.
 * A value statement `states = ...` keeps the bare name. Strings, comments
 * and object keys are left alone.
 */
export function aliasBareStateRefs(program: string): string {
  if (!program) {
    return program;
  }

  const states = new Set<string>();
  const values = new Set<string>();
  const scan: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  let atStmt = true;
  const n = program.length;

  while (i < n) {
    const jumped = advanceStringOrComment(program, i, scan);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    const c = program[i];
    if (c === "\n") {
      atStmt = true;
      i += 1;
      continue;
    }
    if (atStmt && (c === " " || c === "\t" || c === "\r")) {
      i += 1;
      continue;
    }
    if (atStmt && (c === "$" || IDENT_START.test(c))) {
      const dollar = c === "$";
      const name = readIdent(program, dollar ? i + 1 : i);
      if (name) {
        const after = skipInlineWs(program, (dollar ? i + 1 : i) + name.length);
        if (program[after] === "=") {
          (dollar ? states : values).add(name);
        }
      }
    }
    atStmt = false;
    i += 1;
  }

  for (const name of values) {
    states.delete(name);
  }
  if (states.size === 0) {
    return program;
  }

  let out = "";
  i = 0;
  const rewrite: ScanState = { inDouble: false, inSingle: false };
  let brace = 0;
  while (i < n) {
    const jumped = advanceStringOrComment(program, i, rewrite);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }

    const c = program[i];
    if (!rewrite.inDouble && !rewrite.inSingle) {
      if (c === "{") {
        brace += 1;
      } else if (c === "}") {
        brace = Math.max(0, brace - 1);
      }
    }

    const name = readIdent(program, i);
    if (name && states.has(name)) {
      const prev = i > 0 ? program[i - 1] : "";
      const attached = prev === "$" || prev === "." || prev === "@" || IDENT_CONT.test(prev);
      const after = skipInlineWs(program, i + name.length);
      const call = program[after] === "(";
      // Commas also appear between call/array args; only skip real object keys.
      const objectKey = brace > 0 && atObjectKeySite(program, i);
      if (!attached && !call && !objectKey) {
        out += `$${name}`;
        i += name.length;
        continue;
      }
    }

    out += c;
    i += 1;
  }

  return out;
}

/**
 * True when `index` starts a top-level value/`$state` assignment (`name =` / `$name =`).
 * Skips leading whitespace from `index`.
 */
function isTopLevelAssignmentAt(src: string, index: number): boolean {
  let i = index;
  while (i < src.length && (src[i] === " " || src[i] === "\t")) {
    i += 1;
  }
  if (i >= src.length) {
    return false;
  }
  if (src[i] === "$") {
    i += 1;
  }
  const name = readIdent(src, i);
  if (!name) {
    return false;
  }
  const after = skipInlineWs(src, i + name.length);
  return src[after] === "=";
}

function closersForStack(stack: string[]): string {
  let out = "";
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    out += stack[i] === "(" ? ")" : "]";
  }
  return out;
}

/**
 * Close leftover `(` / `[` before the next top-level assignment or EOF.
 * LLMs often omit the trailing `])` on `Card([Col(...], 3)`, so the following
 * statements are parsed as Card args and `/gap` receives a string.
 * Does not invent `}` — object literals that stay open across statements are
 * left alone (brace depth > 0 suppresses the repair).
 */
export function closeUnbalancedDelimiters(program: string): string {
  if (!program) {
    return program;
  }

  let out = "";
  let i = 0;
  const n = program.length;
  const state: ScanState = { inDouble: false, inSingle: false };
  const stack: string[] = [];
  let brace = 0;
  let atStmt = true;

  const flushClosers = () => {
    if (brace === 0 && stack.length > 0) {
      out += closersForStack(stack);
      stack.length = 0;
    }
  };

  while (i < n) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      atStmt = false;
      continue;
    }

    const c = program[i];

    if (c === "\n") {
      // Close before the newline so `Card([...\nprios =` becomes `Card([...])\nprios =`.
      let j = i + 1;
      while (j < n && (program[j] === " " || program[j] === "\t" || program[j] === "\r")) {
        j += 1;
      }
      if (j >= n || isTopLevelAssignmentAt(program, j)) {
        flushClosers();
      }
      out += c;
      i += 1;
      atStmt = true;
      continue;
    }

    if (atStmt && (c === " " || c === "\t" || c === "\r")) {
      out += c;
      i += 1;
      continue;
    }

    if (atStmt && !state.inDouble && !state.inSingle && isTopLevelAssignmentAt(program, i)) {
      // First statement or assignment after only whitespace — close any prior leftovers.
      flushClosers();
      atStmt = false;
      out += c;
      i += 1;
      continue;
    }

    atStmt = false;

    if (!state.inDouble && !state.inSingle) {
      if (c === "(") {
        stack.push("(");
        out += c;
        i += 1;
        continue;
      }
      if (c === "[") {
        stack.push("[");
        out += c;
        i += 1;
        continue;
      }
      if (c === ")") {
        if (stack.length > 0 && stack[stack.length - 1] === "(") {
          stack.pop();
        }
        out += c;
        i += 1;
        continue;
      }
      if (c === "]") {
        if (stack.length > 0 && stack[stack.length - 1] === "[") {
          stack.pop();
        }
        out += c;
        i += 1;
        continue;
      }
      if (c === "{") {
        brace += 1;
        out += c;
        i += 1;
        continue;
      }
      if (c === "}") {
        brace = Math.max(0, brace - 1);
        out += c;
        i += 1;
        continue;
      }
    }

    out += c;
    i += 1;
  }

  flushClosers();
  return out;
}

const ALIGN_ARG_INDEX = { Row: 2, Box: 10 } as const;

function isNamedCall(src: string, index: number, name: string): boolean {
  if (!src.startsWith(name, index)) {
    return false;
  }
  const after = index + name.length;
  if (after < src.length && IDENT_CONT.test(src[after])) {
    return false;
  }
  if (index > 0 && IDENT_CONT.test(src[index - 1])) {
    return false;
  }
  let j = after;
  while (j < src.length && (src[j] === " " || src[j] === "\t")) {
    j += 1;
  }
  return src[j] === "(";
}

function layoutCallName(src: string, index: number): "Row" | "Box" | null {
  if (src[index] === "R" && isNamedCall(src, index, "Row")) {
    return "Row";
  }
  if (src[index] === "B" && isNamedCall(src, index, "Box")) {
    return "Box";
  }
  return null;
}

function readDoubleString(src: string, index: number): { value: string; end: number } | null {
  if (src[index] !== "\"") {
    return null;
  }
  let j = index + 1;
  let value = "";
  const n = src.length;
  while (j < n) {
    const c = src[j];
    if (c === "\\" && j + 1 < n) {
      value += src[j + 1];
      j += 2;
      continue;
    }
    if (c === "\"") {
      return { value, end: j + 1 };
    }
    value += c;
    j += 1;
  }
  return null;
}

/** What follows a positional string: end of call, null, boolean, or something else. */
function classifyNextArg(src: string, index: number): "end" | "null" | "bool" | "other" {
  const k = skipWs(src, index);
  if (k >= src.length || src[k] === ")") {
    return "end";
  }
  if (src[k] !== ",") {
    return "other";
  }
  const v = skipWs(src, k + 1);
  if (src.startsWith("null", v) && !IDENT_CONT.test(src[v + 4] || "")) {
    return "null";
  }
  if (src.startsWith("true", v) && !IDENT_CONT.test(src[v + 4] || "")) {
    return "bool";
  }
  if (src.startsWith("false", v) && !IDENT_CONT.test(src[v + 5] || "")) {
    return "bool";
  }
  return "other";
}

function skipNullArg(src: string, index: number): number {
  const comma = skipWs(src, index);
  return skipWs(src, comma + 1) + 4;
}

/**
 * Row/Box are positional. Models put justify's `"between"` into `align`
 * (`Row([...], 2, "between")`), which fails the align enum.
 * Move it to justify: `Row([...], 2, null, "between")`.
 * A justify value that is already present is kept; the bad align becomes null.
 */
function shiftOneLayoutCall(src: string, index: number): { text: string; end: number } {
  const name = layoutCallName(src, index);
  if (!name) {
    return { text: src[index] || "", end: index + 1 };
  }
  const alignIndex = ALIGN_ARG_INDEX[name];
  let i = skipWs(src, index + name.length);
  let out = src.slice(index, i + 1);
  i += 1;

  let paren = 1;
  let square = 0;
  let brace = 0;
  let argIndex = 0;
  const state: ScanState = { inDouble: false, inSingle: false };
  const n = src.length;

  while (i < n && paren > 0) {
    if (
      !state.inDouble
      && !state.inSingle
      && paren === 1
      && square === 0
      && brace === 0
      && argIndex === alignIndex
      && src[i] === "\""
    ) {
      const lit = readDoubleString(src, i);
      if (lit && lit.value === "between") {
        const kind = classifyNextArg(src, lit.end);
        if (kind === "end" || kind === "bool") {
          out += "null, \"between\"";
          argIndex = alignIndex + 1;
          i = lit.end;
          continue;
        }
        if (kind === "null") {
          out += "null, \"between\"";
          argIndex = alignIndex + 1;
          i = skipNullArg(src, lit.end);
          continue;
        }
        out += "null";
        i = lit.end;
        continue;
      }
    }

    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      out += src.slice(i, jumped);
      i = jumped;
      continue;
    }

    if (!state.inDouble && !state.inSingle && layoutCallName(src, i)) {
      const nested = shiftOneLayoutCall(src, i);
      out += nested.text;
      i = nested.end;
      continue;
    }

    const c = src[i];
    if (c === "(") {
      paren += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === ")") {
      paren -= 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "[") {
      square += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "]") {
      if (square > 0) {
        square -= 1;
      }
      out += c;
      i += 1;
      continue;
    }
    if (c === "{") {
      brace += 1;
      out += c;
      i += 1;
      continue;
    }
    if (c === "}") {
      brace = Math.max(0, brace - 1);
      out += c;
      i += 1;
      continue;
    }
    if (c === "," && paren === 1 && square === 0 && brace === 0) {
      argIndex += 1;
      out += c;
      i += 1;
      continue;
    }

    out += c;
    i += 1;
  }

  return { text: out, end: i };
}

/** Move Row/Box `"between"` from the align argument into justify. */
export function shiftAlignBetween(program: string): string {
  if (!program) {
    return program;
  }

  let out = "";
  let i = 0;
  const n = program.length;
  const state: ScanState = { inDouble: false, inSingle: false };

  while (i < n) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }

    if (!state.inDouble && !state.inSingle && layoutCallName(program, i)) {
      const repaired = shiftOneLayoutCall(program, i);
      out += repaired.text;
      i = repaired.end;
      continue;
    }

    out += program[i];
    i += 1;
  }

  return out;
}

type SourceRange = { start: number; end: number };

type RowField = { raw: string; stringValue?: string };

function identBoundaryBefore(src: string, index: number): boolean {
  return index === 0 || !IDENT_CONT.test(src[index - 1] || "");
}

function readQuoted(src: string, index: number): { value: string; end: number } | null {
  const quote = src[index];
  if (quote !== "\"" && quote !== "'") {
    return null;
  }
  let value = "";
  let i = index + 1;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") {
      const next = src[i + 1];
      if (next === "n") {
        value += "\n";
      } else if (next === "t") {
        value += "\t";
      } else if (next === "r") {
        value += "\r";
      } else if (next != null) {
        value += next;
      }
      i += 2;
      continue;
    }
    if (c === quote) {
      return { value, end: i + 1 };
    }
    value += c;
    i += 1;
  }
  return null;
}

/** End index (exclusive) of a `[...]`, `{...}` or `(...)` starting at `start`. */
function readDelimited(src: string, start: number): number | null {
  const open = src[start];
  const close = open === "[" ? "]" : open === "{" ? "}" : open === "(" ? ")" : "";
  if (!close) {
    return null;
  }
  let depth = 0;
  let inDouble = false;
  let inSingle = false;
  let i = start;
  while (i < src.length) {
    const c = src[i];
    if (inDouble) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "\"") {
        inDouble = false;
      }
      i += 1;
      continue;
    }
    if (inSingle) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "'") {
        inSingle = false;
      }
      i += 1;
      continue;
    }
    if (c === "\"") {
      inDouble = true;
      i += 1;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      i += 1;
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") {
        i += 1;
      }
      continue;
    }
    if (c === open) {
      depth += 1;
    } else if (c === close) {
      depth -= 1;
      if (depth === 0) {
        return i + 1;
      }
    }
    i += 1;
  }
  return null;
}

function splitCommas(src: string, start: number, end: number): SourceRange[] {
  const parts: SourceRange[] = [];
  let partStart = start;
  let paren = 0;
  let square = 0;
  let brace = 0;
  let inDouble = false;
  let inSingle = false;
  let i = start;
  while (i < end) {
    const c = src[i];
    if (inDouble) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "\"") {
        inDouble = false;
      }
      i += 1;
      continue;
    }
    if (inSingle) {
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "'") {
        inSingle = false;
      }
      i += 1;
      continue;
    }
    if (c === "\"") {
      inDouble = true;
      i += 1;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      i += 1;
      continue;
    }
    if (c === "(") {
      paren += 1;
    } else if (c === ")") {
      paren -= 1;
    } else if (c === "[") {
      square += 1;
    } else if (c === "]") {
      square -= 1;
    } else if (c === "{") {
      brace += 1;
    } else if (c === "}") {
      brace -= 1;
    } else if (c === "," && paren === 0 && square === 0 && brace === 0) {
      parts.push({ start: partStart, end: i });
      partStart = i + 1;
    }
    i += 1;
  }
  parts.push({ start: partStart, end });
  return parts;
}

function skipValue(src: string, index: number): number | null {
  const i = skipWs(src, index);
  const c = src[i];
  if (c === "\"" || c === "'") {
    return readQuoted(src, i)?.end ?? null;
  }
  if (c === "[" || c === "{" || c === "(") {
    return readDelimited(src, i);
  }
  if (c === "-" || (c >= "0" && c <= "9")) {
    let j = i + 1;
    while (j < src.length && /[0-9.]/.test(src[j])) {
      j += 1;
    }
    return j;
  }
  const ident = readIdent(src, i);
  if (!ident) {
    return null;
  }
  let j = skipWs(src, i + ident.length);
  if (src[j] === "(" || src[j] === "[" || src[j] === "{") {
    return readDelimited(src, j);
  }
  return i + ident.length;
}

function readStringArray(src: string, start: number): { values: string[]; end: number } | null {
  if (src[start] !== "[") {
    return null;
  }
  const end = readDelimited(src, start);
  if (end == null) {
    return null;
  }
  const parts = splitCommas(src, start + 1, end - 1).filter((part) => src.slice(part.start, part.end).trim());
  const values: string[] = [];
  for (const part of parts) {
    const at = skipWs(src, part.start);
    const quoted = readQuoted(src, at);
    if (!quoted || src.slice(quoted.end, part.end).trim()) {
      return null;
    }
    values.push(quoted.value);
  }
  return { values, end };
}

function quoteLang(value: string): string {
  return JSON.stringify(value);
}

function versionHint(column: string): string | null {
  const matched = column.match(/\d+(?:\.\d+)?\.x/i);
  return matched ? matched[0] : null;
}

/** Split a combined "2.x …；3.x …" cell into one string per data column. */
function splitDescription(description: string, columns: string[]): string[] {
  const headers = columns.slice(1);
  if (!headers.length) {
    return [description];
  }
  const hints = headers.map(versionHint);
  if (hints.every((hint): hint is string => !!hint)) {
    const indexes: number[] = [];
    let from = 0;
    let found = true;
    for (const hint of hints) {
      const idx = description.toLowerCase().indexOf(hint.toLowerCase(), from);
      if (idx < 0) {
        found = false;
        break;
      }
      indexes.push(idx);
      from = idx + hint.length;
    }
    const separated = found && indexes.every((start, i) => {
      if (i === indexes.length - 1) {
        return true;
      }
      return /[；;\n]/.test(description.slice(start, indexes[i + 1]));
    });
    if (separated) {
      return indexes.map((start, i) => {
        const stop = i + 1 < indexes.length ? indexes[i + 1] : description.length;
        return description.slice(start, stop).replace(/[；;]\s*$/u, "").trim();
      });
    }
  }
  const parts = description.split(/[；;]/).map((part) => part.trim()).filter(Boolean);
  if (headers.length > 1 && parts.length === headers.length) {
    return parts;
  }
  return [description, ...headers.slice(1).map(() => "—")];
}

function parseFields(src: string, objStart: number): Map<string, RowField> | null {
  if (src[objStart] !== "{") {
    return null;
  }
  const end = readDelimited(src, objStart);
  if (end == null) {
    return null;
  }
  const fields = new Map<string, RowField>();
  const parts = splitCommas(src, objStart + 1, end - 1);
  for (const part of parts) {
    if (!src.slice(part.start, part.end).trim()) {
      continue;
    }
    const keyAt = skipWs(src, part.start);
    let key = "";
    let afterKey = keyAt;
    if (src[keyAt] === "\"" || src[keyAt] === "'") {
      const quoted = readQuoted(src, keyAt);
      if (!quoted) {
        return null;
      }
      key = quoted.value;
      afterKey = quoted.end;
    } else {
      const ident = readIdent(src, keyAt);
      if (!ident) {
        return null;
      }
      key = ident;
      afterKey = keyAt + ident.length;
    }
    const colon = skipWs(src, afterKey);
    if (src[colon] !== ":") {
      return null;
    }
    const valueAt = skipWs(src, colon + 1);
    const raw = src.slice(valueAt, part.end).trim();
    const quoted = raw.startsWith("\"") || raw.startsWith("'") ? readQuoted(src, valueAt) : null;
    fields.set(key, { raw, stringValue: quoted?.value });
  }
  return fields;
}

function dimensionLiteral(title: RowField | undefined, marker: RowField | undefined): string {
  if (title?.stringValue == null) {
    return title ? title.raw : quoteLang("");
  }
  const mark = marker?.stringValue?.trim();
  if (mark && mark.length <= 12 && !title.stringValue.includes(mark)) {
    return quoteLang(`${title.stringValue}（${mark}）`);
  }
  return quoteLang(title.stringValue);
}

function fieldLiteral(field: RowField | undefined): string {
  if (!field) {
    return quoteLang("—");
  }
  return field.stringValue != null ? quoteLang(field.stringValue) : field.raw;
}

function objectToRow(fields: Map<string, RowField>, columns: string[] | null): string {
  if (columns && columns.length > 0 && columns.every((column) => fields.has(column))) {
    return `[${columns.map((column) => fieldLiteral(fields.get(column))).join(", ")}]`;
  }
  const title = fields.get("title") ?? fields.get("name") ?? fields.get("label");
  const description = fields.get("description") ?? fields.get("detail");
  if (!title && !description) {
    const values = [...fields.values()].map((field) => fieldLiteral(field));
    return `[${values.join(", ")}]`;
  }
  const head = dimensionLiteral(title, fields.get("marker"));
  if (description?.stringValue != null && columns && columns.length >= 2) {
    const parts = splitDescription(description.stringValue, columns).map(quoteLang);
    const cells = [head, ...parts];
    while (cells.length < columns.length) {
      cells.push(quoteLang("—"));
    }
    return `[${cells.slice(0, columns.length).join(", ")}]`;
  }
  const cells = [head];
  if (description) {
    cells.push(fieldLiteral(description));
  }
  if (columns) {
    while (cells.length < columns.length) {
      cells.push(quoteLang("—"));
    }
    return `[${cells.slice(0, columns.length).join(", ")}]`;
  }
  return `[${cells.join(", ")}]`;
}

/** Rewrite one `[...]` of row objects. Returns null when the array should stay as written. */
function rewriteObjectRowArray(src: string, bracketStart: number, columns: string[] | null): string | null {
  if (src[bracketStart] !== "[") {
    return null;
  }
  const end = readDelimited(src, bracketStart);
  if (end == null) {
    return null;
  }
  const parts = splitCommas(src, bracketStart + 1, end - 1).filter((part) => src.slice(part.start, part.end).trim());
  if (!parts.length) {
    return null;
  }
  const rows: string[] = [];
  let sawObject = false;
  for (const part of parts) {
    const at = skipWs(src, part.start);
    const body = src.slice(at, part.end).trim();
    if (body.startsWith("[")) {
      rows.push(body);
      continue;
    }
    if (!body.startsWith("{")) {
      return null;
    }
    const fields = parseFields(src, at);
    if (!fields) {
      return null;
    }
    sawObject = true;
    rows.push(objectToRow(fields, columns));
  }
  if (!sawObject) {
    return null;
  }
  return `[${rows.join(", ")}]`;
}

function rememberColumns(bindings: Map<string, string[] | null>, name: string, columns: string[] | null): void {
  if (!bindings.has(name)) {
    bindings.set(name, columns);
    return;
  }
  if (bindings.get(name) == null && columns) {
    bindings.set(name, columns);
  }
}

function nthArgIsIdent(src: string, openParen: number, argIndex: number, name: string): boolean {
  let i = openParen + 1;
  for (let arg = 0; arg <= argIndex; arg += 1) {
    i = skipWs(src, i);
    if (arg === argIndex) {
      const ident = readIdent(src, i);
      return ident === name && !IDENT_CONT.test(src[i + name.length] || "");
    }
    const end = skipValue(src, i);
    if (end == null) {
      return false;
    }
    i = skipWs(src, end);
    if (src[i] !== ",") {
      return false;
    }
    i += 1;
  }
  return false;
}

function referencedAsChartData(src: string, name: string): boolean {
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < src.length) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    if (
      src.startsWith("Chart", i)
      && identBoundaryBefore(src, i)
      && !IDENT_CONT.test(src[i + 5] || "")
    ) {
      const open = skipWs(src, i + 5);
      if (src[open] === "(" && nthArgIsIdent(src, open, 1, name)) {
        return true;
      }
    }
    i += 1;
  }
  return false;
}

function findArrayAssignment(src: string, name: string): SourceRange | null {
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < src.length) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    if (
      src.startsWith(name, i)
      && identBoundaryBefore(src, i)
      && !IDENT_CONT.test(src[i + name.length] || "")
    ) {
      let j = skipWs(src, i + name.length);
      if (src[j] === "=" && src[j + 1] !== "=") {
        j = skipWs(src, j + 1);
        if (src[j] === "[") {
          const end = readDelimited(src, j);
          if (end != null) {
            return { start: j, end };
          }
        }
      }
    }
    i += 1;
  }
  return null;
}

/**
 * Models often feed List items (`{title, description, marker}`) to Table, whose
 * rows must be arrays. Rewrite those objects into cell arrays before validation.
 */
export function coerceObjectTableRows(program: string): string {
  if (!program || !program.includes("Table(")) {
    return program;
  }

  const bindings = new Map<string, string[] | null>();
  const inline: { start: number; end: number; columns: string[] | null }[] = [];
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < program.length) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    if (
      program.startsWith("Table", i)
      && identBoundaryBefore(program, i)
      && !IDENT_CONT.test(program[i + 5] || "")
    ) {
      const open = skipWs(program, i + 5);
      if (program[open] === "(") {
        let cursor = skipWs(program, open + 1);
        let columns: string[] | null = null;
        if (program[cursor] === "[") {
          const parsed = readStringArray(program, cursor);
          if (parsed) {
            columns = parsed.values;
            cursor = skipWs(program, parsed.end);
          } else {
            const end = readDelimited(program, cursor);
            cursor = end == null ? cursor : skipWs(program, end);
          }
        } else {
          const end = skipValue(program, cursor);
          cursor = end == null ? cursor : skipWs(program, end);
        }
        if (program[cursor] === ",") {
          cursor = skipWs(program, cursor + 1);
          if (program[cursor] === "[") {
            const end = readDelimited(program, cursor);
            if (end != null) {
              inline.push({ start: cursor, end, columns });
            }
          } else {
            const ident = readIdent(program, cursor);
            if (ident && program[cursor + ident.length] !== "(") {
              rememberColumns(bindings, ident, columns);
            }
          }
        }
      }
    }
    i += 1;
  }

  const replacements: { start: number; end: number; text: string }[] = [];
  for (const item of inline) {
    const text = rewriteObjectRowArray(program, item.start, item.columns);
    if (text) {
      replacements.push({ start: item.start, end: item.end, text });
    }
  }
  for (const [name, columns] of bindings) {
    if (referencedAsChartData(program, name)) {
      continue;
    }
    const found = findArrayAssignment(program, name);
    if (!found) {
      continue;
    }
    const text = rewriteObjectRowArray(program, found.start, columns);
    if (text) {
      replacements.push({ start: found.start, end: found.end, text });
    }
  }
  if (!replacements.length) {
    return program;
  }
  replacements.sort((a, b) => b.start - a.start);
  let out = program;
  for (const item of replacements) {
    out = `${out.slice(0, item.start)}${item.text}${out.slice(item.end)}`;
  }
  return out;
}

type TopLevelStmt = {
  /** Inclusive start of the statement (first non-ws of the assignment). */
  start: number;
  /** Exclusive end (usually at the newline before the next stmt, or EOF). */
  end: number;
  /** Bare assign name without `$`, or null when the stmt is not `name =` / `$name =`. */
  assignName: string | null;
};

/**
 * Split a program into top-level statements. A statement starts at a top-level
 * assignment and runs until the next top-level assignment (or EOF), tracking
 * (), [], {} so multi-line array/object literals stay in one statement.
 */
function splitTopLevelStatements(src: string): TopLevelStmt[] {
  const stmts: TopLevelStmt[] = [];
  let i = 0;
  const n = src.length;
  const state: ScanState = { inDouble: false, inSingle: false };
  let paren = 0;
  let square = 0;
  let brace = 0;
  let atStmt = true;
  let stmtStart = -1;
  let assignName: string | null = null;

  const flush = (end: number) => {
    if (stmtStart >= 0 && end > stmtStart) {
      stmts.push({ start: stmtStart, end, assignName });
    }
    stmtStart = -1;
    assignName = null;
  };

  while (i < n) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      atStmt = false;
      continue;
    }

    const c = src[i];

    if (c === "\n") {
      i += 1;
      if (paren === 0 && square === 0 && brace === 0) {
        let j = i;
        while (j < n && (src[j] === " " || src[j] === "\t" || src[j] === "\r")) {
          j += 1;
        }
        if (j >= n || isTopLevelAssignmentAt(src, j)) {
          flush(i);
          atStmt = true;
          continue;
        }
      }
      atStmt = false;
      continue;
    }

    if (atStmt && (c === " " || c === "\t" || c === "\r")) {
      i += 1;
      continue;
    }

    if (atStmt && !state.inDouble && !state.inSingle && paren === 0 && square === 0 && brace === 0) {
      if (isTopLevelAssignmentAt(src, i)) {
        flush(i);
        stmtStart = i;
        let k = i;
        const dollar = src[k] === "$";
        if (dollar) {
          k += 1;
        }
        assignName = readIdent(src, k);
        atStmt = false;
        i += 1;
        continue;
      }
    }

    atStmt = false;

    if (!state.inDouble && !state.inSingle) {
      if (c === "(") {
        paren += 1;
      } else if (c === ")") {
        paren = Math.max(0, paren - 1);
      } else if (c === "[") {
        square += 1;
      } else if (c === "]") {
        square = Math.max(0, square - 1);
      } else if (c === "{") {
        brace += 1;
      } else if (c === "}") {
        brace = Math.max(0, brace - 1);
      }
    }

    i += 1;
  }

  flush(n);
  return stmts;
}

/** Earliest index of `Table(..., name)` / `Table(..., $name)` for each row binding. */
function firstTableRowUseIndex(src: string): Map<string, number> {
  const uses = new Map<string, number>();
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < src.length) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    if (
      src.startsWith("Table", i)
      && identBoundaryBefore(src, i)
      && !IDENT_CONT.test(src[i + 5] || "")
    ) {
      const open = skipWs(src, i + 5);
      if (src[open] === "(") {
        let cursor = skipWs(src, open + 1);
        const firstEnd = skipValue(src, cursor);
        if (firstEnd != null) {
          cursor = skipWs(src, firstEnd);
          if (src[cursor] === ",") {
            cursor = skipWs(src, cursor + 1);
            const dollar = src[cursor] === "$";
            const nameAt = dollar ? cursor + 1 : cursor;
            const ident = readIdent(src, nameAt);
            if (ident && src[nameAt + ident.length] !== "(") {
              if (!uses.has(ident)) {
                uses.set(ident, i);
              }
            }
          }
        }
      }
    }
    i += 1;
  }
  return uses;
}

/**
 * Move `name = [...]` / `$name = [...]` statements that Table references to before
 * the first Table use. LLM often writes the section with Table first and the row
 * data afterward; `$state` init then sees null `/rows`.
 */
export function hoistTableRowBindings(program: string): string {
  if (!program || !program.includes("Table(")) {
    return program;
  }

  const uses = firstTableRowUseIndex(program);
  if (uses.size === 0) {
    return program;
  }

  const stmts = splitTopLevelStatements(program);
  if (stmts.length < 2) {
    return program;
  }

  const assignIndex = new Map<string, number>();
  for (let i = 0; i < stmts.length; i += 1) {
    const name = stmts[i].assignName;
    if (name && uses.has(name) && !assignIndex.has(name)) {
      // Only hoist array-literal row data (not derived expressions).
      const body = program.slice(stmts[i].start, stmts[i].end);
      const eq = body.indexOf("=");
      if (eq < 0) {
        continue;
      }
      const valueAt = skipWs(body, eq + 1);
      if (body[valueAt] !== "[") {
        continue;
      }
      assignIndex.set(name, i);
    }
  }

  /** fromStmtIndex → insert before this stmt index (first Table use). */
  const hoistBefore = new Map<number, number>();
  for (const [name, useAt] of uses) {
    const from = assignIndex.get(name);
    if (from == null) {
      continue;
    }
    let before = stmts.findIndex((stmt) => stmt.start <= useAt && useAt < stmt.end);
    if (before < 0) {
      before = 0;
    }
    if (from > before) {
      const prev = hoistBefore.get(from);
      // Same binding used in several Tables: hoist before the earliest use.
      hoistBefore.set(from, prev == null ? before : Math.min(prev, before));
    }
  }
  if (!hoistBefore.size) {
    return program;
  }

  // beforeIdx → assignment stmt indexes to place immediately before it (stable by from).
  const pending = new Map<number, number[]>();
  const hoisted = new Set<number>();
  const fromIndexes = [...hoistBefore.keys()].sort((a, b) => a - b);
  for (const from of fromIndexes) {
    const before = hoistBefore.get(from)!;
    const list = pending.get(before) ?? [];
    list.push(from);
    pending.set(before, list);
    hoisted.add(from);
  }

  const order: number[] = [];
  for (let i = 0; i < stmts.length; i += 1) {
    const insert = pending.get(i);
    if (insert) {
      for (const from of insert) {
        order.push(from);
      }
    }
    if (!hoisted.has(i)) {
      order.push(i);
    }
  }

  const parts: string[] = [];
  for (const idx of order) {
    const text = program.slice(stmts[idx].start, stmts[idx].end).replace(/\s+$/u, "");
    if (text) {
      parts.push(text);
    }
  }
  // Preserve a single trailing newline when the source had one.
  const trailing = /\r?\n$/u.test(program) ? program.match(/\r?\n$/u)![0] : "";
  return `${parts.join("\n")}${trailing}`;
}

type FindStateBinding = {
  name: string;
  /** Full `@Find(...)` call text. */
  findExpr: string;
  stmtStart: number;
  stmtEnd: number;
};

/**
 * `$name = @Find(list, field, value)` — only `$` state assignments whose RHS is a
 * single @Find call (optional trailing whitespace).
 */
function findStateFindBindings(src: string): FindStateBinding[] {
  const out: FindStateBinding[] = [];
  for (const stmt of splitTopLevelStatements(src)) {
    if (!stmt.assignName) {
      continue;
    }
    const body = src.slice(stmt.start, stmt.end);
    let i = 0;
    if (body[i] !== "$") {
      continue;
    }
    i += 1;
    const name = readIdent(body, i);
    if (!name || name !== stmt.assignName) {
      continue;
    }
    i = skipInlineWs(body, i + name.length);
    if (body[i] !== "=") {
      continue;
    }
    i = skipWs(body, i + 1);
    if (!body.startsWith("@Find", i) || IDENT_CONT.test(body[i + 5] || "")) {
      continue;
    }
    const open = skipWs(body, i + 5);
    if (body[open] !== "(") {
      continue;
    }
    const close = readDelimited(body, open);
    if (close == null) {
      continue;
    }
    if (body.slice(close).trim()) {
      continue;
    }
    out.push({
      name,
      findExpr: body.slice(i, close).trim(),
      stmtStart: stmt.start,
      stmtEnd: stmt.end,
    });
  }
  return out;
}

function countIdentRefs(src: string, name: string, skipRanges: SourceRange[]): number {
  let count = 0;
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < src.length) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    if (skipRanges.some((range) => i >= range.start && i < range.end)) {
      i += 1;
      continue;
    }
    const dollar = src[i] === "$";
    const at = dollar ? i + 1 : i;
    if (
      src.startsWith(name, at)
      && identBoundaryBefore(src, dollar ? i : at)
      && !IDENT_CONT.test(src[at + name.length] || "")
    ) {
      count += 1;
      i = at + name.length;
      continue;
    }
    i += 1;
  }
  return count;
}

/**
 * `$currentStep = @Find(stepData, "s", $step)` then `Title($currentStep.title)` leaves
 * the title empty: library `@Find` is not a core builtin, so `$state` init becomes null.
 * Inline member access onto the Find call and drop the dead binding when unused.
 */
export function inlineFindStateMembers(program: string): string {
  if (!program || !program.includes("@Find")) {
    return program;
  }

  const bindings = findStateFindBindings(program);
  if (!bindings.length) {
    return program;
  }

  let out = program;
  // Replace members before deleting statements so ranges stay valid if we rewrite
  // from the end of the string.
  const memberReplacements: { start: number; end: number; text: string }[] = [];
  for (const binding of bindings) {
    const state: ScanState = { inDouble: false, inSingle: false };
    let i = 0;
    while (i < out.length) {
      const jumped = advanceStringOrComment(out, i, state);
      if (jumped != null) {
        i = jumped;
        continue;
      }
      // Skip the `$name = @Find(...)` statement itself.
      if (i >= binding.stmtStart && i < binding.stmtEnd) {
        i = binding.stmtEnd;
        continue;
      }
      const dollar = out[i] === "$";
      const at = dollar ? i + 1 : i;
      if (
        out.startsWith(binding.name, at)
        && identBoundaryBefore(out, dollar ? i : at)
        && !IDENT_CONT.test(out[at + binding.name.length] || "")
      ) {
        const afterName = at + binding.name.length;
        if (out[afterName] === ".") {
          const prop = readIdent(out, afterName + 1);
          if (prop) {
            memberReplacements.push({
              start: dollar ? i : at,
              end: afterName + 1 + prop.length,
              text: `${binding.findExpr}.${prop}`,
            });
            i = afterName + 1 + prop.length;
            continue;
          }
        }
        i = afterName;
        continue;
      }
      i += 1;
    }
  }
  if (memberReplacements.length) {
    memberReplacements.sort((a, b) => b.start - a.start);
    for (const item of memberReplacements) {
      out = `${out.slice(0, item.start)}${item.text}${out.slice(item.end)}`;
    }
  }

  // Drop `$name = @Find(...)` when nothing else references name / $name.
  const dropRanges: SourceRange[] = [];
  for (const binding of findStateFindBindings(out)) {
    const refs = countIdentRefs(out, binding.name, [{ start: binding.stmtStart, end: binding.stmtEnd }]);
    if (refs === 0) {
      dropRanges.push({ start: binding.stmtStart, end: binding.stmtEnd });
    }
  }
  if (!dropRanges.length) {
    return out;
  }
  dropRanges.sort((a, b) => b.start - a.start);
  for (const range of dropRanges) {
    let from = range.start;
    let to = range.end;
    // Statements from splitTopLevelStatements usually already include a trailing
    // newline. Only eat a preceding newline when the range ends at EOF mid-line.
    if (to < out.length && out[to - 1] !== "\n" && from > 0 && out[from - 1] === "\n") {
      from -= 1;
    }
    out = `${out.slice(0, from)}${out.slice(to)}`;
  }
  return out;
}

const KNOWN_COMPONENTS = new Set([
  "Col", "Row", "Box", "Grid", "Card", "Carousel", "Popover", "Divider", "Spacer", "Form",
  "Title", "Text", "Caption", "Label", "Badge", "Link", "List", "ListItem", "Markdown", "Quote", "Code", "Math",
  "Button", "IconButton", "Pressable", "Input", "TextArea", "Select", "SegmentedControl", "Slider",
  "Checkbox", "RadioGroup", "DatePicker", "Timer",
  "SearchImage", "Image", "Icon", "Table", "Chart", "Map", "MapMarker", "YouTube",
  "Flashcard", "Celebration", "HtmlView", "Action",
  "Svg", "G", "Circle", "Ellipse", "Rect", "Line", "Path", "Polyline", "Polygon", "SvgText",
]);

const ITEM_CALL = /^([A-Za-z_][A-Za-z0-9_]*)\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)$/;
const NULL_EACH_STUB = /^@Each\(\s*\[\s*0\s*\]\s*,\s*["']_["']\s*,\s*null\s*\)$/;

function isNullEachStub(rhs: string): boolean {
  const text = rhs.trim();
  return text === "null" || NULL_EACH_STUB.test(text);
}

function bindingMap(program: string): Map<string, string> {
  const bindings = new Map<string, string>();
  for (const stmt of splitTopLevelStatements(program)) {
    if (!stmt.assignName || bindings.has(stmt.assignName)) {
      continue;
    }
    const body = program.slice(stmt.start, stmt.end);
    const eq = body.indexOf("=");
    if (eq < 0) {
      continue;
    }
    bindings.set(stmt.assignName, body.slice(eq + 1).trim());
  }
  return bindings;
}

function splitTopLevelTernary(src: string): { thenBranch: string; elseBranch: string } | null {
  const state: ScanState = { inDouble: false, inSingle: false };
  let depth = 0;
  let question = -1;
  for (let i = 0; i < src.length; i += 1) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped - 1;
      continue;
    }
    const c = src[i];
    if (c === "(" || c === "[" || c === "{") {
      depth += 1;
    } else if (c === ")" || c === "]" || c === "}") {
      depth = Math.max(0, depth - 1);
    } else if (c === "?" && depth === 0 && question < 0) {
      question = i;
    } else if (c === ":" && depth === 0 && question >= 0) {
      return {
        thenBranch: src.slice(question + 1, i).trim(),
        elseBranch: src.slice(i + 1).trim(),
      };
    }
  }
  return null;
}

function firstCallArg(src: string): string | null {
  const open = src.indexOf("(");
  if (open < 0 || src[open] !== "(") {
    return null;
  }
  const close = readDelimited(src, open);
  if (close == null) {
    return null;
  }
  const parts = splitCommas(src, open + 1, close - 1);
  if (!parts.length) {
    return null;
  }
  return src.slice(parts[0].start, parts[0].end).trim();
}

/** Follow $names, @Filter and ternaries until an array literal of objects. */
function findObjectArrayLiteral(
  expr: string,
  bindings: Map<string, string>,
  seen: Set<string>,
): string | null {
  const text = expr.trim();
  if (!text || seen.has(text)) {
    return null;
  }
  seen.add(text);
  if (text.startsWith("[")) {
    return text;
  }
  const ternary = splitTopLevelTernary(text);
  if (ternary) {
    return findObjectArrayLiteral(ternary.thenBranch, bindings, seen)
      || findObjectArrayLiteral(ternary.elseBranch, bindings, seen);
  }
  if (text.startsWith("@Filter") || text.startsWith("@Each")) {
    const arg = firstCallArg(text);
    return arg ? findObjectArrayLiteral(arg, bindings, seen) : null;
  }
  const ident = text.startsWith("$") ? text.slice(1) : text;
  if (ASCII_IDENT.test(ident)) {
    const rhs = bindings.get(ident);
    return rhs ? findObjectArrayLiteral(rhs, bindings, seen) : null;
  }
  return null;
}

function fieldsFromArrayLiteral(src: string): { key: string; kind: "array" | "scalar" }[] | null {
  const text = src.trim();
  if (text[0] !== "[") {
    return null;
  }
  const state: ScanState = { inDouble: false, inSingle: false };
  let brace = -1;
  for (let i = 0; i < text.length; i += 1) {
    const jumped = advanceStringOrComment(text, i, state);
    if (jumped != null) {
      i = jumped - 1;
      continue;
    }
    if (text[i] === "{") {
      brace = i;
      break;
    }
  }
  if (brace < 0) {
    return null;
  }
  const fields = parseFields(text, brace);
  if (!fields || fields.size === 0) {
    return null;
  }
  const out: { key: string; kind: "array" | "scalar" }[] = [];
  for (const [key, field] of fields) {
    if (!ASCII_IDENT.test(key)) {
      continue;
    }
    out.push({ key, kind: field.raw.trim().startsWith("[") ? "array" : "scalar" });
  }
  return out.length ? out : null;
}

function priorityBadge(varName: string): string {
  const value = `${varName}.priority`;
  const label = `${value} == "high" ? "高" : ${value} == "medium" ? "中" : ${value} == "low" ? "低" : ${value} + ""`;
  const color = `${value} == "high" ? "danger" : ${value} == "medium" ? "warning" : ${value} == "low" ? "success" : "neutral"`;
  return `Badge(${label}, ${color})`;
}

/**
 * When models leave `taskCard = @Each([0], "_", null)`, synthesize a readable
 * card from object fields so list / kanban columns are not blank.
 */
function renderItemCard(
  varName: string,
  fields: { key: string; kind: "array" | "scalar" }[],
): string | null {
  const skip = new Set(["id", "status"]);
  const titleKey = fields.find(
    (field) => field.kind === "scalar"
      && (field.key === "title" || field.key === "name" || field.key === "label"),
  )?.key;
  const dueKey = fields.find(
    (field) => field.kind === "scalar" && (field.key === "due" || field.key === "date"),
  )?.key;
  const nodes: string[] = [];
  if (titleKey) {
    nodes.push(`Text(${varName}.${titleKey} + "", "sm", null, "semibold")`);
  }
  const meta: string[] = [];
  if (fields.some((field) => field.key === "priority" && field.kind === "scalar")) {
    meta.push(priorityBadge(varName));
  }
  if (dueKey) {
    meta.push(`Text(${varName}.${dueKey} + "", "xs", "muted")`);
  }
  if (meta.length) {
    nodes.push(`Row([${meta.join(", ")}], 2, "center", null, true)`);
  }
  const tagVar = varName === "tg" ? "tag" : "tg";
  for (const field of fields) {
    if (field.kind !== "array" || skip.has(field.key)) {
      continue;
    }
    nodes.push(
      `Row(@Each(${varName}.${field.key}, "${tagVar}", Badge(${tagVar} + "", "info")), 1, null, null, true)`,
    );
  }
  for (const field of fields) {
    if (
      field.kind === "array"
      || skip.has(field.key)
      || field.key === titleKey
      || field.key === "priority"
      || field.key === dueKey
    ) {
      continue;
    }
    nodes.push(`Text(${varName}.${field.key} + "", "xs", "muted")`);
  }
  if (!nodes.length) {
    return null;
  }
  return `Card([${nodes.join(", ")}], null, 2, 2)`;
}

function readLoopVar(src: string, range: SourceRange): string | null {
  const at = skipWs(src, range.start);
  const quoted = readQuoted(src, at);
  if (!quoted || src.slice(quoted.end, range.end).trim()) {
    return null;
  }
  return quoted.value;
}

const BARE_ITEM = /^([A-Za-z_][A-Za-z0-9_]*)$/;

/** Identifiers used as values, not member names, `$state`, calls, or object keys. */
function collectValueRefs(src: string): string[] {
  const names: string[] = [];
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < src.length) {
    const jumped = advanceStringOrComment(src, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    const ident = readIdent(src, i);
    if (!ident) {
      i += 1;
      continue;
    }
    const prev = i > 0 ? src[i - 1] : "";
    const attached = prev === "." || prev === "$" || prev === "@" || IDENT_CONT.test(prev);
    const after = skipWs(src, i + ident.length);
    const next = src[after] || "";
    if (!attached && next !== "(" && next !== ":") {
      names.push(ident);
    }
    i += ident.length;
  }
  return names;
}

/**
 * True when this statement, or a statement it names, reads `loopVar`.
 * Member access (`p.name`) and `$state` do not count as statement refs.
 */
function statementUsesLoopVar(
  name: string,
  loopVar: string,
  bindings: Map<string, string>,
  memo: Map<string, boolean>,
  stack: Set<string>,
): boolean {
  const cached = memo.get(name);
  if (cached != null) {
    return cached;
  }
  if (stack.has(name) || KNOWN_COMPONENTS.has(name) || name === loopVar) {
    return false;
  }
  const body = bindings.get(name);
  if (body == null || isNullEachStub(body)) {
    memo.set(name, false);
    return false;
  }
  stack.add(name);
  let uses = countIdentRefs(body, loopVar, []) > 0;
  if (!uses) {
    for (const ref of collectValueRefs(body)) {
      if (statementUsesLoopVar(ref, loopVar, bindings, memo, stack)) {
        uses = true;
        break;
      }
    }
  }
  stack.delete(name);
  memo.set(name, uses);
  return uses;
}

function componentHelperBody(name: string, bindings: Map<string, string>): string | null {
  const helper = bindings.get(name);
  if (!helper || isNullEachStub(helper)) {
    return null;
  }
  const head = readIdent(helper, skipWs(helper, 0));
  if (!head || !KNOWN_COMPONENTS.has(head)) {
    return null;
  }
  return helper.trim();
}

/** End index of `helper(loopVar)` when `start` sits on `(`, otherwise null. */
function loopHelperCallEnd(expr: string, start: number, loopVar: string): number | null {
  if (expr[start] !== "(") {
    return null;
  }
  const close = readDelimited(expr, start);
  if (close == null) {
    return null;
  }
  return expr.slice(start + 1, close - 1).trim() === loopVar ? close : null;
}

/**
 * Splice helper statements that close over `loopVar` into `expr`.
 * `p.name` stays a member read; `imgRow` / `dateBlock(it)` become that statement's body.
 * Known components such as `Card(itCard(it))` stay calls; only the inner helper expands.
 */
function expandLoopBoundRefs(
  expr: string,
  loopVar: string,
  bindings: Map<string, string>,
  stack: Set<string>,
  memo: Map<string, boolean>,
): string {
  let out = "";
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < expr.length) {
    const jumped = advanceStringOrComment(expr, i, state);
    if (jumped != null) {
      out += expr.slice(i, jumped);
      i = jumped;
      continue;
    }
    const ident = readIdent(expr, i);
    if (!ident) {
      out += expr[i];
      i += 1;
      continue;
    }
    const prev = i > 0 ? expr[i - 1] : "";
    const attached = prev === "." || prev === "$" || prev === "@" || IDENT_CONT.test(prev);
    const after = skipWs(expr, i + ident.length);
    const next = expr[after] || "";
    const helperBody = !attached && ident !== loopVar && !KNOWN_COMPONENTS.has(ident)
      ? componentHelperBody(ident, bindings)
      : null;
    const callEnd = helperBody && next === "("
      ? loopHelperCallEnd(expr, after, loopVar)
      : null;
    if (helperBody && callEnd != null && !stack.has(ident)) {
      const nextStack = new Set(stack);
      nextStack.add(ident);
      out += expandLoopBoundRefs(helperBody, loopVar, bindings, nextStack, memo);
      i = callEnd;
      continue;
    }
    const body = helperBody && next !== "(" && next !== ":"
      ? helperBody
      : null;
    if (
      body
      && statementUsesLoopVar(ident, loopVar, bindings, memo, stack)
      && !stack.has(ident)
    ) {
      const nextStack = new Set(stack);
      nextStack.add(ident);
      out += expandLoopBoundRefs(body, loopVar, bindings, nextStack, memo);
      i += ident.length;
      continue;
    }
    out += ident;
    i += ident.length;
  }
  return out;
}

/**
 * `@Each(rows, "t", taskCard(t))` and `@Each(rows, "t", taskCard)` evaluate the
 * helper outside the loop, so `t` is unbound and the row renders blank.
 * Inline a real helper (and nested helpers that read `t`). The same helpers
 * nested in a larger template, such as `Pressable([dateBlock(it), itCard(it)])`,
 * are expanded in place. When the whole template is a null stub or missing
 * helper, synthesize a card from the list's object fields.
 */
export function inlineUnknownEachItemCalls(program: string): string {
  if (!program || !program.includes("@Each(")) {
    return program;
  }
  const bindings = bindingMap(program);
  const memo = new Map<string, boolean>();
  const replacements: { start: number; end: number; text: string }[] = [];
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < program.length) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    const isEach = program.startsWith("@Each", i)
      && identBoundaryBefore(program, i)
      && !IDENT_CONT.test(program[i + 5] || "");
    if (!isEach) {
      i += 1;
      continue;
    }
    const open = skipWs(program, i + 5);
    if (program[open] !== "(") {
      i += 1;
      continue;
    }
    const close = readDelimited(program, open);
    if (close == null) {
      i += 5;
      continue;
    }
    const args = splitCommas(program, open + 1, close - 1);
    if (args.length >= 3) {
      const loopVar = readLoopVar(program, args[1]);
      let start = args[2].start;
      let end = args[2].end;
      while (start < end && /\s/.test(program[start])) {
        start += 1;
      }
      while (end > start && /\s/.test(program[end - 1])) {
        end -= 1;
      }
      const raw = program.slice(start, end);
      const call = ITEM_CALL.exec(raw);
      const bare = BARE_ITEM.exec(raw);
      const callName = loopVar && call && call[2] === loopVar && !KNOWN_COMPONENTS.has(call[1])
        ? call[1]
        : null;
      const bareName = loopVar && !callName && bare && bare[1] !== loopVar && !KNOWN_COMPONENTS.has(bare[1])
        ? bare[1]
        : null;
      const helperName = callName || bareName;
      if (loopVar && helperName) {
        const helper = bindings.get(helperName);
        const componentBody = componentHelperBody(helperName, bindings);
        const usesLoop = statementUsesLoopVar(helperName, loopVar, bindings, memo, new Set());
        let text: string | null = null;
        if (componentBody && (callName || usesLoop)) {
          const stack = new Set<string>([helperName]);
          text = expandLoopBoundRefs(componentBody, loopVar, bindings, stack, memo);
        } else if (
          !componentBody
          && (callName || (helper != null && isNullEachStub(helper)))
        ) {
          const literal = findObjectArrayLiteral(
            program.slice(args[0].start, args[0].end),
            bindings,
            new Set(),
          );
          const fields = literal ? fieldsFromArrayLiteral(literal) : null;
          text = fields ? renderItemCard(loopVar, fields) : null;
        }
        if (text) {
          replacements.push({ start, end, text });
        }
      } else if (loopVar) {
        const expanded = expandLoopBoundRefs(raw, loopVar, bindings, new Set(), memo);
        if (expanded !== raw) {
          replacements.push({ start, end, text: expanded });
        }
      }
    }
    i += 5;
  }
  if (!replacements.length) {
    return program;
  }
  replacements.sort((a, b) => b.start - a.start);
  let out = program;
  for (const item of replacements) {
    out = `${out.slice(0, item.start)}${item.text}${out.slice(item.end)}`;
  }
  return out;
}

function isStateGatedComponent(rhs: string): boolean {
  const text = rhs.trim();
  if (!text.startsWith("$")) {
    return false;
  }
  const ternary = splitTopLevelTernary(text);
  if (!ternary || ternary.elseBranch.trim() !== "null") {
    return false;
  }
  const name = readIdent(ternary.thenBranch, skipWs(ternary.thenBranch, 0));
  return Boolean(name && KNOWN_COMPONENTS.has(name));
}

/**
 * A button can `@Set($showForm, true)` while the only UI for that flag is an
 * unreferenced `formOverlay = $showForm ? Box(...) : null`. Append those
 * statements to root so the click has something to show.
 */
export function attachUnreferencedOverlays(program: string): string {
  if (!program || !program.includes("?")) {
    return program;
  }
  const stmts = splitTopLevelStatements(program);
  const root = stmts.find((stmt) => stmt.assignName === "root");
  if (!root) {
    return program;
  }
  const names: string[] = [];
  for (const stmt of stmts) {
    if (!stmt.assignName || stmt.assignName === "root") {
      continue;
    }
    const body = program.slice(stmt.start, stmt.end);
    const eq = body.indexOf("=");
    if (eq < 0 || !isStateGatedComponent(body.slice(eq + 1))) {
      continue;
    }
    if (countIdentRefs(program, stmt.assignName, [{ start: stmt.start, end: stmt.end }]) > 0) {
      continue;
    }
    names.push(stmt.assignName);
  }
  if (!names.length) {
    return program;
  }
  const rootBody = program.slice(root.start, root.end);
  const eq = rootBody.indexOf("=");
  const valueAt = skipWs(rootBody, eq + 1);
  const callName = readIdent(rootBody, valueAt);
  if (!callName || !KNOWN_COMPONENTS.has(callName)) {
    return program;
  }
  const openParen = skipWs(rootBody, valueAt + callName.length);
  if (rootBody[openParen] !== "(") {
    return program;
  }
  const firstArg = skipWs(rootBody, openParen + 1);
  if (rootBody[firstArg] !== "[") {
    return program;
  }
  const arrayStart = root.start + firstArg;
  const arrayEnd = readDelimited(program, arrayStart);
  if (arrayEnd == null) {
    return program;
  }
  const inner = program.slice(arrayStart + 1, arrayEnd - 1).trim();
  const missing = names.filter((name) => !inner.split(/[^\w$]+/).includes(name));
  if (!missing.length) {
    return program;
  }
  const nextInner = inner ? `${inner}, ${missing.join(", ")}` : missing.join(", ");
  return `${program.slice(0, arrayStart + 1)}${nextInner}${program.slice(arrayEnd - 1)}`;
}

const ASSIGNMENT_LINE = /^\s*\$?[A-Za-z_][A-Za-z0-9_]*\s*=/;

/** Line-start fences only. A ``` inside a string (Code(...)) stays. */
function extractFencedProgram(program: string): string {
  const blocks: string[] = [];
  let out = "";
  let i = 0;
  let inDouble = false;
  let inSingle = false;
  let lineStart = true;
  while (i < program.length) {
    const c = program[i];
    if (inDouble) {
      out += c;
      if (c === "\\" && i + 1 < program.length) {
        out += program[i + 1];
        i += 2;
        continue;
      }
      if (c === "\"") inDouble = false;
      if (c === "\n") lineStart = true;
      else if (c !== " " && c !== "\t") lineStart = false;
      i += 1;
      continue;
    }
    if (inSingle) {
      out += c;
      if (c === "\\" && i + 1 < program.length) {
        out += program[i + 1];
        i += 2;
        continue;
      }
      if (c === "'") inSingle = false;
      if (c === "\n") lineStart = true;
      else if (c !== " " && c !== "\t") lineStart = false;
      i += 1;
      continue;
    }
    if (c === "\"") {
      inDouble = true;
      lineStart = false;
      out += c;
      i += 1;
      continue;
    }
    if (c === "'") {
      inSingle = true;
      lineStart = false;
      out += c;
      i += 1;
      continue;
    }
    if (lineStart && program.startsWith("```", i)) {
      const lineEnd = program.indexOf("\n", i);
      const bodyStart = lineEnd < 0 ? program.length : lineEnd + 1;
      const close = program.indexOf("\n```", bodyStart - 1);
      if (close >= 0) {
        blocks.push(program.slice(bodyStart, close));
        i = close + 4;
        if (program[i] === "\r") i += 1;
        while (i < program.length && program[i] !== "\n" && program[i] !== "`") i += 1;
        if (program[i] === "\n") i += 1;
        lineStart = true;
        continue;
      }
    }
    out += c;
    if (c === "\n") lineStart = true;
    else if (c !== " " && c !== "\t") lineStart = false;
    i += 1;
  }
  const programs = blocks.filter((block) => block.split("\n").some((line) => ASSIGNMENT_LINE.test(line)));
  if (!programs.length) return out;
  return programs.join("\n");
}

/** A line the parser can use: an assignment or a call. Sentences around it are prose. */
function isProseLine(line: string): boolean {
  const text = line.trim();
  if (!text) return true;
  if (ASSIGNMENT_LINE.test(line)) return false;
  if (/^[@$]/.test(text)) return false;
  if (/^[A-Za-z_][A-Za-z0-9_]*\s*[([]/.test(text)) return false;
  if (/^[[{]/.test(text)) return false;
  return true;
}

function trimProse(program: string): string {
  const lines = program.split("\n");
  let start = 0;
  while (start < lines.length && isProseLine(lines[start])) start += 1;
  if (start >= lines.length) return program;
  let end = lines.length;
  while (end > start && isProseLine(lines[end - 1])) end -= 1;
  return lines.slice(start, end).join("\n");
}

/**
 * Drop model wrappers the tokenizer would otherwise swallow or mis-parse:
 * markdown fences, and prose before the first assignment / after the last one.
 * A fragment that has no assignment yet is returned unchanged so streaming
 * still parses.
 */
export function stripProgramWrapper(program: string): string {
  if (!program) return program;
  return trimProse(extractFencedProgram(program));
}

/**
 * Progressive builds often leave `@Filter(rows, "region", "==", "")` as a stub.
 * That keeps only empty-field rows and blanks KPI/charts/tables. The same file
 * uses `"!="` + `""` elsewhere as a no-op pass-through — rewrite the literal
 * empty-equality form to match.
 */
export function rewriteEmptyEqFilter(program: string): string {
  if (!program || !program.includes("@Filter")) {
    return program;
  }

  let out = "";
  let i = 0;
  const n = program.length;
  const state: ScanState = { inDouble: false, inSingle: false };

  while (i < n) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }

    if (
      !state.inDouble
      && !state.inSingle
      && program.startsWith("@Filter", i)
      && !IDENT_CONT.test(program[i + 7] || "")
    ) {
      const open = skipWs(program, i + 7);
      if (program[open] !== "(") {
        out += program[i];
        i += 1;
        continue;
      }
      let j = open + 1;
      let paren = 1;
      let square = 0;
      let brace = 0;
      const args: { text: string; start: number; end: number }[] = [];
      let argStart = j;
      const inner: ScanState = { inDouble: false, inSingle: false };
      while (j < n && paren > 0) {
        const hop = advanceStringOrComment(program, j, inner);
        if (hop != null) {
          j = hop;
          continue;
        }
        const c = program[j];
        if (c === "(") paren += 1;
        else if (c === ")") {
          paren -= 1;
          if (paren === 0) {
            const text = program.slice(argStart, j).trim();
            if (text) args.push({ text, start: argStart, end: j });
            j += 1;
            break;
          }
        } else if (c === "[") square += 1;
        else if (c === "]") square = Math.max(0, square - 1);
        else if (c === "{") brace += 1;
        else if (c === "}") brace = Math.max(0, brace - 1);
        else if (c === "," && paren === 1 && square === 0 && brace === 0) {
          args.push({ text: program.slice(argStart, j).trim(), start: argStart, end: j });
          j += 1;
          argStart = j;
          continue;
        }
        j += 1;
      }
      if (paren === 0 && args.length >= 4) {
        const op = args[args.length - 2].text;
        const value = args[args.length - 1].text;
        if ((op === "\"==\"" || op === "'=='") && (value === "\"\"" || value === "''")) {
          const opStart = args[args.length - 2].start;
          const opEnd = args[args.length - 2].end;
          const quote = op[0];
          out += program.slice(i, opStart);
          out += `${quote}!=${quote}`;
          out += program.slice(opEnd, j);
          i = j;
          continue;
        }
      }
      out += program.slice(i, j);
      i = j;
      continue;
    }

    out += program[i];
    i += 1;
  }

  return out;
}

/** Read one top-level `@Each(list, "var", template)` assignment. */
function readEachAssignment(
  program: string,
  name: string,
): { rows: string; itemVar: string; template: string; stmtStart: number; stmtEnd: number } | null {
  const re = new RegExp(`(?:^|\\n)(${name}\\s*=\\s*@Each\\()`, "m");
  const match = re.exec(program);
  if (!match) {
    return null;
  }
  const stmtStart = match.index + (match[0].startsWith("\n") ? 1 : 0);
  const open = program.indexOf("(", match.index + match[0].indexOf("@Each"));
  if (open < 0) {
    return null;
  }
  let i = open + 1;
  let paren = 1;
  let square = 0;
  let brace = 0;
  const args: string[] = [];
  let argStart = i;
  const state: ScanState = { inDouble: false, inSingle: false };
  while (i < program.length && paren > 0) {
    const jumped = advanceStringOrComment(program, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    const c = program[i];
    if (c === "(") paren += 1;
    else if (c === ")") {
      paren -= 1;
      if (paren === 0) {
        const text = program.slice(argStart, i).trim();
        if (text) args.push(text);
        i += 1;
        break;
      }
    } else if (c === "[") square += 1;
    else if (c === "]") square = Math.max(0, square - 1);
    else if (c === "{") brace += 1;
    else if (c === "}") brace = Math.max(0, brace - 1);
    else if (c === "," && paren === 1 && square === 0 && brace === 0) {
      args.push(program.slice(argStart, i).trim());
      i += 1;
      argStart = i;
      continue;
    }
    i += 1;
  }
  if (paren !== 0 || args.length < 3) {
    return null;
  }
  const itemVar = args[1].replace(/^["']|["']$/g, "");
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(itemVar)) {
    return null;
  }
  let stmtEnd = i;
  while (stmtEnd < program.length && (program[stmtEnd] === " " || program[stmtEnd] === "\t")) {
    stmtEnd += 1;
  }
  if (program[stmtEnd] === "\n") {
    stmtEnd += 1;
  }
  return {
    rows: args[0],
    itemVar,
    template: args.slice(2).join(", "),
    stmtStart,
    stmtEnd,
  };
}

/** Strip one layer of wrapping `(...)` when it covers the whole expression. */
function unwrapParens(expr: string): string {
  let text = expr.trim();
  while (text.startsWith("(")) {
    // readDelimited returns the exclusive end index past the closing `)`.
    const close = readDelimited(text, 0);
    if (close == null || close !== text.length) {
      break;
    }
    text = text.slice(1, close - 1).trim();
  }
  return text;
}

/**
 * `@Each(@Range(0, N), "ci", ci == 0 ? A : (ci == 1 ? B : …))` often yields
 * `text: null` in the React path when nested under a row `@Each`. Expand to a
 * plain `[A, B, …]` array so each cell closes over the row item directly.
 */
export function expandRangeCiEachToArray(expr: string): string | null {
  const text = expr.trim();
  if (!text.startsWith("@Each")) {
    return null;
  }
  const open = text.indexOf("(");
  if (open < 0) {
    return null;
  }
  let i = open + 1;
  let paren = 1;
  let square = 0;
  let brace = 0;
  const args: string[] = [];
  let argStart = i;
  const state: ScanState = { inDouble: false, inSingle: false };
  while (i < text.length && paren > 0) {
    const jumped = advanceStringOrComment(text, i, state);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    const c = text[i];
    if (c === "(") paren += 1;
    else if (c === ")") {
      paren -= 1;
      if (paren === 0) {
        const piece = text.slice(argStart, i).trim();
        if (piece) args.push(piece);
        i += 1;
        break;
      }
    } else if (c === "[") square += 1;
    else if (c === "]") square = Math.max(0, square - 1);
    else if (c === "{") brace += 1;
    else if (c === "}") brace = Math.max(0, brace - 1);
    else if (c === "," && paren === 1 && square === 0 && brace === 0) {
      args.push(text.slice(argStart, i).trim());
      i += 1;
      argStart = i;
      continue;
    }
    i += 1;
  }
  if (paren !== 0 || args.length < 3 || text.slice(i).trim() !== "") {
    return null;
  }
  const range = /^@Range\(\s*0\s*,\s*(\d+)\s*\)$/.exec(args[0].trim());
  const itemVar = args[1].replace(/^["']|["']$/g, "");
  if (!range || itemVar !== "ci") {
    return null;
  }
  const count = Number(range[1]);
  if (!Number.isFinite(count) || count < 1 || count > 32) {
    return null;
  }

  const cells: string[] = [];
  let branch = args.slice(2).join(", ");
  while (cells.length < count) {
    branch = unwrapParens(branch);
    const ternary = splitTopLevelTernary(branch);
    if (!ternary) {
      cells.push(branch);
      break;
    }
    const q = branch.indexOf("?");
    const cond = branch.slice(0, q).trim();
    const cm = new RegExp(`^${itemVar}\\s*==\\s*(\\d+)$`).exec(cond);
    if (!cm) {
      return null;
    }
    const idx = Number(cm[1]);
    if (idx !== cells.length || idx >= count) {
      return null;
    }
    cells.push(unwrapParens(ternary.thenBranch));
    branch = ternary.elseBranch;
  }
  if (cells.length < count) {
    cells.push(unwrapParens(branch));
  }
  while (cells.length < count) {
    cells.push("null");
  }
  return `[${cells.slice(0, count).join(", ")}]`;
}

/**
 * `cellValue[ri]` / `rowBg[ri]` tables: iterate rows directly so each cell binds
 * to `o` instead of indexing a prebuilt component matrix (often empty in React).
 */
export function rewriteIndexedTableRows(program: string): string {
  if (!program || !program.includes("[ri]")) {
    return program;
  }

  const cellValue = readEachAssignment(program, "cellValue");
  if (!cellValue) {
    return program;
  }

  const rowsExpr = cellValue.rows.trim();
  const rangeEach = new RegExp(
    `(@Each\\(\\s*@Range\\(\\s*0\\s*,\\s*@Count\\(\\s*${rowsExpr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\)\\s*\\)\\s*,\\s*"ri"\\s*,\\s*)`,
  );
  const rangeMatch = rangeEach.exec(program);
  if (!rangeMatch) {
    return program;
  }

  const rowBg = readEachAssignment(program, "rowBg");
  const expandedCells = expandRangeCiEachToArray(cellValue.template);
  const cellTemplate = expandedCells || cellValue.template;
  let out = program;
  // Iterate the row list with the cellValue item var instead of Range+index.
  out = out.replace(rangeEach, `@Each(${rowsExpr}, "${cellValue.itemVar}", `);
  out = out.split("cellValue[ri]").join(cellTemplate);
  out = out.split(`${rowsExpr}[ri]`).join(cellValue.itemVar);
  if (rowBg && rowBg.rows.trim() === rowsExpr) {
    out = out.split("rowBg[ri]").join(`(${rowBg.template})`);
  }

  const dropHelper = (name: string) => {
    const binding = readEachAssignment(out, name);
    if (!binding) {
      return;
    }
    let refs = 0;
    const state: ScanState = { inDouble: false, inSingle: false };
    let i = 0;
    while (i < out.length) {
      const jumped = advanceStringOrComment(out, i, state);
      if (jumped != null) {
        i = jumped;
        continue;
      }
      if (i >= binding.stmtStart && i < binding.stmtEnd) {
        i = binding.stmtEnd;
        continue;
      }
      if (
        out.startsWith(name, i)
        && identBoundaryBefore(out, i)
        && !IDENT_CONT.test(out[i + name.length] || "")
      ) {
        refs += 1;
        i += name.length;
        continue;
      }
      i += 1;
    }
    if (refs === 0) {
      out = `${out.slice(0, binding.stmtStart)}${out.slice(binding.stmtEnd)}`;
    }
  };
  dropHelper("cellValue");
  dropHelper("rowBg");
  return out;
}

/** Checkbox + N column headers need Range(0, N+1), not Range(0, N). */
export function fixTableHeaderRange(program: string): string {
  if (!program.includes("headerCells") || !program.includes("tableCols")) {
    return program;
  }
  const cols = /tableCols\s*=\s*\[([^\]]*)\]/.exec(program);
  if (!cols) {
    return program;
  }
  let count = 0;
  const inner = cols[1];
  const state: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  let arg = "";
  while (i <= inner.length) {
    const c = inner[i];
    if (i < inner.length) {
      const jumped = advanceStringOrComment(inner, i, state);
      if (jumped != null) {
        arg += inner.slice(i, jumped);
        i = jumped;
        continue;
      }
    }
    if (i === inner.length || (c === "," && !state.inDouble && !state.inSingle)) {
      if (arg.trim()) count += 1;
      arg = "";
      i += 1;
      continue;
    }
    arg += c;
    i += 1;
  }
  if (count < 1) {
    return program;
  }
  // headerCells = @Each(@Range(0, count), …) → Range(0, count+1)
  return program.replace(
    new RegExp(`(headerCells\\s*=\\s*@Each\\(\\s*@Range\\(\\s*0\\s*,\\s*)${count}(\\s*\\))`),
    `$1${count + 1}$2`,
  );
}

const FORM_STATE_BIND =
  /\b(?:Input|TextArea|Select|DatePicker|Slider|Checkbox|RadioGroup|SegmentedControl)\(\s*\$([A-Za-z_][A-Za-z0-9_]*)/g;
const SET_STATE_TARGET = /@(?:Set|Reset)\(\s*\$([A-Za-z_][A-Za-z0-9_]*)/g;

function collectMutableStateNames(program: string): Set<string> {
  const names = new Set<string>();
  const scan: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < program.length) {
    const jumped = advanceStringOrComment(program, i, scan);
    if (jumped != null) {
      i = jumped;
      continue;
    }
    FORM_STATE_BIND.lastIndex = i;
    SET_STATE_TARGET.lastIndex = i;
    const formHit = FORM_STATE_BIND.exec(program);
    const setHit = SET_STATE_TARGET.exec(program);
    const nextForm = formHit && formHit.index === i ? formHit : null;
    const nextSet = setHit && setHit.index === i ? setHit : null;
    if (nextForm) {
      names.add(nextForm[1]);
      i += nextForm[0].length;
      continue;
    }
    if (nextSet) {
      names.add(nextSet[1]);
      i += nextSet[0].length;
      continue;
    }
    i += 1;
  }
  return names;
}

function isLiteralStateDefault(rhs: string): boolean {
  const text = rhs.trim();
  if (!text) {
    return false;
  }
  if (text === "true" || text === "false" || text === "null") {
    return true;
  }
  const first = text[0];
  if (first === "\"" || first === "'" || first === "[" || first === "{") {
    return true;
  }
  return /^-?\d+(\.\d+)?$/.test(text);
}

function rewriteStateRefs(program: string, names: Set<string>): string {
  if (!names.size) {
    return program;
  }
  let out = "";
  const scan: ScanState = { inDouble: false, inSingle: false };
  let i = 0;
  while (i < program.length) {
    const jumped = advanceStringOrComment(program, i, scan);
    if (jumped != null) {
      out += program.slice(i, jumped);
      i = jumped;
      continue;
    }
    if (program[i] === "$") {
      const ident = readIdent(program, i + 1);
      if (ident && names.has(ident) && !IDENT_CONT.test(program[i + 1 + ident.length] || "")) {
        out += ident;
        i += 1 + ident.length;
        continue;
      }
    }
    out += program[i];
    i += 1;
  }
  return out;
}

/**
 * `$tableRows = @Each($sorted, …)` is stored as `$state` and frozen after the
 * first evaluation. Keep `$` only for form fields and `@Set` / `@Reset` targets;
 * derived bindings become value statements so Table and KPIs follow `$records`.
 */
export function rewriteDerivedStateBindings(program: string): string {
  if (!program || !program.includes("$")) {
    return program;
  }
  const mutable = collectMutableStateNames(program);
  const derived = new Set<string>();
  const valueNames = new Set<string>();
  for (const stmt of splitTopLevelStatements(program)) {
    if (!stmt.assignName) {
      continue;
    }
    const body = program.slice(stmt.start, stmt.end);
    const trimmed = body.trimStart();
    if (trimmed.startsWith("$")) {
      const eq = body.indexOf("=");
      const rhs = eq >= 0 ? body.slice(eq + 1) : "";
      // Literal `$records = [...]` can stay state; computed `$tableRows = @Each`
      // must become a value statement so later `$records` updates re-render.
      if (!mutable.has(stmt.assignName) && !isLiteralStateDefault(rhs)) {
        derived.add(stmt.assignName);
      }
    } else {
      valueNames.add(stmt.assignName);
    }
  }
  for (const name of [...derived]) {
    if (valueNames.has(name)) {
      derived.delete(name);
    }
  }
  return rewriteStateRefs(program, derived);
}

/** Normalize an openui-lang program for the upstream parser. */
export function normalizeOpenuiProgram(program: string): string {
  const source = stripProgramWrapper(program);
  return alignOptionalArgs(attachUnreferencedOverlays(inlineUnknownEachItemCalls(
    closeUnbalancedDelimiters(
      shiftAlignBetween(
        repairAllColRowCalls(
          rewriteDerivedStateBindings(
            inlineFindStateMembers(
              aliasBareStateRefs(
                hoistTableRowBindings(
                  coerceObjectTableRows(
                    quoteUnicodeObjectKeys(
                      fixTableHeaderRange(rewriteIndexedTableRows(rewriteEmptyEqFilter(source))),
                    ),
                  ),
                ),
              ),
            ),
          ),
          {
            nullBeforeNumber: true,
            strayBrackets: true,
          },
        ),
      ),
    ),
  )));
}
