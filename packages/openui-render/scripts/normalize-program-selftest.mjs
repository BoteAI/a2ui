/**
 * Self-test for normalizeOpenuiProgram. Run: node scripts/normalize-program-selftest.mjs
 */
import assert from "assert";
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";
import * as esbuild from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outfile = path.join(root, "dist/normalize-program.cjs");

await esbuild.build({
  absWorkingDir: root,
  entryPoints: [path.join(root, "scripts/parse-program-entry.ts")],
  outfile,
  bundle: true,
  format: "cjs",
  platform: "node",
  jsx: "automatic",
  logLevel: "silent",
  define: { "process.env.NODE_ENV": '"test"' },
});

const {
  quoteUnicodeObjectKeys,
  dropStrayClosingBrackets,
  dropColRowNullBeforeNumber,
  aliasBareStateRefs,
  closeUnbalancedDelimiters,
  hoistTableRowBindings,
  inlineFindStateMembers,
  rewriteDerivedStateBindings,
  normalizeOpenuiProgram,
  inspectProgram,
} = createRequire(import.meta.url)(outfile);

const unicodeCases = [
  {
    name: "quotes bare chinese chart keys",
    input: 'chartData = [{维度: "历史人文", 北京: 9, 重庆: 6}]',
    expect: 'chartData = [{"维度": "历史人文", "北京": 9, "重庆": 6}]',
  },
  {
    name: "leaves ascii keys",
    input: 'scores = [{dim: "易用", rest: 9, graphql: 6}]',
    expect: 'scores = [{dim: "易用", rest: 9, graphql: 6}]',
  },
  {
    name: "leaves already quoted keys",
    input: 'chartData = [{"维度": "人文", "北京": 9}]',
    expect: 'chartData = [{"维度": "人文", "北京": 9}]',
  },
  {
    name: "does not rewrite chinese inside strings",
    input: 'Text("用 {维度: 1} 举例", "sm")',
    expect: 'Text("用 {维度: 1} 举例", "sm")',
  },
  {
    name: "handles full chart program fragment",
    input: 'Chart("bar", [{维度: "夜景", 北京: 7, 重庆: 9.5}], "维度", ["北京", "重庆"])',
    expect: 'Chart("bar", [{"维度": "夜景", "北京": 7, "重庆": 9.5}], "维度", ["北京", "重庆"])',
  },
];

