import { defineComponent, FormNameContext } from "@openuidev/react-lang";
import { useId, type CSSProperties, type ReactNode } from "react";
import { z } from "zod/v4";
import { useInsideSvg } from "./svg-context";
import { bg, children, color, onColor, cx, length, radius, radiusSchema, size, space, spaceSchema } from "./style";

/** Models sometimes wrap Svg shapes in Col/Row; HTML divs inside svg do not paint — coerce to g. */
function asSvgGroup(content: ReactNode): ReactNode {
  return <g>{content}</g>;
}

const align = z.enum(["start", "center", "end", "stretch"]);
const justify = z.enum(["start", "center", "end", "between"]);
const FLEX: Record<string, string> = { start: "flex-start", end: "flex-end", center: "center", stretch: "stretch", between: "space-between" };

type FlexProps = { gap?: number; align?: string; justify?: string; wrap?: boolean };
const flexStyle = (p: FlexProps, column = false): CSSProperties => ({
  gap: space(p.gap),
  alignItems: p.align ? FLEX[p.align] : undefined,
  justifyContent: p.justify ? FLEX[p.justify] : undefined,
  flexWrap: p.wrap ? "wrap" : undefined,
  // A centered column centers its wrapped lines too.
  textAlign: column && (p.align === "center" || p.align === "end") ? p.align : undefined,
});

export const Box = defineComponent({
  name: "Box",
  props: z.object({
    children: children.optional(),
    direction: z.enum(["row", "col"]).optional(),
    gap: spaceSchema,
    padding: spaceSchema,
    background: color.optional(),
    radius: radiusSchema.optional(),
    border: z.boolean().optional(),
    width: length.optional(),
    height: length.optional(),
    flex: z.number().optional(),
    align: align.optional(),
    justify: justify.optional(),
    wrap: z.boolean().optional(),
  }),
  description: "Flex container, a column by default. radius also clips the content.",
  component: function BoxView({ props, renderNode }) {
    if (useInsideSvg()) return asSvgGroup(renderNode(props.children));
    const row = props.direction === "row";
    // Inverse of heightIsFlex: models often add an extra null and put a pixel
    // height in the flex slot — Box(..., null, null, null, 64) meant height 64.
    // Real flex factors are small (1–3); values >= 8 are almost always heights.
    const flexLooksLikeHeight =
      props.height == null && typeof props.flex === "number" && Number.isFinite(props.flex) && props.flex >= 8;
    const height = flexLooksLikeHeight ? props.flex : props.height;
    const flex = flexLooksLikeHeight ? undefined : props.flex;
    // Models often put flex in the height slot: Box(..., null, null, 1).
    // That is height: 1px, which clips wrapped text. A 1px box is not a useful
    // content height, so treat it as flex when flex was omitted and width is not fixed.
    const heightIsFlex = flex == null && height === 1 && typeof props.width !== "number";
    // Empty short Boxes used as bars: LLM formulas like `ms * 0.5` yield 2–10px
    // widths that look broken. Floor tiny bar widths so SyncLane-style chips stay visible.
    const emptyChildren = !props.children || (Array.isArray(props.children) && props.children.length === 0);
    const shortEmptyBar =
      emptyChildren && typeof height === "number" && height > 0 && height <= 16;
    const tinyEmptyBar =
      shortEmptyBar
      && typeof props.width === "number"
      && props.width > 0
      && props.width < 24;
    const width = tinyEmptyBar ? Math.max(props.width, 24) : props.width;
    // Models use a 100%×100% centered Box as a modal. In normal flow that box
    // only appears if something references it, and percentage height collapses.
    const cover = width === "100%" && height === "100%" && (props.align === "center" || props.justify === "center");
    const layout = flexStyle(props, !row);
    // Centering a taller-than-parent modal clips the title and the actions.
    // Start at the top and let the card's auto margin center it when it fits.
    if (cover) {
      layout.alignItems = "center";
      layout.justifyContent = "flex-start";
    }
    return (
      <div
        className={cx("iui-box", row ? "iui-row" : "iui-col", !row && props.gap == null && "iui-flow", cover && "iui-cover")}
        style={{
          ...layout,
          // Padding on empty short bars eats the intended height (border-box),
          // so drop it — progress tracks/fills stay thin as authored.
          padding: shortEmptyBar ? undefined : space(props.padding),
          background: bg(props.background),
          ...onColor(props.background),
          borderRadius: radius(props.radius),
          // Explicit null is an omitted radius, not a request to clip.
          overflow: cover ? "visible" : props.radius != null ? "clip" : undefined,
          border: props.border ? "1px solid var(--iui-border)" : undefined,
          width: cover ? undefined : size(width),
          height: cover || heightIsFlex ? undefined : size(height),
          // null, like an omitted argument, means no flex.
          // A width in px is meant: a Row with long text beside it must not squeeze it.
          flex: flex != null ? `${Math.max(0, flex)} 1 0%` : heightIsFlex ? "1 1 0%" : typeof width === "number" ? "0 0 auto" : undefined,
        }}
      >
        {renderNode(props.children)}
      </div>
    );
  },
});

