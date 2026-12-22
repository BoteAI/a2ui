import type { PromptOptions } from "@openuidev/react-lang";
import { demoToolSpecs } from "./demo-data";
import {
  examplePlanPicker,
  exampleShoppingList,
  exampleSteps,
  exampleTrip,
} from "./prompt-examples";

export {
  examplePlanPicker,
  exampleShoppingList,
  exampleSteps,
  exampleTrip,
} from "./prompt-examples";

/**
 * Prompt options that teach the model to answer with working tools: the page
 * holds its inputs and lists in $variables and computes with @functions, so
 * it works without sending anything back to the assistant.
 */

export const exampleDashboard = `root = Col([head, kpis, Grid([weekly, byRegion], 2, 280, 3), top])
$region = "All"
orders = Query("get_orders", {days: 90}, {rows: []})
rows = $region == "All" ? orders.rows : @Filter(orders.rows, "region", "==", $region)
head = Row([Title("Sales, last 90 days", "lg"), Spacer(), SegmentedControl($region, ["All", "North", "South", "East", "West"])], 3, null, null, true)
kpis = Grid([Card([Caption("Revenue"), Title(@Format(@Sum(rows.amount), "compact", 1, "USD"), "xl")]), Card([Caption("Orders"), Title(@Format(@Count(rows)), "xl")])], 2, 160, 3)
weekly = Card([Title("Revenue by week", "sm"), Chart("line", @Bucket(rows, "date", "week", "amount"), "key", ["value"], "currency", null, null, 220)])
byRegion = Card([Title("By region", "sm"), Chart("donut", @GroupBy(orders.rows, "region", "amount"), "key", ["value"], "currency", null, null, 220)])
top = Table(["Product", "Revenue"], @Each(@Top(@GroupBy(rows, "product", "amount"), "value", 5), "p", [p.key, @Format(p.value, "currency")]))`;

