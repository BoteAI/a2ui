import { createParser, type OpenUIError } from "@openuidev/lang-core";
import { openuiLibrary } from "../src/library";
import { normalizeOpenuiProgram } from "../src/normalizeProgram";

export {
  aliasBareStateRefs,
  closeUnbalancedDelimiters,
  dropColRowNullBeforeNumber,
  dropStrayClosingBrackets,
  expandRangeCiEachToArray,
  fixTableHeaderRange,
  hoistTableRowBindings,
  inlineFindStateMembers,
  normalizeOpenuiProgram,
  quoteUnicodeObjectKeys,
  rewriteDerivedStateBindings,
  rewriteEmptyEqFilter,
  rewriteIndexedTableRows,
} from "../src/normalizeProgram";

const parser = createParser(openuiLibrary.toJSONSchema(), openuiLibrary.root);

type Node = { type?: string; typeName?: string; props?: Record<string, unknown> };

function summarize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(summarize);
  if (value && typeof value === "object" && (value as Node).type === "element") {
    const node = value as Node;
    return { typeName: node.typeName, props: summarize(node.props ?? {}) };
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) out[key] = summarize(item);
    return out;
  }
  return value;
}

export function inspectProgram(program: string): {
  normalized: string;
  errors: OpenUIError[];
  root: { typeName?: string; props?: Record<string, unknown> } | null;
} {
  const normalized = normalizeOpenuiProgram(program);
  const result = parser.parse(normalized);
  const root = result.root ? (summarize(result.root) as { typeName?: string; props?: Record<string, unknown> }) : null;
  return { normalized, errors: result.meta.errors, root };
}
