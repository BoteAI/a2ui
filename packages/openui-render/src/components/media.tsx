import { defineComponent } from "@openuidev/react-lang";
import { ImageIcon } from "lucide-react";
import { z } from "zod/v4";
import { Glyph } from "./glyph";
import { color, cx, fg, radius, radiusSchema } from "./style";

const ICON_SIZE = { sm: 14, md: 18, lg: 24, xl: 32 } as const;

export const Icon = defineComponent({
  name: "Icon",
  props: z.object({
    name: z.string(),
    size: z.enum(["sm", "md", "lg", "xl"]).optional(),
    color: color.optional(),
  }),
  description: 'Lucide icon by name, e.g. "map-pin".',
  component: ({ props }) => (
    <span className="iui-icon" style={{ color: fg(props.color) }}>
      <Glyph name={props.name} size={ICON_SIZE[props.size ?? "md"] ?? 18} />
    </span>
  ),
});

type PhotoPlaceholderProps = {
  label?: string;
  aspectRatio?: number | null;
  radius?: unknown;
  fit?: string | null;
};

/** Empty photo shell for historical SearchImage/Image; never fetches or searches. */
function PhotoPlaceholder(props: PhotoPlaceholderProps) {
  const label = typeof props.label === "string" ? props.label.trim() : "";
  const ratio =
    typeof props.aspectRatio === "number" && props.aspectRatio > 0.2 && props.aspectRatio < 5
      ? props.aspectRatio
      : 1.5;
  return (
    <div
      className={cx("iui-image", props.fit === "contain" && "is-contain")}
      // React 17 会给数值 aspectRatio 加 px，需用字符串
      style={{ aspectRatio: String(ratio), borderRadius: radius(props.radius ?? "lg") }}
      role="img"
      aria-label={label || undefined}
    >
      <ImageIcon aria-hidden className="iui-image-empty" strokeWidth={1.5} />
    </div>
  );
}

const fit = z.enum(["cover", "contain"]).optional();

export const SearchImage = defineComponent({
  name: "SearchImage",
  props: z.object({ query: z.string(), aspectRatio: z.number().optional(), radius: radiusSchema.optional(), fit }),
  description:
    "Deprecated. Do not use. Photo search is disabled; never emit SearchImage. Prefer Icon, Badge, Text, Chart, Svg.",
  component: ({ props }) => (
    <PhotoPlaceholder label={props.query} aspectRatio={props.aspectRatio} radius={props.radius} fit={props.fit} />
  ),
});

export const Image = defineComponent({
  name: "Image",
  props: z.object({ src: z.string(), alt: z.string(), aspectRatio: z.number().optional(), radius: radiusSchema.optional(), fit }),
  description:
    "Deprecated. Do not use. Images are disabled; never emit Image. Prefer Icon, Badge, Text, Chart, Svg.",
  component: ({ props }) => (
    <PhotoPlaceholder label={props.alt} aspectRatio={props.aspectRatio} radius={props.radius} fit={props.fit} />
  ),
});
