import { Renderer, type OpenUIError } from "@openuidev/react-lang";
import { useMemo, useState } from "react";
import { openuiLibrary } from "./library";
import { mapAction, type OpenuiActionEvent } from "./mapAction";
import { materializeLazyStateDefaults } from "./materializeLazyState";
import { normalizeOpenuiProgram } from "./normalizeProgram";
import "./OpenuiSurface.less";
import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/map.css";
import "katex/dist/katex.min.css";
import "maplibre-gl/dist/maplibre-gl.css";

export interface OpenuiSurfaceProps {
  program: string;
  isStreaming?: boolean;
  initialState?: Record<string, unknown>;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  onAction?: (action: { content: string }) => void;
}

function isDataCapabilityError(error: OpenUIError): boolean {
  return Boolean(error.toolName)
    || error.component === "Query"
    || error.component === "Mutation";
}

/** Soft parser issues: UI still renders after the runtime drops or coerces them. */
function isSoftParserError(error: OpenUIError): boolean {
  if (error.code === "excess-args") {
    return true;
  }
  // LLM often puts a gap number into align/justify via a null placeholder
  // (Col/Row([...], null, 2) or a stray `]` that becomes Null). Runtime drops
  // the invalid optional enum; keep the banner quiet for that recoverable case.
  if (
    error.code === "type-mismatch"
    && (error.path === "/align" || error.path === "/justify")
    && /got -?\d/.test(error.message || "")
  ) {
    return true;
  }
  // LLM sometimes passes spacing tokens ("sm"/"md") into gap; runtime drops the
  // invalid optional number. Prefer normalizeProgram closing unclosed Cards, but
  // do not surface this as a hard banner when the rest still renders.
  if (
    error.code === "type-mismatch"
    && error.path === "/gap"
    && /got string/.test(error.message || "")
  ) {
    return true;
  }
  // LLM often puts Box radius tokens ("sm"/"md"/"lg"/"full") into SVG opacity.
  // Rect remaps those to rx; other shapes drop non-numeric opacity. Quiet banner.
  if (
    error.code === "type-mismatch"
    && error.path === "/opacity"
    && /got string/.test(error.message || "")
  ) {
    return true;
  }
  // Nested Box/Row arg drift: align/justify enums land on flex/wrap. normalize
  // realigns most cases; runtime drops the bad optional — keep banner quiet.
  if (
    error.code === "type-mismatch"
    && (error.path === "/flex" || error.path === "/wrap")
    && /got string/.test(error.message || "")
  ) {
    return true;
  }
  return false;
}

function friendlyMessage(error: OpenUIError): string | null {
  switch (error.code) {
    case "null-required":
    case "missing-required":
      return "部分界面字段缺失，请重新生成";
    case "unknown-component":
    case "unknown-function":
      return "界面使用了暂不支持的组件或函数";
    case "type-mismatch":
      return "界面字段类型不匹配";
    case "no-root":
    case "parse-failed":
    case "parse-exception":
      return "界面程序无法解析，请重新生成";
    default:
      return error.message || null;
  }
}

function summarize(errors: OpenUIError[]): string | null {
  const blocking = errors.filter(
    (error) => error.severity !== "warning" && !isSoftParserError(error),
  );
  if (!blocking.length) {
    return null;
  }
  if (blocking.some(isDataCapabilityError)) {
    return "该界面需要的数据能力尚未开放";
  }
  const seen = new Set<string>();
  const messages: string[] = [];
  for (const error of blocking) {
    // const message = friendlyMessage(error);
    const message = error.message;
    if (!message || seen.has(message)) {
      continue;
    }
    seen.add(message);
    messages.push(message);
    if (messages.length >= 2) {
      break;
    }
  }
  return messages.length ? messages.join("；") : null;
}

export function OpenuiSurface({
  program,
  isStreaming = false,
  initialState,
  onStateUpdate,
  onAction,
}: OpenuiSurfaceProps) {
  const [errors, setErrors] = useState<OpenUIError[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const summary = isStreaming ? null : summarize(errors);
  const normalizedProgram = useMemo(() => normalizeOpenuiProgram(program), [program]);
  const resolvedInitialState = useMemo(
    () => (isStreaming ? initialState : materializeLazyStateDefaults(normalizedProgram, initialState)),
    [isStreaming, normalizedProgram, initialState],
  );

  const handleAction = (event: OpenuiActionEvent) => {
    const next = mapAction(event, setNotice);
    if (next && onAction) {
      onAction(next);
    }
  };

  const handleStateUpdate = (state: Record<string, unknown>) => {
    if (isStreaming || !onStateUpdate) {
      return;
    }
    onStateUpdate(state);
  };

  return (
    <div className="bote-openui" data-openui-surface="">
      <Renderer
        response={normalizedProgram}
        library={openuiLibrary}
        isStreaming={isStreaming}
        initialState={resolvedInitialState}
        onStateUpdate={handleStateUpdate}
        onAction={handleAction}
        onError={setErrors}
      />
      {/* {summary ? <div className="bote-openui-error">{summary}</div> : null}
      {notice ? <div className="bote-openui-error">{notice}</div> : null} */}
    </div>
  );
}