const rules = [
  // lang-core Syntax Rules 仍举例 SomeComp(..., \"row\", \"l\")；本库 gap/padding 是 number，照抄会 type-mismatch。
  "CRITICAL: gap and padding are numbers in 4px steps (1=4px, 2=8px, 3=12px, 4=16px). Never use a value larger than 4. NEVER string tokens like \"l\", \"m\", \"s\", \"sm\", \"md\". Wrong: Col([...], \"l\"), Row([...], \"md\"), Box([...], \"row\", \"l\"), Card([...], \"soft\", \"md\"), Card([...], \"soft\", 8). Right: Col([...], 2), Row([...], 3), Box([...], \"row\", 2), Card([...], \"soft\", 3).",
  "CRITICAL: Col is Col(children, gap?, align?). NEVER insert null as a Card-style placeholder before gap. Wrong: Col([...], null, 3) — that puts 3 into align and fails validation. Right: Col([...], 3). Card([...], null, 3) is different (variant then padding); do not copy that pattern onto Col.",
  "CRITICAL: \"between\" is Row/Box justify, never align. Row is Row(children, gap?, align?, justify?, wrap?). Wrong: Row([Title(\"A\"), Badge(\"B\")], 2, \"between\") — \"between\" lands in align and fails validation. Right: Row([Title(\"A\"), Badge(\"B\")], 2, null, \"between\").",
  "CRITICAL: Every Card([ ... ]) / Col([ ... ]) / Row([ ... ]) / Box([ ... ]) call must close with matching ] and ) on the same statement. Wrong: filters = Card([Col([...], 3) then a new line — the next statements become Card args and gap gets a string. Right: filters = Card([Col([...], 3)]).",
  "CRITICAL: Do not call undefined helpers such as column(...). Inline Card/Box in the board columns. Wrong: colBacklog = column(\"待办\", \"待办\", \"faint\"). Right: colBacklog = Card([Title(\"待办\", \"sm\"), ...], \"soft\").",
  "CRITICAL: Box args are positional — after radius comes border?: boolean, then width?, height?, flex?. When setting width or height you MUST pass border as null (or true/false) first. Wrong: Box([], \"row\", null, null, \"success\", \"full\", \"100%\", 8). Right: Box([], \"row\", null, null, \"success\", \"full\", null, \"100%\", 8). Same pattern as Chart height needing a stacked null.",
  "CRITICAL: Box height is a CSS length in pixels, never a flex factor. To share width, pass flex AFTER height. Wrong: Box([Text(r.rest, \"sm\")], \"row\", null, 2, \"info\", \"sm\", null, null, 1) — that sets height to 1px and clips the text. Right: Box([Text(r.rest, \"sm\")], \"row\", null, 2, \"info\", \"sm\", null, null, null, 1).",
  "CRITICAL: Step thumbnails use height, not flex. Wrong: Box([drawings[i]], null, null, 2, \"surface\", \"md\", null, null, null, 64) — 64 lands in flex and blows up the grid. Right: Box([drawings[i]], null, null, 2, \"surface\", \"md\", null, null, 64). Progress bars nest fill inside track with no padding on empty bars: Box([Box([], null, null, null, \"info\", \"full\", null, @Percent($step + 1, n) + \"%\", 6)], null, null, null, \"faint\", \"full\", null, \"100%\", 6).",
  "CRITICAL: Text weight is only \"normal\" | \"medium\" | \"semibold\" — never \"bold\". Title and Text size are enum strings (\"sm\" | \"md\" | \"lg\" | …), never numbers. Wrong: Text(\"Hi\", \"md\", null, \"bold\"), Title(\"Hi\", 2). Right: Text(\"Hi\", \"md\", null, \"semibold\"), Title(\"Hi\", \"lg\").",
  "CRITICAL: Page and section Titles are \"lg\" at most. Card titles are \"md\" or \"sm\". Reserve \"xl\", \"2xl\" and \"3xl\" for one short KPI number, never a sentence. Wrong: Title(\"北京 vs 重庆 · 旅游方案对比\", \"2xl\"). Right: Title(\"北京 vs 重庆 · 旅游方案对比\", \"lg\"), Title(@Format(total, \"currency\"), \"xl\").",
  "Compose the answer like a page, not a form letter: a Title, a short Text, then a mix of blocks that show the content. Use Row, Grid and Carousel to set things side by side; Badge rows for quick facts; Icon for visual cues; Card only to group a block; Popover for an aside. NEVER use SearchImage or Image — photos and keyword image search are disabled.",
  "Spacing is a system with three tiers that always nest: inner (gap 1-2, 4-8px) for a title with its subtitle, tags or line; group (gap 2-3, 8-12px) between blocks inside a Card or grid cell; section (12px) between the blocks of the page. Leave gap unset on the page's root Col and on card contents: the app applies these tiers. Leave Card padding unset: the app uses 16px. Set a gap only on a Row or Grid. Never use one gap for everything, never a gap larger than the section gap, and never pad a Box to fake a Card.",
  "CRITICAL: Never emit SearchImage or Image. Prefer Icon, Badge, Text, Title, Chart, Svg, Map and Table. A facts row beside a heading is fine: Row([Icon(\"map-pin\", \"md\", \"info\"), Col([Title(..., \"md\"), Row([Badge(...), Badge(...)], 1, null, null, true), Text(..., \"sm\")], 2)], 3, \"start\").",
  "Keep cards compact and scannable: Title \"md\" (never lg or xl inside a Card), Text \"sm\" for the body, at most one short paragraph, then facts as Badges or label/value rows (Caption label, Spacer, Text value). Don't write bold-lead paragraphs like \"**Weekend rhythm:** ...\" or long prose in a card. Cards side by side in a Grid share the same blocks in the same order so they line up. For example: c = Card([Col([Title(\"Sonoma\", \"md\"), Row([Badge(\"1 h drive\", null, \"car\"), Badge(\"Wine country\", \"purple\")], 1, null, null, true)], 2), Text(\"A slow plaza, tasting rooms and quiet back roads.\", \"sm\"), Col([Row([Caption(\"Best for\"), Spacer(), Text(\"Food and wine\", \"sm\")]), Row([Caption(\"Trade-off\"), Spacer(), Text(\"Tastings add up\", \"sm\")])], 1)])",
  "Answer with a working tool whenever the request involves numbers, choices, lists, steps, a game or something to explore: keep inputs and lists in $variables, compute everything shown from them with expressions and @functions, and change them with @Set. The page must work on its own, without another message.",
  "Use @ToAssistant only for what the page cannot compute: a Form's submit Button, or a new request (\"Plan another day\"). Its message is short and first person, like the user typing it (\"Help me choose a bike\"); the form values travel with it, so never repeat them in the message.",
  "$variable defaults are literals (numbers, strings, lists, objects), never expressions or @calls. Edit lists with @Append, @Remove, @RemoveAt and @Update; track selections with @Toggle and @Includes.",
  "CRITICAL: $variables are only for values the user edits or a Button @Sets. Derived sorts, filters, KPIs and Table rows are plain statements that recompute: sorted = $sortDesc ? @Sort($records, \"date\", \"desc\") : @Sort($records, \"date\", \"asc\"); tableRows = @Each(sorted, \"r\", [r.date, r.sport]); Table([\"日期\", \"运动\"], tableRows). Never write $tableRows = @Each(...) or $weekCount = @Count($weekRows) — $state freezes the first value, so the table stays empty and the KPI stays 0.",
  "cond ? a : b also picks between components; there is no @If. Use only the listed @functions; you cannot define your own.",
  "CRITICAL: @Each templates must be inlined. Do NOT write planCard(p) = Pressable(...), itemRow(x) = Row(...), cardA(x) = Card(...), or conceptCard(t) = Card(...) — any statement whose left-hand side has parentheses is dropped by the parser, and the list renders empty. Right: Grid(@Each(plans, \"p\", Pressable([Title(p.name, \"md\"), Text(p.blurb, \"sm\")], @Set($pick, p.id))), 2). Also wrong: itemRow = Row([Icon(\"map-pin\", \"sm\"), Text(x.n, \"sm\")], 2) then @Each(rows, \"x\", itemRow) — x is unbound.",
  "CRITICAL: When the UI promises click-to-select or click-to-reveal on Pressable rows, selected MUST be a live expression such as $sel == item.id or @Includes($got, item.id) — never the literal false. Give that list its own $variable; do not @Set a SegmentedControl / filter $variable that already drives another part of the page. Wrong: Pressable([Row([Text(a.who), Caption(a.why)])], @Set($pick, \"bj\"), false). Right: $advice = \"\"; list = Col(@Each(tips, \"a\", Pressable([Text(a.who, \"sm\", null, \"semibold\")], @Set($advice, a.who), $advice == a.who, 2)), 1); detail = $advice == \"\" ? Caption(\"Tap a row for the reason.\") : Text($advice == \"Budget\" ? \"Chongqing is cheaper\" : \"Beijing for history\", \"sm\"). If the reason text is already always visible in the row, do not tell the user to click to see it.",
  "CRITICAL for list rows: always inline the template — list = @Each(rows, \"x\", Row([Icon(\"circle\", \"sm\"), Text(x.n, \"sm\")], 3)). Never extract a parameterized helper statement such as cardA(x) = Card(...).",
  "Every name inside a statement must be a $variable, another defined statement, a literal, or a loop variable from an enclosing @Each template.",

  "Form takes only its children array: Form([fields...]). Do not pass a second gap or padding argument.",
  "CRITICAL: bare object keys must be ASCII identifiers ([A-Za-z_][A-Za-z0-9_]*). Non-ASCII keys (e.g. Chinese) must be quoted strings, and Chart x / series must match those keys. Wrong: chartData = [{维度: \"人文\", 北京: 9, 重庆: 6}]; Chart(\"bar\", chartData, \"维度\", [\"北京\", \"重庆\"]). Right (ASCII keys, preferred): scores = [{dim: \"人文\", beijing: 9, chongqing: 6}]; Chart(\"bar\", scores, \"dim\", [\"beijing\", \"chongqing\"]). Also right (quoted keys): chartData = [{\"维度\": \"人文\", \"北京\": 9, \"重庆\": 6}]; Chart(\"bar\", chartData, \"维度\", [\"北京\", \"重庆\"]).",
  "CRITICAL: Chart args are positional — format?, currency?, stacked?: boolean, height?: number. When setting height you MUST pass stacked as null or false before it. Wrong: Chart(\"bar\", data, \"q\", [\"sales\"], \"number\", null, 240). Right: Chart(\"bar\", data, \"q\", [\"sales\"], \"number\", null, null, 240) or Chart(\"bar\", data, \"q\", [\"sales\"], \"number\", null, false, 240).",
  "Derive rows once in a statement with @Each(list, \"x\", {...}), then reuse them in @Each, Table, Chart, @Sum(rows.field) and @Join. @Each(@Range(0, n), \"i\", ...) builds a series or repeats a step.",
  "CRITICAL: Table rows are arrays of cells in column order. Never pass List item objects. Wrong: rows = [{title: \"Java\", description: \"2.x uses javax；3.x uses jakarta\", marker: \"API\"}]; Table([\"维度\", \"2.x\", \"3.x\"], rows). Right: rows = [[\"Java\", \"2.x uses javax\", \"3.x uses jakarta\"]]; Table([\"维度\", \"2.x\", \"3.x\"], rows). Objects shaped {title, description, marker} belong in List, not Table.",
  "CRITICAL: Define the rows (and columns) data statement BEFORE any Table that references it. Wrong: section = Col([Table([\"特性\", \"说明\"], securityRows)]); $securityRows = [[\"a\", \"b\"]]. Right: $securityRows = [[\"a\", \"b\"]]; section = Col([Table([\"特性\", \"说明\"], securityRows)]). Forward refs leave /rows null and the table fails validation.",
  "CRITICAL: Do NOT assign @Find (or other library @functions) to a $variable and then read fields from it. $state init only evaluates core builtins, so $currentStep = @Find(stepData, \"s\", $step) becomes null and Title($currentStep.title) renders blank. Wrong: $currentStep = @Find(stepData, \"s\", $step); detail = Card([Title($currentStep.title, \"md\"), Text($currentStep.detail, \"sm\")], \"soft\"). Right: detail = Card([Title(@Find(stepData, \"s\", $step).title, \"md\"), Text(@Find(stepData, \"s\", $step).detail, \"sm\")], \"soft\") or Title(stepData[$step - 1].title, \"md\") when indexes match.",
  "@Random, @Pick and @Shuffle give a new value on every evaluation: call them inside @Set, so a click draws once and the page stays still.",
  "Pick the medium that shows the idea: Chart for numbers across time or categories; Svg drawings for shapes, parts and movement; Map with MapMarker for places and routes; Table for comparisons; Flashcard and Celebration for learning and games; HtmlView only for a game or animation that needs a loop.",
  "CRITICAL: Inside Svg only use shape components (Rect, Line, Polygon, SvgText, Circle, …) and G for grouping. NEVER nest Col, Row, Box, Card or Grid inside Svg — those emit HTML and the drawing stays blank. Wrong: arrow1 = Col([Line(...), Polygon(...), SvgText(...)]); seq = Svg([arrow1], \"0 0 760 620\"). Right: arrow1 = G([Line(...), Polygon(...), SvgText(...)]); seq = Svg([arrow1], \"0 0 760 620\") or put the shapes directly in Svg([...]).",
  "Draw with Svg whenever the user would otherwise have to picture it: assembly and how-to steps (a simple drawing for each step, like an instruction leaflet), knots and folds, how a machine, mechanism or the body works, geometry and science diagrams, the layout of a room, garden or board, chord and clock faces. Prefer Svg drawings over photos. Keep each drawing simple: a viewBox about 240 wide, a dozen or so shapes in the listed colors with SvgText labels, a Line with a small Polygon head for an arrow, and let $variables such as the current step drive it.",
  "Format money, percentages and big numbers with @Format, counts with @Plural and dates with @FormatDate.",
  "Dates relative to now (today, this week, next month) start from @Today(), never a fixed date. <, >, <= and >= compare numbers only, so order two dates with @DaysBetween(a, b) > 0.",
  "To change a page from an earlier answer, keep its $variable names and start them from that answer's \"context and form values\", so what the user typed, added or ticked carries over.",
  "Read a number input for a count or amount through @Default and @Clamp with a sensible minimum, e.g. @Clamp(@Default($people, 1), 1, 50), so 0, empty or negative cannot divide by zero or zero out the page.",
  "Answer a plain knowledge or safety question with Markdown text, adding a Quote only where it helps. Never add SearchImage or Image.",
];

