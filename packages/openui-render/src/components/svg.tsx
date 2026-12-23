import { defineComponent } from "@openuidev/react-lang";
import { useLayoutEffect, useRef } from "react";
import { z } from "zod/v4";
import { SvgParentContext } from "./svg-context";
import { children, color, fg, length, size } from "./style";

// Every attribute is checked here; nothing can load a resource or run code.
const n = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
/** Coerce number or numeric string; drop non-numeric values (e.g. radius tokens). */
const opacity = (value: unknown) => {
  const num = typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : n(value);
  return num === undefined ? undefined : Math.min(1, Math.max(0, num));
};
/** Box-style radius tokens models often put in Rect's opacity / rx slots. */
const RADIUS_TOKENS = ["sm", "md", "lg", "xl", "full"] as const;
type RadiusToken = (typeof RADIUS_TOKENS)[number];
const RADIUS_RX: Record<RadiusToken, number> = { sm: 6, md: 10, lg: 12, xl: 14, full: 999 };
const isRadiusToken = (value: unknown): value is RadiusToken =>
  typeof value === "string" && (RADIUS_TOKENS as readonly string[]).includes(value);
/** Accept number or string so LLM `"0.5"` / Box radius tokens do not type-mismatch. */
const opacitySchema = z.union([z.number(), z.string()]).optional();
const rxSchema = z.union([z.number(), z.enum(RADIUS_TOKENS)]).optional();
const POINTS = /^[\d\s,.eE+-]*$/;
const PATH = /^[MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]*$/;
// Each transform function with a valid argument count, so a value built from
// state that is not set yet (like "rotate( 90 80)") is dropped, not sent to the DOM.
const TRANSFORM_ARGS: Record<string, number[]> = { translate: [1, 2], rotate: [1, 3], scale: [1, 2], skewX: [1], skewY: [1], matrix: [6] };
function transform(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 500) return undefined;
  const parts = [...value.matchAll(/\s*([a-zA-Z]+)\(([^()]*)\)\s*/g)];
  if (!parts.length || parts.map((p) => p[0]).join("") !== value) return undefined;
  const valid = parts.every(([, name, args]) => {
    const numbers = args.trim().split(/\s*,\s*|\s+/).filter(Boolean);
    return (TRANSFORM_ARGS[name]?.includes(numbers.length) ?? false) && numbers.every((n) => Number.isFinite(Number(n)));
  });
  return valid ? value.trim() : undefined;
}
const ok = (value: unknown, pattern: RegExp) => (typeof value === "string" && value.length < 20000 && pattern.test(value) ? value : undefined);

const paint = { fill: color.optional(), stroke: color.optional(), strokeWidth: z.number().optional(), opacity: opacitySchema };
type Paint = { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number | string };

