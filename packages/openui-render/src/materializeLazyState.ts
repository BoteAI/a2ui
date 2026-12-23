import { createParser, evaluate, type ASTNode, type EvaluationContext } from "@openuidev/lang-core";
import { openuiLibrary } from "./library";

type CompAst = { k: "Comp"; name: string; fn?: boolean; args: ASTNode[] };

function isCompAst(value: unknown): value is CompAst {
  return !!value
    && typeof value === "object"
    && (value as { k?: string }).k === "Comp"
    && typeof (value as { name?: unknown }).name === "string";
}

/** Lazy / runtime function Comp left in $state (e.g. $orders = @Each(...)). */
function isLazyStateAst(value: unknown): value is CompAst {
  return isCompAst(value) && (value.fn === true || value.name === "Each");
}

function isAstNode(value: unknown): value is ASTNode {
  return !!value
    && typeof value === "object"
    && typeof (value as { k?: unknown }).k === "string";
}

/**
 * `$orders = @Each(...)` stays a Comp AST in stateDeclarations. Reading
 * `$orders` via StateRef returns that AST, so @Filter gets a non-array and
 * blanks KPI/charts/tables. Eagerly evaluate those ASTs into concrete values
 * and seed initialState (without overriding non-null persisted keys).
 */
export function materializeLazyStateDefaults(
  program: string,
  initialState?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!program) {
    return initialState;
  }

  try {
    const schema = openuiLibrary.toJSONSchema();
    const parser = createParser(schema, openuiLibrary.root);
    const result = parser.parse(program);
    const declarations = (result.stateDeclarations ?? {}) as Record<string, unknown>;
    const seeded: Record<string, unknown> = { ...(initialState ?? {}) };

    const functions = Object.fromEntries(
      Object.entries(schema.functions ?? {}).flatMap(([name, entry]) => {
        const fn = openuiLibrary.functions?.[name]?.fn;
        return fn ? [[name, { ...entry, fn }]] : [];
      }),
    );

    const resolving = new Set<string>();
    const resolved = new Map<string, unknown>();
    const context: EvaluationContext = {
      getState: (name: string) => {
        if (Object.prototype.hasOwnProperty.call(seeded, name) && seeded[name] != null) {
          return seeded[name];
        }
        if (resolved.has(name)) {
          return resolved.get(name);
        }
        const raw = declarations[name];
        // `$sorted = $sortDesc ? @Sort(...) : ...` stays a Ternary AST here.
        // Returning that AST makes `@Each($sorted, ...)` see a non-array and
        // materialize `$tableRows` as []. Evaluate dependent $state first.
        if (!isAstNode(raw) || resolving.has(name)) {
          return isLazyStateAst(raw) ? null : raw;
        }
        resolving.add(name);
        try {
          const value = evaluate(raw, context);
          resolved.set(name, value);
          return value;
        } finally {
          resolving.delete(name);
        }
      },
      resolveRef: () => null,
      functions,
      actions: schema.actions,
    };

    let changed = false;
    for (const [key, value] of Object.entries(declarations)) {
      if (Object.prototype.hasOwnProperty.call(seeded, key) && seeded[key] != null) {
        continue;
      }
      if (!isLazyStateAst(value)) {
        continue;
      }
      const evaluated = evaluate(value as ASTNode, context);
      if (evaluated != null) {
        seeded[key] = evaluated;
        changed = true;
      }
    }

    if (!changed && initialState) {
      return initialState;
    }
    return Object.keys(seeded).length > 0 ? seeded : undefined;
  } catch {
    return initialState;
  }
}
