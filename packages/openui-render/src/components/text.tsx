import { defineComponent } from "@openuidev/react-lang";
import { ArrowUpRight } from "lucide-react";
import { Fragment } from "react";
import { z } from "zod/v4";
import { Glyph } from "./glyph";
import { inline, MarkdownBlocks } from "./markdown";
import { children, color, cx, fg, webUrl } from "./style";

const str = (value: unknown) => (value == null ? "" : String(value));
const HEADING_LEVEL: Record<string, number> = { "3xl": 1, "2xl": 2, xl: 2, lg: 2, md: 3, sm: 4 };
const TITLE_SIZES = ["sm", "md", "lg", "xl", "2xl", "3xl"] as const;
const TEXT_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"] as const;
const WEIGHTS = ["normal", "medium", "semibold", "bold"] as const;

/** A number in the size slot (Title("Hi", 2)) is dropped; the heading still renders at the default. */
function resolvedSize(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** "bold" is not in the weight enum models are taught; draw it as semibold. */
function resolvedWeight(value: unknown): string | undefined {
  if (value === "bold") return "semibold";
  return typeof value === "string" ? value : undefined;
}

/** Text, or a run of strings and inline components such as Icon, Badge, Link or Math. */
const richText = z.union([z.string(), children]);
const isNode = (value: unknown) => !!value && typeof value === "object" && (value as { type?: unknown }).type === "element";

export const Title = defineComponent({
  name: "Title",
  props: z.object({
    text: richText,
    size: z.union([z.enum(TITLE_SIZES), z.number()]).optional(),
    color: color.optional(),
  }),
  description: "Heading; md for a card title, lg for a page or section title. xl, 2xl and 3xl only for one short KPI number, never a sentence. text may be a string or inline nodes: [Icon(\"copy\", \"md\"), \" Title\"].",
  component: ({ props, renderNode }) => {
    const sizeName = resolvedSize(props.size, "md");
    return (
      <div role="heading" aria-level={HEADING_LEVEL[sizeName] ?? 3} className={`iui-title iui-title-${sizeName}`} style={{ color: fg(props.color) }}>
        {Array.isArray(props.text)
          ? (props.text as unknown[]).flat().map((part, i) =>
              isNode(part) ? <span key={i} className="iui-inline">{renderNode(part)}</span> : <Fragment key={i}>{inline(str(part), `t${i}`)}</Fragment>,
            )
          : inline(str(props.text))}
      </div>
    );
  },
});

export const Text = defineComponent({
  name: "Text",
  props: z.object({
    text: richText,
    size: z.union([z.enum(TEXT_SIZES), z.number()]).optional(),
    color: color.optional(),
    weight: z.enum(WEIGHTS).optional(),
    italic: z.boolean().optional(),
    lineThrough: z.boolean().optional(),
    tabularNums: z.boolean().optional(),
    maxLines: z.number().optional(),
  }),
  description: "Paragraph; supports **bold**, *italic*, `code` and [links](https://…). Prefer xs–lg for body; xl/2xl/3xl for KPI numbers when Title is a poor fit. text may be a list mixing strings and inline components: [Icon(\"clock\", \"sm\"), \" 25 min · \", Badge(\"Easy\")].",
  component: ({ props, renderNode }) => {
    const lines = props.maxLines && props.maxLines > 0 ? Math.round(props.maxLines) : undefined;
    const sizeName = typeof props.size === "string" ? props.size : undefined;
    const weightName = resolvedWeight(props.weight);
    return (
      <p
        className={cx("iui-text", sizeName && `iui-text-${sizeName}`, weightName && `iui-weight-${weightName}`, lines ? "iui-clamp" : undefined)}
        style={{
          color: fg(props.color),
          fontStyle: props.italic ? "italic" : undefined,
          textDecoration: props.lineThrough ? "line-through" : undefined,
          fontVariantNumeric: props.tabularNums ? "tabular-nums" : undefined,
          WebkitLineClamp: lines,
        }}
      >
        {Array.isArray(props.text)
          ? (props.text as unknown[]).flat().map((part, i) =>
              isNode(part) ? <span key={i} className="iui-inline">{renderNode(part)}</span> : <Fragment key={i}>{inline(str(part), `t${i}`)}</Fragment>,
            )
          : inline(str(props.text))}
      </p>
    );
  },
});

export const Caption = defineComponent({
  name: "Caption",
  props: z.object({ text: z.string(), color: color.optional() }),
  description: "Small secondary text.",
  component: ({ props }) => (
    <p className="iui-caption" style={{ color: fg(props.color) }}>
      {inline(str(props.text))}
    </p>
  ),
});

export const Label = defineComponent({
  name: "Label",
  props: z.object({ text: z.string() }),
  description: "Field or group label.",
  component: ({ props }) => <span className="iui-label">{str(props.text)}</span>,
});

export const Badge = defineComponent({
  name: "Badge",
  props: z.object({
    text: z.string(),
    color: z.enum(["neutral", "info", "success", "warning", "danger", "purple", "pink"]).optional(),
    icon: z.string().optional(),
  }),
  description: "Pill tag; icon is an optional leading lucide name.",
  component: ({ props }) => (
    <span className={`iui-badge iui-badge-${props.color ?? "neutral"}`}>
      {props.icon ? <Glyph name={props.icon} size={14} /> : null}
      {str(props.text)}
    </span>
  ),
});

export const Link = defineComponent({
  name: "Link",
  props: z.object({ text: z.string(), url: z.string() }),
  description: "Opens an http(s) URL in a new tab.",
  component: ({ props }) => {
    const href = webUrl(props.url);
    if (!href) return <span>{str(props.text)}</span>;
    return (
      <a className="iui-link" href={href} target="_blank" rel="noopener noreferrer">
        {str(props.text) || new URL(href).hostname}
        <ArrowUpRight aria-hidden className="iui-link-arrow" />
      </a>
    );
  },
});

type ItemElement = { type: "element"; typeName: string; props: Record<string, unknown> };
type PlainItem = { title: string; description?: string; marker?: string };
const isItem = (value: unknown): value is ItemElement =>
  !!value && typeof value === "object" && (value as ItemElement).type === "element" && (value as ItemElement).typeName === "ListItem";
/** Models often emit `{title, description}` instead of `ListItem(...)`; treat as ListItem props. */
const isPlainItem = (value: unknown): value is PlainItem =>
  !!value
  && typeof value === "object"
  && !Array.isArray(value)
  && !isItem(value)
  && typeof (value as PlainItem).title === "string";
const itemMarker = (item: unknown): string | null => {
  if (isItem(item) && typeof item.props.marker === "string" && item.props.marker) return item.props.marker;
  if (isPlainItem(item) && typeof item.marker === "string" && item.marker) return item.marker;
  return null;
};
const plainItemSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  marker: z.string().optional(),
});