/** Filled shapes default to the text color; with only a stroke they stay unfilled. */
const paintAttrs = (p: Paint, filled: boolean) => ({
  fill: p.fill !== undefined ? (fg(p.fill) ?? "none") : filled && p.stroke === undefined ? "currentColor" : "none",
  stroke: p.stroke !== undefined ? fg(p.stroke) : filled ? undefined : "currentColor",
  strokeWidth: n(p.strokeWidth) ?? (filled ? undefined : 2),
  opacity: opacity(p.opacity),
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

type Rgba = { r: number; g: number; b: number; a: number };

const MIN_TEXT_CONTRAST = 4.5;
const FILL_SHAPES = "rect, circle, ellipse, polygon, path";

const clampByte = (value: number) => Math.min(255, Math.max(0, value));

const parseAlpha = (value: string | undefined) => {
  if (value == null || value === "") {
    return 1;
  }
  if (value.endsWith("%")) {
    return Math.min(1, Math.max(0, Number(value.slice(0, -1)) / 100));
  }
  const alpha = Number(value);
  return Number.isFinite(alpha) ? Math.min(1, Math.max(0, alpha)) : 1;
};

/** Parse computed CSS colors, including Chrome's `color(srgb …)` form. */
function parseCssColor(value: string): Rgba | null {
  const raw = value.trim().toLowerCase();
  if (!raw || raw === "none" || raw === "transparent") {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(raw);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i.exec(raw)
    ?? /^rgba?\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i.exec(raw);
  if (rgb) {
    return { r: clampByte(Number(rgb[1])), g: clampByte(Number(rgb[2])), b: clampByte(Number(rgb[3])), a: parseAlpha(rgb[4]) };
  }
  const srgb = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i.exec(raw);
  if (srgb) {
    return {
      r: clampByte(Number(srgb[1]) * 255),
      g: clampByte(Number(srgb[2]) * 255),
      b: clampByte(Number(srgb[3]) * 255),
      a: parseAlpha(srgb[4]),
    };
  }
  return null;
}

function composite(fgColor: Rgba, bgColor: Rgba): Rgba {
  const a = fgColor.a + bgColor.a * (1 - fgColor.a);
  if (a <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  return {
    r: (fgColor.r * fgColor.a + bgColor.r * bgColor.a * (1 - fgColor.a)) / a,
    g: (fgColor.g * fgColor.a + bgColor.g * bgColor.a * (1 - fgColor.a)) / a,
    b: (fgColor.b * fgColor.a + bgColor.b * bgColor.a * (1 - fgColor.a)) / a,
    a,
  };
}

function relativeLuminance(colorValue: Rgba): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(colorValue.r) + 0.7152 * channel(colorValue.g) + 0.0722 * channel(colorValue.b);
}

function contrastRatio(a: Rgba, b: Rgba): number {
  const lighter = Math.max(relativeLuminance(a), relativeLuminance(b));
  const darker = Math.min(relativeLuminance(a), relativeLuminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

function readTokenColor(svg: SVGSVGElement, token: string, fallback: string): Rgba {
  const probe = svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "rect");
  probe.setAttribute("fill", `var(${token})`);
  svg.appendChild(probe);
  const parsed = parseCssColor(getComputedStyle(probe).fill) ?? parseCssColor(fallback);
  svg.removeChild(probe);
  return parsed ?? { r: 0, g: 0, b: 0, a: 1 };
}

function pointInShape(svg: SVGSVGElement, text: SVGTextElement, shape: SVGGeometryElement, x: number, y: number): boolean {
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const textCtm = text.getCTM();
  const shapeCtm = shape.getCTM();
  const local = textCtm && shapeCtm ? point.matrixTransform(textCtm).matrixTransform(shapeCtm.inverse()) : point;
  try {
    return shape.isPointInFill(local);
  } catch {
    return false;
  }
}

const SRC_FILL_ATTR = "data-iui-src-fill";
const CONTRAST_FILL_ATTR = "data-iui-contrast-fill";

/**
 * React will not rewrite `fill` when the SvgText prop is unchanged, so a
 * previous contrast override can stick after the node fill changes. Restore the
 * model fill first, then re-apply contrast against the current background.
 */
function restoreModelFill(text: SVGTextElement): string {
  const current = text.getAttribute("fill") ?? "";
  const stored = text.getAttribute(SRC_FILL_ATTR);
  const lastOverride = text.getAttribute(CONTRAST_FILL_ATTR);
  if (stored == null) {
    text.setAttribute(SRC_FILL_ATTR, current);
    return current;
  }
  if (lastOverride && current === lastOverride) {
    if (current !== stored) {
      text.setAttribute("fill", stored);
    }
    return stored;
  }
  if (current !== stored) {
    text.setAttribute(SRC_FILL_ATTR, current);
    text.removeAttribute(CONTRAST_FILL_ATTR);
    return current;
  }
  return stored;
}

/**
 * SvgText is a sibling of Rect/Circle, so contrast cannot be decided from the
 * text fill alone. Models often leave "ink" on a solid "info" node; in this
 * theme both resolve to near-black. Recolor only when the pair is unreadable.
 */
function applySvgTextContrast(svg: SVGSVGElement) {
  const canvas = readTokenColor(svg, "--iui-canvas", "#ffffff");
  const ink = readTokenColor(svg, "--iui-ink", "#0d0d0d");
  const shapes = Array.from(svg.querySelectorAll(FILL_SHAPES)) as SVGGeometryElement[];
  Array.from(svg.querySelectorAll("text")).forEach((node) => {
    const text = node as SVGTextElement;
    const modelFill = restoreModelFill(text);
    const x = Number(text.getAttribute("x"));
    const y = Number(text.getAttribute("y"));
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    const fontSize = Number(text.getAttribute("font-size")) || 12;
    // Probe above the baseline so start/middle labels stay inside the node body.
    const probeY = y - fontSize * 0.35;
    let background = canvas;
    for (let i = shapes.length - 1; i >= 0; i -= 1) {
      const shape = shapes[i];
      const fill = parseCssColor(getComputedStyle(shape).fill);
      if (!fill || fill.a <= 0) {
        continue;
      }
      if (!pointInShape(svg, text, shape, x, probeY)) {
        continue;
      }
      const shapeOpacity = Number(getComputedStyle(shape).opacity);
      const painted = { ...fill, a: fill.a * (Number.isFinite(shapeOpacity) ? shapeOpacity : 1) };
      background = composite(painted, canvas);
      break;
    }
    const current = parseCssColor(getComputedStyle(text).fill);
    if (!current) {
      return;
    }
    const paintedText = composite(current, background);
    if (contrastRatio(paintedText, background) >= MIN_TEXT_CONTRAST) {
      text.removeAttribute(CONTRAST_FILL_ATTR);
      return;
    }
    const nextFill = contrastRatio(canvas, background) >= contrastRatio(ink, background) ? "var(--iui-canvas)" : "var(--iui-ink)";
    if (modelFill !== nextFill) {
      text.setAttribute("fill", nextFill);
    }
    text.setAttribute(CONTRAST_FILL_ATTR, nextFill);
  });
}

export const Svg = defineComponent({
  name: "Svg",
  props: z.object({
    children,
    viewBox: z.string(),
    width: length.optional(),
    height: length.optional(),
  }),
  description:
    "A drawing for steps, parts, mechanisms, diagrams and layouts. Scales to its width; its shapes take expressions, so state can move them. Children must be shape components or G — never Col/Row/Box/Card/Grid.",
  component: function SvgView({ props, renderNode }) {
    const svgRef = useRef<SVGSVGElement>(null);
    const viewBox = ok(props.viewBox, /^\s*[-\d.]+(\s*[\s,]\s*[-\d.]+){3}\s*$/) ?? "0 0 100 100";
    // Percentage and omitted widths fill the column, capped at 1.5× the viewBox
    // width, so SvgText sizes stay near UI body type. A fixed length is kept.
    const explicit = size(props.width);
    const fluid = explicit == null || explicit.endsWith("%");
    const natural = Number(viewBox.trim().split(/[\s,]+/)[2]);
    const maxWidth = fluid && natural > 0 ? `${Math.round(natural * 1.5)}px` : undefined;
    // Re-run after every paint: $step can swap a node fill from surface to info
    // without remounting Svg, and React may leave a previous contrast override.
    useLayoutEffect(() => {
      if (svgRef.current) {
        applySvgTextContrast(svgRef.current);
      }
    });
    return (
      <SvgParentContext.Provider value={true}>
        <svg
          ref={svgRef}
          className="iui-svg"
          viewBox={viewBox}
          style={{
            width: explicit ?? "100%",
            maxWidth,
            height: size(props.height),
            // Fit inside a height-limited Box (e.g. step thumbnails) without clipping.
            maxHeight: props.height == null ? "100%" : undefined,
          }}
          role="img"
          preserveAspectRatio="xMidYMid meet"
        >
          {renderNode(props.children)}
        </svg>
      </SvgParentContext.Provider>
    );
  },
});

export const Circle = defineComponent({
  name: "Circle",
  props: z.object({ cx: z.number(), cy: z.number(), r: z.number(), ...paint }),
  description: "",
  component: ({ props }) => <circle cx={n(props.cx)} cy={n(props.cy)} r={Math.max(0, n(props.r) ?? 0)} {...paintAttrs(props, true)} />,
});

export const Ellipse = defineComponent({
  name: "Ellipse",
  props: z.object({ cx: z.number(), cy: z.number(), rx: z.number(), ry: z.number(), ...paint }),
  description: "",
  component: ({ props }) => <ellipse cx={n(props.cx)} cy={n(props.cy)} rx={Math.max(0, n(props.rx) ?? 0)} ry={Math.max(0, n(props.ry) ?? 0)} {...paintAttrs(props, true)} />,
});

export const Rect = defineComponent({
  name: "Rect",
  props: z.object({ x: z.number(), y: z.number(), width: z.number(), height: z.number(), ...paint, rx: rxSchema }),
  description: "",
  component: ({ props }) => {
    // Models copy Box radius tokens into Rect's opacity slot: Rect(..., strokeWidth, "md").
    // Remap those to rx; keep real numeric opacity (including "0.5") as opacity.
    const opacityIsRadius = isRadiusToken(props.opacity);
    const paintProps: Paint = opacityIsRadius ? { ...props, opacity: undefined } : props;
    const rx =
      n(typeof props.rx === "number" ? props.rx : undefined)
      ?? (isRadiusToken(props.rx) ? RADIUS_RX[props.rx] : undefined)
      ?? (opacityIsRadius ? RADIUS_RX[props.opacity as RadiusToken] : undefined);
    return (
      <rect
        x={n(props.x)}
        y={n(props.y)}
        width={Math.max(0, n(props.width) ?? 0)}
        height={Math.max(0, n(props.height) ?? 0)}
        rx={rx}
        {...paintAttrs(paintProps, true)}
      />
    );
  },
});

export const Line = defineComponent({
  name: "Line",
  props: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number(), stroke: color.optional(), strokeWidth: z.number().optional(), opacity: opacitySchema }),
  description: "",
  component: ({ props }) => <line x1={n(props.x1)} y1={n(props.y1)} x2={n(props.x2)} y2={n(props.y2)} {...paintAttrs(props, false)} />,
});

export const Path = defineComponent({
  name: "Path",
  props: z.object({ d: z.string(), ...paint }),
  description: "",
  component: ({ props }) => <path d={ok(props.d, PATH)} {...paintAttrs(props, props.fill !== undefined)} />,
});

export const Polyline = defineComponent({
  name: "Polyline",
  props: z.object({ points: z.string(), stroke: color.optional(), strokeWidth: z.number().optional(), fill: color.optional(), opacity: opacitySchema }),
  description: 'points like "0,0 10,5 20,0".',
  component: ({ props }) => <polyline points={ok(props.points, POINTS)} {...paintAttrs(props, false)} />,
});

export const Polygon = defineComponent({
  name: "Polygon",
  props: z.object({ points: z.string(), ...paint }),
  description: "",
  component: ({ props }) => <polygon points={ok(props.points, POINTS)} {...paintAttrs(props, true)} />,
});

export const G = defineComponent({
  name: "G",
  props: z.object({ children, transform: z.string().optional(), opacity: opacitySchema }),
  description: 'Group shapes inside Svg; transform like "rotate(30 50 50)" or "translate(10 0)". Use G instead of Col/Row inside Svg.',
  component: ({ props, renderNode }) => (
    <g transform={transform(props.transform)} opacity={opacity(props.opacity)}>
      {renderNode(props.children)}
    </g>
  ),
});

export const SvgText = defineComponent({
  name: "SvgText",
  props: z.object({
    text: z.string(),
    x: z.number(),
    y: z.number(),
    size: z.number().optional(),
    fill: color.optional(),
    anchor: z.enum(["start", "middle", "end"]).optional(),
    weight: z.enum(["normal", "medium", "semibold", "bold"]).optional(),
  }),
  description: "",
  component: ({ props }) => (
    <text
      x={n(props.x)}
      y={n(props.y)}
      fontSize={n(props.size) ?? 12}
      // Models often use "surface" for labels on filled shapes; --iui-surface is a
      // 4% ink wash meant for backgrounds, so remap to canvas for readable contrast.
      fill={(props.fill === "surface" ? fg("canvas") : fg(props.fill)) ?? "currentColor"}
      textAnchor={props.anchor ?? "start"}
      fontWeight={props.weight === "semibold" || props.weight === "bold" ? 640 : props.weight === "medium" ? 560 : 440}
      fontFamily="var(--iui-font)"
    >
      {String(props.text ?? "")}
    </text>
  ),
});

export const svgComponents = [Svg, Circle, Ellipse, Rect, Line, Path, Polyline, Polygon, G, SvgText];