for (const c of unicodeCases) {
  const got = quoteUnicodeObjectKeys(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const strayCases = [
  {
    name: "drops stray ] after ternary Spacer",
    input: 'Row([Spacer()].length == 0 ? Spacer() : Spacer()], 2)',
    expect: 'Row([Spacer()].length == 0 ? Spacer() : Spacer(), 2)',
  },
  {
    name: "keeps legitimate Row([Spacer()], 2)",
    input: 'Row([Spacer()], 2)',
    expect: 'Row([Spacer()], 2)',
  },
  {
    name: "keeps index access order[i]",
    input: 'Text(order[i], "sm")',
    expect: 'Text(order[i], "sm")',
  },
];

for (const c of strayCases) {
  const got = dropStrayClosingBrackets(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const nullGapCases = [
  {
    name: "Col drops null before gap number",
    input: 'Col([Title("x", "md")], null, 3)',
    expect: 'Col([Title("x", "md")], 3)',
  },
  {
    name: "Row drops null before gap number",
    input: 'Row([Spacer()], null, 2)',
    expect: 'Row([Spacer()], 2)',
  },
  {
    name: "keeps Row intentional null align placeholders",
    input: 'Row([Badge("a"), Badge("b")], 1, null, null, true)',
    expect: 'Row([Badge("a"), Badge("b")], 1, null, null, true)',
  },
  {
    name: "does not rewrite Card null padding placeholder",
    input: 'Card([Title("x", "md")], null, 3)',
    expect: 'Card([Title("x", "md")], null, 3)',
  },
];

for (const c of nullGapCases) {
  const got = dropColRowNullBeforeNumber(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const aliasCases = [
  {
    name: "prefixes bare state name used as a value",
    input: '$states = [{code: "DRAFT", name: "草稿"}]\n$sel = "DRAFT"\nText(states[@IndexOf(states.code, $sel)].name)',
    expect: '$states = [{code: "DRAFT", name: "草稿"}]\n$sel = "DRAFT"\nText($states[@IndexOf($states.code, $sel)].name)',
  },
  {
    name: "keeps a value statement that shadows the state name",
    input: "$states = []\nstates = [{code: \"DRAFT\"}]\nText(states[0].code)",
    expect: "$states = []\nstates = [{code: \"DRAFT\"}]\nText(states[0].code)",
  },
  {
    name: "does not rewrite state names inside strings or object keys",
    input: '$states = []\nText("states.code")\nrow = {states: 1}',
    expect: '$states = []\nText("states.code")\nrow = {states: 1}',
  },
  {
    name: "does not rewrite a call that shares the state name",
    input: "$Range = 1\nRow(@Range(0, 1))",
    expect: "$Range = 1\nRow(@Range(0, 1))",
  },
  {
    name: "prefixes bare state names in call args after commas",
    input: '$securityRows = [["a", "b"]]\n$securitySection = Col([Table(["特性", "说明"], securityRows)], 3)',
    expect: '$securityRows = [["a", "b"]]\n$securitySection = Col([Table(["特性", "说明"], $securityRows)], 3)',
  },
  {
    name: "prefixes bare state names in array args after commas",
    input: '$header = Title("A", "md")\n$rolesSection = Title("B", "md")\nroot = Col([header, rolesSection])',
    expect: '$header = Title("A", "md")\n$rolesSection = Title("B", "md")\nroot = Col([$header, $rolesSection])',
  },
];

for (const c of aliasCases) {
  const got = aliasBareStateRefs(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const closeCases = [
  {
    name: "closes Card([Col(...], 3) before next assignment",
    input: 'filters = Card([Col([Row([Label("优先级")], 2)], 3)\nprios = [{"name": "高"}]',
    expect: 'filters = Card([Col([Row([Label("优先级")], 2)], 3)])\nprios = [{"name": "高"}]',
  },
  {
    name: "closes unclosed Card at EOF",
    input: 'filters = Card([Col([Title("x", "md")], 2)',
    expect: 'filters = Card([Col([Title("x", "md")], 2)])',
  },
  {
    name: "keeps already balanced Card",
    input: 'filters = Card([Col([Title("x", "md")], 2)])\nprios = []',
    expect: 'filters = Card([Col([Title("x", "md")], 2)])\nprios = []',
  },
  {
    name: "does not close inside open object across lines",
    input: 'row = {\nname: "高"\n}\nnext = 1',
    expect: 'row = {\nname: "高"\n}\nnext = 1',
  },
];

for (const c of closeCases) {
  const got = closeUnbalancedDelimiters(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const endToEnd = [
  {
    name: "normalize stepper bug program fragment",
    input: 'stepper = Card([Row([Spacer()].length == 0 ? Spacer() : Spacer()], 2)], "soft")',
    expect: 'stepper = Card([Row([Spacer()].length == 0 ? Spacer() : Spacer(), 2)], "soft")',
  },
  {
    name: "normalize unicode + col null gap",
    input: 'Col([{维度: 1}], null, 2)',
    expect: 'Col([{"维度": 1}], 2)',
  },
  {
    name: "normalize closes Card so gap is not a string",
    input: 'filters = Card([Col([Caption("x")], 3)\nprios = [{"name": "高"}]',
    expect: 'filters = Card([Col([Caption("x")], 3)])\nprios = [{"name": "高"}]',
  },
  {
    name: "moves Row align between into justify",
    input: 'Row([Title("Render", "md"), Badge("between")], 2, "between")',
    expect: 'Row([Title("Render", "md"), Badge("between")], 2, null, "between")',
  },
  {
    name: "moves Row align between and keeps wrap",
    input: 'Row([Title("A"), Badge("B")], 2, "between", true)',
    expect: 'Row([Title("A"), Badge("B")], 2, null, "between", true)',
  },
  {
    name: "keeps justify between that is already in the justify slot",
    input: 'Row([Badge("a"), Badge("b")], 1, null, "between", true)',
    expect: 'Row([Badge("a"), Badge("b")], 1, null, "between", true)',
  },
  {
    name: "moves Box align between into justify",
    input: 'Box([Text("a")], "row", 1, 2, null, null, null, null, null, null, "between")',
    expect: 'Box([Text("a")], "row", 1, 2, null, null, null, null, null, null, null, "between")',
  },
  {
    name: "splits list-shaped table rows into version columns and hoists rows",
    input: 'tableCard = Card([Table(["对比维度", "Spring Boot 2.x", "Spring Boot 3.x"], rows)], null, 4)\nrows = [{title: "Java 版本要求", description: "2.x 支持 Java 8/11/17", marker: "基础"}, {title: "Jakarta EE", description: "2.x 使用 javax；3.x 迁移到 jakarta", marker: "重大变更"}, {title: "废弃与移除", description: "2.x 中在 3.x 被移除的 API", marker: "破坏性"}]',
    expect: 'rows = [["Java 版本要求（基础）", "2.x 支持 Java 8/11/17", "—"], ["Jakarta EE（重大变更）", "2.x 使用 javax", "3.x 迁移到 jakarta"], ["废弃与移除（破坏性）", "2.x 中在 3.x 被移除的 API", "—"]]\ntableCard = Card([Table(["对比维度", "Spring Boot 2.x", "Spring Boot 3.x"], rows)], null, 4)',
  },
  {
    name: "keeps array table rows and list items",
    input: 'Table(["Name", "Status"], [["Alpha", "Ok"]])\ntips = List([{title: "确认 Java 版本", description: "升级到 17"}])',
    expect: 'Table(["Name", "Status"], [["Alpha", "Ok"]])\ntips = List([{title: "确认 Java 版本", description: "升级到 17"}])',
  },
  {
    name: "rewrites inline table object rows",
    input: 'Table(["维度", "REST", "GraphQL"], [{title: "查询", description: "资源；图"}])',
    expect: 'Table(["维度", "REST", "GraphQL"], [["查询", "资源", "图"]])',
  },
  {
    name: "hoists $securityRows before Table that references it",
    input: '$securitySection = Col([Title("关键安全要点", "md"), Table(["特性", "说明"], securityRows)], 3)\n$securityRows = [["为什么需要授权码？", "避免暴露"], ["PKCE", "防拦截"]]\n$tail = Text("done", "sm")',
    expect: '$securityRows = [["为什么需要授权码？", "避免暴露"], ["PKCE", "防拦截"]]\nsecuritySection = Col([Title("关键安全要点", "md"), Table(["特性", "说明"], $securityRows)], 3)\ntail = Text("done", "sm")',
  },
  {
    name: "inlines $currentStep = @Find into member access and drops binding",
    input: '$step = 1\n$stepData = [{s: 1, title: "Step 1", detail: "d1"}]\n$currentStep = @Find(stepData, "s", $step)\n$stepDetail = Card([Title($currentStep.title, "md"), Text($currentStep.detail, "sm")], "soft", 4, 3)',
    expect: '$step = 1\n$stepData = [{s: 1, title: "Step 1", detail: "d1"}]\nstepDetail = Card([Title(@Find($stepData, "s", $step).title, "md"), Text(@Find($stepData, "s", $step).detail, "sm")], "soft", 4, 3)',
  },
];

const inlineFindCases = [
  {
    name: "inlineFind rewrites members and removes unused $currentStep",
    input: '$currentStep = @Find($stepData, "s", $step)\n$stepDetail = Card([Title($currentStep.title, "md"), Text($currentStep.detail, "sm")], "soft", 4, 3)',
    expect: '$stepDetail = Card([Title(@Find($stepData, "s", $step).title, "md"), Text(@Find($stepData, "s", $step).detail, "sm")], "soft", 4, 3)',
  },
  {
    name: "inlineFind keeps binding when still referenced bare",
    input: '$currentStep = @Find($stepData, "s", $step)\nroot = Col([Text($currentStep.title, "sm"), Badge($currentStep)])',
    expect: '$currentStep = @Find($stepData, "s", $step)\nroot = Col([Text(@Find($stepData, "s", $step).title, "sm"), Badge($currentStep)])',
  },
];

for (const c of inlineFindCases) {
  const got = inlineFindStateMembers(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const hoistCases = [
  {
    name: "hoist leaves already-ordered bindings alone",
    input: 'rows = [["a", "b"]]\nsection = Table(["A", "B"], rows)',
    expect: 'rows = [["a", "b"]]\nsection = Table(["A", "B"], rows)',
  },
  {
    name: "hoist moves bare rows ahead of Table section",
    input: 'section = Col([Table(["A", "B"], rows)], 2)\nrows = [["x", "y"]]',
    expect: 'rows = [["x", "y"]]\nsection = Col([Table(["A", "B"], rows)], 2)',
  },
];

for (const c of hoistCases) {
  const got = hoistTableRowBindings(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const DROP = new Set(["missing-required", "null-required", "parse-failed", "parse-exception", "unknown-component"]);

for (const c of endToEnd) {
  const got = normalizeOpenuiProgram(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
  const inspected = inspectProgram(c.expect);
  const blocking = inspected.errors.filter((error) => DROP.has(error.code));
  assert.deepStrictEqual(
    blocking.map((error) => error.message),
    [],
    `${c.name} parser\n${JSON.stringify(inspected.errors)}`,
  );
}

const eachCases = [
  {
    name: "inlines a component helper called from Each",
    input: 'list = Col(@Each($tasks, "t", taskCard(t)), 2)\n$tasks = [{title: "A"}]\ntaskCard = Card([Text(t.title, "sm")])',
    expect: 'list = Col(@Each($tasks, "t", Card([Text(t.title, "sm")])), 2)\n$tasks = [{title: "A"}]\ntaskCard = Card([Text(t.title, "sm")])',
  },
  {
    name: "replaces a null Each helper with a card of the row fields",
    input: '$tasks = [{id: 1, title: "报告", priority: "high", tags: ["工作"], due: "2026-12-18", status: "todo"}]\ntodoTasks = @Filter($tasks, "status", "==", "todo")\ntaskList = Col(@Each(todoTasks, "t", taskCard(t)), 2)\ntaskCard = @Each([0], "_", null)',
    expect: '$tasks = [{id: 1, title: "报告", priority: "high", tags: ["工作"], due: "2026-12-18", status: "todo"}]\ntodoTasks = @Filter($tasks, "status", "==", "todo")\ntaskList = Col(@Each(todoTasks, "t", Card([Text(t.title + "", "sm", null, "semibold"), Row([Badge(t.priority == "high" ? "高" : t.priority == "medium" ? "中" : t.priority == "low" ? "低" : t.priority + "", t.priority == "high" ? "danger" : t.priority == "medium" ? "warning" : t.priority == "low" ? "success" : "neutral"), Text(t.due + "", "xs", "muted")], 2, "center", null, true), Row(@Each(t.tags, "tg", Badge(tg + "", "info")), 1, null, null, true)], null, 2, 2)), 2)\ntaskCard = @Each([0], "_", null)',
  },
  {
    name: "synthesizes a card when list is a ternary over filtered tasks",
    input: '$tasks = [{id: 1, title: "报告", priority: "high", tags: ["工作"], due: "2026-12-18", status: "todo"}]\n$filter = "all"\nrawFiltered = $filter == "all" ? $tasks : @Filter($tasks, "priority", "==", $filter)\ntodoTasks = @Filter(rawFiltered, "status", "==", "todo")\ntaskList = Col(@Each(todoTasks, "t", taskCard(t)), 2)\ntaskCard = null',
    expect: '$tasks = [{id: 1, title: "报告", priority: "high", tags: ["工作"], due: "2026-12-18", status: "todo"}]\n$filter = "all"\nrawFiltered = $filter == "all" ? $tasks : @Filter($tasks, "priority", "==", $filter)\ntodoTasks = @Filter(rawFiltered, "status", "==", "todo")\ntaskList = Col(@Each(todoTasks, "t", Card([Text(t.title + "", "sm", null, "semibold"), Row([Badge(t.priority == "high" ? "高" : t.priority == "medium" ? "中" : t.priority == "low" ? "低" : t.priority + "", t.priority == "high" ? "danger" : t.priority == "medium" ? "warning" : t.priority == "low" ? "success" : "neutral"), Text(t.due + "", "xs", "muted")], 2, "center", null, true), Row(@Each(t.tags, "tg", Badge(tg + "", "info")), 1, null, null, true)], null, 2, 2)), 2)\ntaskCard = null',
  },
  {
    name: "leaves an inlined Each template alone",
    input: 'list = Col(@Each($tasks, "t", Text(t.title, "sm")), 2)\n$tasks = [{title: "A"}]',
    expect: 'list = Col(@Each($tasks, "t", Text(t.title, "sm")), 2)\n$tasks = [{title: "A"}]',
  },
  {
    name: "inlines a bare Each template and nested helpers that close over the loop variable",
    // SearchImage 仍为已知组件符号（空占位）；此处用 p.img 测 @Each 内联对自由变量的展开
    input: 'list = Grid(@Each(planData, "p", planCard), 2)\nplanCard = Pressable([Title(p.name, "md"), imgRow, metrics])\nimgRow = SearchImage(p.img, 1.5)\nmetrics = Col([mTotal])\nmTotal = Text(@Format(p.total, "currency"), "md")\nplanData = [{name: "A", img: "x", total: 1}]',
    expect: 'list = Grid(@Each(planData, "p", Pressable([Title(p.name, "md"), SearchImage(p.img, 1.5), Col([Text(@Format(p.total, "currency"), "md")])])), 2)\nplanCard = Pressable([Title(p.name, "md"), imgRow, metrics])\nimgRow = SearchImage(p.img, 1.5)\nmetrics = Col([mTotal])\nmTotal = Text(@Format(p.total, "currency"), "md")\nplanData = [{name: "A", img: "x", total: 1}]',
  },
  {
    name: "keeps member access when a statement name matches a field",
    input: 'list = Col(@Each(rows, "p", card))\ncard = Title(p.name, "md")\nname = Text(p.other, "sm")\nrows = [{name: "A", other: "B"}]',
    expect: 'list = Col(@Each(rows, "p", Title(p.name, "md")))\ncard = Title(p.name, "md")\nname = Text(p.other, "sm")\nrows = [{name: "A", other: "B"}]',
  },
  {
    name: "leaves a bare Each template that does not use the loop variable",
    input: 'list = Col(@Each(items, "p", banner))\nbanner = Text("same", "sm")\nitems = [1, 2]',
    expect: 'list = Col(@Each(items, "p", banner))\nbanner = Text("same", "sm")\nitems = [1, 2]',
  },
  {
    name: "inlines nested loop helpers from a called Each template",
    input: 'list = Col(@Each(rows, "t", taskCard(t)))\ntaskCard = Card([Text(t.title, "sm"), extra])\nextra = Text(t.note, "xs")\nrows = [{title: "A", note: "n"}]',
    expect: 'list = Col(@Each(rows, "t", Card([Text(t.title, "sm"), Text(t.note, "xs")])))\ntaskCard = Card([Text(t.title, "sm"), extra])\nextra = Text(t.note, "xs")\nrows = [{title: "A", note: "n"}]',
  },
  {
    name: "inlines nested helper calls inside an Each Pressable template",
    input: 'timeline = Col(@Each(items, "it", Pressable([dateBlock(it), Card(itCard(it))], 2)), 3)\ndateBlock = Text(it.date, "sm")\nitCard = Title(it.title, "md")\nitems = [{date: "2026-12-18", title: "A"}]',
    expect: 'timeline = Col(@Each(items, "it", Pressable([Text(it.date, "sm"), Card(Title(it.title, "md"))], null, null, 2)), 3)\ndateBlock = Text(it.date, "sm")\nitCard = Title(it.title, "md")\nitems = [{date: "2026-12-18", title: "A"}]',
  },
  {
    name: "inlines nested bare helpers inside an Each Pressable template",
    input: 'timeline = Col(@Each(items, "it", Pressable([dateBlock, Card(itCard)], 2)), 3)\ndateBlock = Text(it.date, "sm")\nitCard = Title(it.title, "md")\nitems = [{date: "2026-12-18", title: "A"}]',
    expect: 'timeline = Col(@Each(items, "it", Pressable([Text(it.date, "sm"), Card(Title(it.title, "md"))], null, null, 2)), 3)\ndateBlock = Text(it.date, "sm")\nitCard = Title(it.title, "md")\nitems = [{date: "2026-12-18", title: "A"}]',
  },
  {
    name: "leaves an already inlined Each Pressable template alone",
    input: 'timeline = Col(@Each(items, "it", Pressable([Text(it.date, "sm"), Card(Title(it.title, "md"))], 2)), 3)\nitems = [{date: "2026-12-18", title: "A"}]',
    expect: 'timeline = Col(@Each(items, "it", Pressable([Text(it.date, "sm"), Card(Title(it.title, "md"))], null, null, 2)), 3)\nitems = [{date: "2026-12-18", title: "A"}]',
  },
  {
    name: "leaves nested helpers that do not read the loop variable",
    input: 'list = Col(@Each(items, "it", Pressable([banner, Text(it.title, "sm")], 2)), 3)\nbanner = Text("same", "sm")\nitems = [{title: "A"}]',
    expect: 'list = Col(@Each(items, "it", Pressable([banner, Text(it.title, "sm")], null, null, 2)), 3)\nbanner = Text("same", "sm")\nitems = [{title: "A"}]',
  },
];

for (const c of eachCases) {
  const got = normalizeOpenuiProgram(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

const overlayCases = [
  {
    name: "appends an unreferenced state-gated overlay onto root",
    input: 'root = Col([header])\n$open = false\nheader = Button("新增", @Set($open, true))\npanel = $open ? Card([Title("新增待办", "md")]) : null',
    expect: 'root = Col([header, panel])\n$open = false\nheader = Button("新增", @Set($open, true))\npanel = $open ? Card([Title("新增待办", "md")]) : null',
  },
  {
    name: "leaves an overlay that root already renders",
    input: 'root = Col([header, panel])\npanel = $open ? Box([Card([Title("新增待办", "md")])], null, null, null, null, null, null, "100%", "100%", null, "center", "center") : null',
    expect: 'root = Col([header, panel])\npanel = $open ? Box([Card([Title("新增待办", "md")])], null, null, null, null, null, null, "100%", "100%", null, "center", "center") : null',
  },
];

for (const c of overlayCases) {
  const got = normalizeOpenuiProgram(c.input);
  assert.strictEqual(got, c.expect, `${c.name}\n got: ${got}\nwant: ${c.expect}`);
}

assert.strictEqual(normalizeOpenuiProgram(unicodeCases[0].input), unicodeCases[0].expect);

function assertRenders(name, input, check) {
  const got = inspectProgram(input);
  const blocking = got.errors.filter((error) => DROP.has(error.code) || error.code === "type-mismatch");
  assert.deepStrictEqual(
    blocking.map((error) => `${error.component} ${error.path} ${error.message}`),
    [],
    name,
  );
  assert.ok(got.root, `${name} missing root`);
  check(got);
}

const renderCases = [
  {
    name: "keeps the program inside a markdown fence and drops the prose",
    input: "下面是界面：\n```openui\nroot = Col([Title(\"Hi\", \"lg\")])\n```\n请查看。",
    check: (got) => assert.strictEqual(got.root.props.children[0].props.text, "Hi"),
  },
  {
    name: "keeps a gap token on Col instead of dropping it",
    input: 'root = Col([Title("Hi", "lg")], "md")',
    check: (got) => assert.strictEqual(got.root.props.gap, "md"),
  },
  {
    name: "keeps a padding token on Card",
    input: 'root = Card([Title("x", "md")], "soft", "md")',
    check: (got) => {
      assert.strictEqual(got.root.props.variant, "soft");
      assert.strictEqual(got.root.props.padding, "md");
    },
  },
  {
    name: "moves between from the gap slot onto justify",
    input: 'root = Row([Title("A", "md")], "between")',
    check: (got) => assert.strictEqual(got.root.props.justify, "between"),
  },
  {
    name: "moves between from align onto justify",
    input: 'root = Row([Title("A", "md"), Badge("B")], 2, "between")',
    check: (got) => {
      assert.strictEqual(got.root.props.gap, 2);
      assert.strictEqual(got.root.props.justify, "between");
    },
  },
  {
    name: "realigns nested Box align and Row null-before-between",
    input:
      'root = Box([Box([Text("a")], "col", null, null, null, null, null, null, null, "end"), Row([Text("b")], 3, "end", null, "between", true)])',
    check: (got) => {
      assert.deepStrictEqual(got.errors, [], JSON.stringify(got.errors));
      const nestedBox = got.root.props.children[0];
      const nestedRow = got.root.props.children[1];
      assert.strictEqual(nestedBox.props.align, "end");
      assert.strictEqual(nestedRow.props.justify, "between");
      assert.strictEqual(nestedRow.props.wrap, true);
    },
  },
  {
    name: "rewrites empty-equality Filter to pass-through",
    input: 'root = Text(@Count(@Filter($orders, "region", "==", "")) + "")\n$orders = [{region: "华东"}]',
    check: (got) => {
      assert.ok(got.normalized.includes('"!="'), got.normalized);
      assert.ok(!got.normalized.includes('"region", "==", ""'), got.normalized);
    },
  },
  {
    name: "rewrites cellValue[ri] table rows to iterate orders directly",
    input: [
      'root = Col([tableHeader, tableBody])',
      'pagedOrders = [{id: "ORD-1", customer: "A", amount: 10, status: "已付款", createdAt: "2026-01-01"}]',
      'tableCols = ["订单号", "客户名", "金额", "状态", "下单时间"]',
      'statusColor = {"已付款": "info"}',
      'headerCells = @Each(@Range(0, 5), "ci", ci == 0 ? Checkbox(false, "") : Text(ci - 1 < @Count(tableCols) ? tableCols[ci - 1] : "", "sm"))',
      'tableHeader = Row(headerCells, 2, "center", "between")',
      'cellValue = @Each(pagedOrders, "o", @Each(@Range(0, 6), "ci", ci == 0 ? Checkbox(false, "") : (ci == 1 ? Text(o.id, "sm") : (ci == 2 ? Text(o.customer, "sm") : (ci == 3 ? Text(@Format(o.amount, "currency", 0, "CNY"), "sm") : (ci == 4 ? Badge(o.status, statusColor[o.status]) : Text(o.createdAt, "sm")))))))',
      'rowBg = @Each(pagedOrders, "o", o.id == $selectedId ? "#e6f7ff" : "#ffffff")',
      'tableRows = @Each(@Range(0, @Count(pagedOrders)), "ri", Pressable([Row(cellValue[ri], 2, "center", "between")], Action([@Set($selectedId, pagedOrders[ri].id)]), pagedOrders[ri].id == $selectedId, 2, rowBg[ri], "sm"))',
      'tableBody = Col(tableRows, 0)',
      '$selectedId = ""',
    ].join("\n"),
    check: (got) => {
      assert.ok(!got.normalized.includes("cellValue[ri]"), got.normalized);
      assert.ok(!got.normalized.includes('@Each(@Range(0, @Count(pagedOrders)), "ri"'), got.normalized);
      assert.ok(got.normalized.includes('@Each(pagedOrders, "o",'), got.normalized);
      assert.ok(got.normalized.includes("headerCells = @Each(@Range(0, 6)"), got.normalized);
      assert.ok(
        got.normalized.includes('Row([Checkbox(false, ""), Text(o.id, "sm")'),
        got.normalized,
      );
      const tableRowsLine = got.normalized.split("\n").find((line) => line.startsWith("tableRows"));
      assert.ok(tableRowsLine && !tableRowsLine.includes('@Each(@Range(0, 6), "ci"'), tableRowsLine);
      assert.ok(!/^cellValue\s*=/m.test(got.normalized), got.normalized);
      assert.ok(!/^rowBg\s*=/m.test(got.normalized), got.normalized);
      assert.deepStrictEqual(got.errors, [], JSON.stringify(got.errors));
    },
  },
  {
    name: "inserts the border null so width and height land on their slots",
    input: 'root = Box([Text("a", "sm")], "row", null, null, "success", "full", "100%", 8)',
    check: (got) => {
      assert.strictEqual(got.root.props.width, "100%");
      assert.strictEqual(got.root.props.height, 8);
    },
  },
  {
    name: "keeps Text weight bold",
    input: 'root = Text("Hi", "md", null, "bold")',
    check: (got) => assert.strictEqual(got.root.props.weight, "bold"),
  },
  {
    name: "keeps a numeric Title size instead of dropping the heading style slot",
    input: 'root = Col([Title("Hi", 2)])',
    check: (got) => assert.strictEqual(got.root.props.children[0].props.size, 2),
  },
  {
    name: "does not rewrite named arguments into a guessed call",
    input: 'root = Col([Title("A", "md")], gap: 2)',
    check: (got) => {
      assert.ok(got.normalized.includes("gap:"), got.normalized);
      assert.ok(got.errors.every((error) => error.code === "excess-args"));
    },
  },
];

for (const c of renderCases) {
  if (c.name.startsWith("does not rewrite")) {
    const got = inspectProgram(c.input);
    assert.ok(got.root, c.name);
    assert.ok(got.errors.every((error) => !DROP.has(error.code)), JSON.stringify(got.errors));
    c.check(got);
    continue;
  }
  assertRenders(c.name, c.input, c.check);
}

const loopStays = normalizeOpenuiProgram(
  'list = Col(@Each($tasks, "t", taskCard(t)), 2)\n$tasks = [{title: "A"}]\ntaskCard = Card([Text(t.title, "sm")])',
);
assert.ok(loopStays.includes('@Each($tasks, "t", Card([Text(t.title, "sm")]))'), loopStays);
const findStays = normalizeOpenuiProgram(
  '$currentStep = @Find($stepData, "s", $step)\n$stepDetail = Card([Title($currentStep.title, "md")])',
);
assert.ok(findStays.includes("@Find($stepData, \"s\", $step).title"), findStays);
assert.ok(!/^\$currentStep =/m.test(findStays), findStays);

const derivedFitness = rewriteDerivedStateBindings(
  [
    '$records = [{date: "2026-12-22", sport: "跑步"}]',
    '$sortDesc = true',
    '$duration = 30',
    '$sorted = $sortDesc ? @Sort($records, "date", "desc") : @Sort($records, "date", "asc")',
    '$tableRows = @Each($sorted, "r", [r.date, r.sport])',
    'form = Form([Input($duration, "时长", "number")])',
    'sortBtn = Button("排序", @Set($sortDesc, !$sortDesc))',
    'addBtn = Button("打卡", @Set($records, @Prepend($records, {date: "2026-12-22"})))',
    'root = Table(["日期", "运动"], $tableRows)',
  ].join("\n"),
);
assert.ok(derivedFitness.includes("$records ="), derivedFitness);
assert.ok(derivedFitness.includes("$sortDesc ="), derivedFitness);
assert.ok(derivedFitness.includes("$duration ="), derivedFitness);
assert.ok(derivedFitness.includes("sorted = $sortDesc ? @Sort($records"), derivedFitness);
assert.ok(derivedFitness.includes('tableRows = @Each(sorted, "r"'), derivedFitness);
assert.ok(derivedFitness.includes('Table(["日期", "运动"], tableRows)'), derivedFitness);
assert.ok(!derivedFitness.includes("$tableRows"), derivedFitness);
assert.ok(!derivedFitness.includes("$sorted"), derivedFitness);

const derivedNormalized = normalizeOpenuiProgram(
  'root = Table(["日期"], $tableRows)\n$records = [["跑步"]]\n$tableRows = @Each($records, "r", r)\nButton("打卡", @Set($records, $records))',
);
assert.ok(derivedNormalized.includes("tableRows = @Each($records"), derivedNormalized);
assert.ok(derivedNormalized.includes('Table(["日期"], tableRows)'), derivedNormalized);

console.log(
  `normalize-program selftest: ${unicodeCases.length + strayCases.length + nullGapCases.length + aliasCases.length + closeCases.length + endToEnd.length + hoistCases.length + inlineFindCases.length + eachCases.length + overlayCases.length + renderCases.length} cases ok`,
);