export const ListItem = defineComponent({
  name: "ListItem",
  props: z.object({
    title: z.string(),
    description: z.string().optional(),
    marker: z.string().optional(),
    children: children.optional(),
  }),
  description: "marker replaces the bullet or number, e.g. a time or an emoji. Prefer ListItem(...) inside List; plain {title, description} objects are also accepted.",
  // Rendered by List; on its own it shows its content.
  component: ({ props, renderNode }) => (
    <div className="iui-list-body">
      <div className="iui-list-title">{inline(str(props.title))}</div>
      {props.description ? <div className="iui-list-description">{inline(str(props.description))}</div> : null}
      {props.children ? <div className="iui-list-children">{renderNode(props.children)}</div> : null}
    </div>
  ),
});

export const List = defineComponent({
  name: "List",
  props: z.object({
    items: z.array(z.union([z.string(), ListItem.ref, plainItemSchema])),
    marker: z.enum(["bullet", "number", "none"]).optional(),
    timeline: z.boolean().optional(),
  }),
  description: "items may be strings, ListItem(...), or {title, description?, marker?}. timeline joins the markers with a line.",
  component: ({ props, renderNode }) => {
    const items = (Array.isArray(props.items) ? props.items.flat() : []) as unknown[];
    const marker = props.marker ?? "bullet";
    const textMarkers = items.some((item) => {
      const custom = itemMarker(item);
      return !!custom && custom.length > 2;
    });
    const Tag = marker === "number" ? "ol" : "ul";
    return (
      <Tag className={cx("iui-list", `iui-list-${marker}`, props.timeline && "iui-timeline", textMarkers && "iui-list-wide")}>
        {items.map((item, i) => {
          if (item == null) return null;
          const custom = itemMarker(item);
          const step = !!custom && /^[0-9A-Za-z]{1,2}$/.test(custom);
          const rich = isItem(item)
            ? (!!item.props.description || !!item.props.children)
            : (isPlainItem(item) && !!item.description);
          return (
            <li key={i} className={cx(rich && "iui-list-rich")}>
              <span className={cx("iui-list-marker", custom && (step ? "iui-list-marker-chip" : "iui-list-marker-text"))} aria-hidden={!custom}>
                {step ? <span>{custom}</span> : custom ?? (marker === "number" ? i + 1 : null)}
              </span>
              {isItem(item) ? (
                renderNode(item)
              ) : isPlainItem(item) ? (
                <div className="iui-list-body">
                  <div className="iui-list-title">{inline(str(item.title))}</div>
                  {item.description ? <div className="iui-list-description">{inline(str(item.description))}</div> : null}
                </div>
              ) : (
                <div className="iui-list-body">{inline(str(item))}</div>
              )}
            </li>
          );
        })}
      </Tag>
    );
  },
});

export const Markdown = defineComponent({
  name: "Markdown",
  props: z.object({ text: z.string() }),
  description: "Prose with headings, lists, quotes, code and tables.",
  component: ({ props }) => (
    <div className="iui-markdown">
      <MarkdownBlocks text={str(props.text)} />
    </div>
  ),
});
