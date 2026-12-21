import { tagSchemaId } from "@openuidev/react-lang";
import type { CSSProperties } from "react";
import { z } from "zod/v4";

// Safety
// A model-written style value could otherwise load a resource: `background: url(...)`.
const UNSAFE_CSS = /(url|image|image-set|cross-fade|element|expression|paint|var|attr|env)\s*\(|@import|[\\;{}<>]/i;
const isSafeCss = (value: string) => !UNSAFE_CSS.test(value);

function protocolOf(value: string): string | null {
  try {
    return new URL(value.trim()).protocol;
  } catch {
    return null;
  }
}

/** An absolute http(s) URL, or null. Relative URLs would resolve against this app. */
export function webUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const protocol = protocolOf(value);
  return protocol === "http:" || protocol === "https:" ? value.trim() : null;
}

// Shared prop schemas
/** Children slot: any component, or a list of them (from @Each). Printed as `Node[]`. */
const node = z.any();
tagSchemaId(node, "Node");
export const children = z.array(node);

/** A token or a CSS color. Printed once as `Color` and explained in the prompt notes. */
export const color = z.string();
tagSchemaId(color, "Color");

/** A px number or a CSS length such as "50%". Printed as `Length`. */
export const length = z.union([z.number(), z.string()]);
tagSchemaId(length, "Length");

export const radiusSchema = z.union([z.enum(["sm", "md", "lg", "xl", "full"]), z.number()]);
tagSchemaId(radiusSchema, "Radius");

export const option = z.union([z.string(), z.object({ value: z.string(), label: z.string() })]);
export type Option = z.infer<typeof option>;
export const toOption = (o: Option) => (typeof o === "string" ? { value: o, label: o } : o);

// Values to CSS
const STATUS = ["info", "success", "warning", "danger", "purple", "pink"] as const;
const FOREGROUND: Record<string, string> = {
  ink: "var(--iui-ink)",
  muted: "var(--iui-muted)",
  faint: "var(--iui-faint)",
  canvas: "var(--iui-canvas)",
  surface: "var(--iui-surface)",
  ...Object.fromEntries(STATUS.map((s) => [s, `var(--iui-${s})`])),
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`chart${i + 1}`, `var(--iui-chart-${i + 1})`])),
};
const BACKGROUND: Record<string, string> = {
  ...FOREGROUND,
  // Text tokens as fills: soft tints (not ink/muted solid text colors).
  // Models often put muted/ink on Box backgrounds for "neutral" chips/bars.
  ink: "color-mix(in srgb, var(--iui-ink) 10%, transparent)",
  muted: "color-mix(in srgb, var(--iui-ink) 8%, transparent)",
  faint: "color-mix(in srgb, var(--iui-ink) 5%, transparent)",
  surface: "var(--iui-surface)",
  "surface-strong": "var(--iui-surface-strong)",
  border: "var(--iui-border)",
  ...Object.fromEntries(STATUS.map((s) => [s, `var(--iui-${s}-soft)`])),
};

const cssValue = (value: unknown) => (typeof value === "string" && value.trim() && isSafeCss(value) ? value.trim() : undefined);

/** Text, icon and stroke colors: a token or a CSS color. */
export const fg = (value: unknown) => (typeof value === "string" ? (FOREGROUND[value] ?? cssValue(value)) : undefined);
/** Backgrounds: status and text tokens become soft tints suitable for fills. */
export const bg = (value: unknown) => (typeof value === "string" ? (BACKGROUND[value] ?? cssValue(value)) : undefined);

/**
 * Text color for a model-chosen CSS color background (hex or rgb). Raw colors
 * do not follow the theme, so text on them is set dark or light to stay legible.
 */
function contrastOn(background: unknown): string | undefined {
  if (typeof background !== "string" || background in BACKGROUND) return undefined;
  let rgb: number[] | null = null;
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(background.trim());
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1];
    rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else {
    const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(background.trim());
    if (m) rgb = [m[1], m[2], m[3]].map(Number);
  }
  if (!rgb) return undefined;
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? "#0d0d0d" : "#ffffff";
}

/** Style for content on a raw-color background: text tokens switch to the readable color. */
export function onColor(background: unknown): CSSProperties {
  const ink = contrastOn(background);
  if (!ink) return {};
  return {
    color: ink,
    "--iui-ink": ink,
    "--iui-muted": `color-mix(in srgb, ${ink} 72%, transparent)`,
    "--iui-faint": `color-mix(in srgb, ${ink} 55%, transparent)`,
  } as CSSProperties;
}

/**
 * gap / padding are 4px steps, capped at 4 (16px) so generated UI stays
 * conversation-dense. Models still write the spacing tokens from other
 * systems ("sm", "md", "l"); accept those so the node is kept, and map them
 * onto the same steps the prompt teaches (2 = 8px, 3 = 12px, 4 = 16px).
 */
const SPACE_TOKENS = ["s", "sm", "m", "md", "l", "lg", "xl"] as const;
const SPACE_MAX_STEPS = 4;
const SPACE_STEPS: Record<(typeof SPACE_TOKENS)[number], number> = {
  s: 2,
  sm: 2,
  m: 3,
  md: 3,
  l: 4,
  lg: 4,
  xl: 4,
};

export const spaceSchema = z.union([z.number(), z.enum(SPACE_TOKENS)]).optional();

function spaceSteps(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.min(SPACE_MAX_STEPS, Math.max(0, value));
  }
  if (typeof value === "string" && value in SPACE_STEPS) {
    return SPACE_STEPS[value as (typeof SPACE_TOKENS)[number]];
  }
  return undefined;
}

/** Spacing in 4px steps, at most 16px. */
export const space = (value: unknown) => {
  const steps = spaceSteps(value);
  return steps == null ? undefined : `${steps * 4}px`;
};

export function size(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return `${Math.max(0, value)}px`;
  if (typeof value !== "string") return undefined;
  if (/^\d+(\.\d+)?$/.test(value.trim())) return `${value.trim()}px`;
  return /^\d+(\.\d+)?(px|%|em|rem|vh|vw|fr)$|^auto$/.test(value.trim()) ? value.trim() : undefined;
}

const RADIUS: Record<string, string> = {
  sm: "var(--iui-radius-sm)",
  md: "var(--iui-radius-md)",
  lg: "var(--iui-radius-lg)",
  xl: "var(--iui-radius-xl)",
  full: "999px",
};
export const radius = (value: unknown) => (typeof value === "string" ? RADIUS[value] : size(value));

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ") || undefined;

/** A short plain-text name for an element, from its rendered text, for action messages. */
export const textOf = (element: HTMLElement | null) => (element?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