export const Row = defineComponent({
  name: "Row",
  props: z.object({
    children,
    gap: spaceSchema,
    align: align.optional(),
    justify: justify.optional(),
    wrap: z.boolean().optional(),
  }),
  description: "Horizontal layout; items are vertically centered.",
  component: function RowView({ props, renderNode }) {
    if (useInsideSvg()) return asSvgGroup(renderNode(props.children));
    return (
      <div className="iui-row" style={flexStyle(props)}>
        {renderNode(props.children)}
      </div>
    );
  },
});

export const Col = defineComponent({
  name: "Col",
  props: z.object({ children, gap: spaceSchema, align: align.optional() }),
  description: "Vertical layout. Without gap it spaces blocks like an article.",
  component: function ColView({ props, renderNode }) {
    if (useInsideSvg()) return asSvgGroup(renderNode(props.children));
    return (
      <div className={cx("iui-col", props.gap == null && "iui-flow")} style={flexStyle(props, true)}>
        {renderNode(props.children)}
      </div>
    );
  },
});

export const Grid = defineComponent({
  name: "Grid",
  props: z.object({
    children,
    columns: z.number().optional(),
    minChildWidth: z.number().optional(),
    gap: spaceSchema,
  }),
  description: "equal columns (default 2). With minChildWidth (px), columns drop on narrow screens.",
  component: function GridView({ props, renderNode }) {
    if (useInsideSvg()) return asSvgGroup(renderNode(props.children));
    const columns = Math.min(12, Math.max(1, Math.round(props.columns ?? 2)));
    const gap = space(props.gap) ?? "12px";
    // At most `columns` columns, each at least minChildWidth wide.
    const min = props.minChildWidth ? `max(${Math.max(0, props.minChildWidth)}px, (100% - ${columns - 1} * ${gap}) / ${columns})` : null;
    return (
      <div
        className="iui-grid"
        style={{
          gap,
          gridTemplateColumns: min ? `repeat(auto-fill, minmax(min(100%, ${min}), 1fr))` : `repeat(${columns}, minmax(0, 1fr))`,
        }}
      >
        {renderNode(props.children)}
      </div>
    );
  },
});

export const Card = defineComponent({
  name: "Card",
  props: z.object({
    children,
    variant: z.enum(["outline", "soft"]).optional(),
    padding: spaceSchema,
    gap: spaceSchema,
  }),
  description: "Panel with a border; soft is a filled panel for summaries.",
  component: function CardView({ props, renderNode }) {
    if (useInsideSvg()) return asSvgGroup(renderNode(props.children));
    return (
      <section
        className={cx("iui-card", props.variant === "soft" && "iui-card-soft", props.gap == null && "iui-flow")}
        style={{ padding: space(props.padding), gap: space(props.gap) }}
      >
        {renderNode(props.children)}
      </section>
    );
  },
});

export const Divider = defineComponent({
  name: "Divider",
  props: z.object({}),
  description: "",
  component: () => <hr className="iui-divider" />,
});

export const Spacer = defineComponent({
  name: "Spacer",
  props: z.object({}),
  description: "Fills the free space in a Row.",
  component: function SpacerView() {
    if (useInsideSvg()) return null;
    return <div className="iui-spacer" aria-hidden />;
  },
});

export const Form = defineComponent({
  name: "Form",
  props: z.object({ children }),
  description: "Groups fields; their values go with any @ToAssistant inside.",
  component: function FormView({ props, renderNode, statementId }) {
    const id = useId();
    return (
      <FormNameContext.Provider value={statementId ?? id}>
        <form className="iui-form" onSubmit={(event) => event.preventDefault()}>
          {renderNode(props.children)}
        </form>
      </FormNameContext.Provider>
    );
  },
});
