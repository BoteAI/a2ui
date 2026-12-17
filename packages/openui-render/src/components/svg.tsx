import { defineComponent } from "@openuidev/react-lang";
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
  component: ({ props, renderNode }) => {
    const viewBox = ok(props.viewBox, /^\s*[-\d.]+(\s*[\s,]\s*[-\d.]+){3}\s*$/) ?? "0 0 100 100";
    // Percentage and omitted widths fill the column, capped at 1.5× the viewBox
    // width, so SvgText sizes stay near UI body type. A fixed length is kept.
    const explicit = size(props.width);
    const fluid = explicit == null || explicit.endsWith("%");
    const natural = Number(viewBox.trim().split(/[\s,]+/)[2]);
    const maxWidth = fluid && natural > 0 ? `${Math.round(natural * 1.5)}px` : undefined;
    return (
      <SvgParentContext.Provider value={true}>
        <svg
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