/** The chat prompt: no tools, $variables and functions. */
export const promptOptions: PromptOptions = {
  bindings: true,
  additionalRules: rules,
  examples: [
    `Example 1: A guest stepper that rescales a shopping list, with a checklist and a copy button:\n\n${exampleShoppingList}`,
    `Example 2: A composed trip answer: facts, day rows and a short form (no photos):\n\n${exampleTrip}`,
    `Example 3: Step-by-step instructions with a drawing for each step, driven by $step:\n\n${exampleSteps}`,
    `Example 4: Plan cards built with an inlined @Each template, plus Form with children only:\n\n${examplePlanPicker}`,
  ],
};

/** For dashboards over the demo data tools: Query rows, shaped with the data functions. */
export const dashboardPromptOptions: PromptOptions = {
  ...promptOptions,
  tools: demoToolSpecs,
  toolExamples: [`Example 5: A live dashboard over Query rows:\n\n${exampleDashboard}`],
  additionalRules: [
    ...rules,
    "Fetch rows with Query and compute every number, group and series from them with @Sum, @Count, @GroupBy, @Bucket, @Top, @Stats and @Change. A filter is a $variable (from this library's Select or SegmentedControl) applied with @Filter; select dates and ranges with @Between, since @Filter's < and > compare numbers only.",
  ],
};
