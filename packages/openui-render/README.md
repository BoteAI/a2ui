# @boteai/openui-render

博特 OpenUI Lang 组件库与 React 17 渲染表面：把 LLM 输出的 **openui-lang** 程序解析并渲染为可交互页面，同时在构建时根据组件签名自动生成给模型用的 `system-prompt.md`。

---

## 技术栈

| 层 | 技术 |
|----|------|
| 语言 / UI | TypeScript、React 17（peer） |
| OpenUI 运行时 | `@openuidev/react-lang`、`@openuidev/lang-core`（构建期打入产物） |
| 组件契约 | Zod（`zod/v4`，peer）—— `defineComponent` / `defineFunction` / `defineAction` 的 props 与参数 |
| 打包 | esbuild → ESM（`dist/esm/`），CSS 随包旁路输出 |
| 样式 / 主题 | CSS 变量（`tokens.css`）+ 组件样式；Less 仅作表面壳 |
| 能力依赖（打入 bundle） | lucide-react（图标）、KaTeX（公式）、maplibre-gl（地图） |

**React 17 兼容**：官方 `@openuidev/react-lang` 可能用到 React 18 API（`useSyncExternalStore` / `useInsertionEffect` / `useId`）。构建时通过 `src/shims/react-facade.ts` 把对 `react` 的解析拦到 shim，并在产物中断言不得再出现这些命名导入。

---

## 实现思路

```
LLM（system-prompt.md 约束）
        │  输出 openui-lang 文本（program）
        ▼
  OpenuiSurface(program)
        │  Renderer + openuiLibrary
        ▼
  解析 → 校验 Zod 签名 → 绑定 $variables / @functions / @actions
        ▼
  React 组件树（可交互页面）
        │  用户点击 / 表单提交
        ▼
  mapAction → onAction({ content }) 或本地副作用（开链接、复制）
```

核心对象：

1. **组件 / 函数 / 动作定义**：用 `defineComponent` 等声明 `name`、Zod `props`、`description` 与 React 实现。
2. **`openuiLibrary`**：`createLibrary({ root, components, functions, actions, componentGroups })`，一次模块加载创建，既给运行时渲染，也给 `library.prompt(...)` 生成系统提示。
3. **`OpenuiSurface`**：薄封装，挂上本库的 library、样式与错误中文化，把动作收敛成宿主可消费的 `{ content }`。

语言约定（由运行时 + prompt 共同约束）：

- 程序是若干行 `name = Expr`，必须有 `root = Col(...)`（本库 `root: "Col"`）。
- 参数**按位置**传递，不是命名参数。
- `$var = literal` 声明可变状态；`@Fn(...)` 调用函数；`@Set` / `@ToAssistant` / `@CopyToClipboard` 等驱动交互。

---

## 包内有哪些组件

按 `library.ts` 的 `componentGroups` 分组（Lang 中的名字；部分导出符号与 name 不同，如 `MapView` → `Map`，`MathBlock` → `Math`）。

### Layout

| Lang 名 | 源文件 | 说明 |
|---------|--------|------|
| Col / Row / Box / Grid / Card | `components/layout.tsx` | 纵向 / 横向 / 弹性盒 / 栅格 / 面板 |
| Divider / Spacer / Form | 同上 | 分割线、占位、表单容器 |
| Carousel / Popover | `components/extra.tsx` | 横向滚动条带、弹出层 |

### Text

| Lang 名 | 源文件 |
|---------|--------|
| Title / Text / Caption / Label / Badge / Link / List / ListItem / Markdown | `components/text.tsx`（Markdown 渲染细节在 `markdown.tsx`） |
| Quote / Code / Math | `components/extra.tsx` |

### Inputs

| Lang 名 | 源文件 |
|---------|--------|
| Button / IconButton / Pressable | `components/controls.tsx` |
| Input / TextArea / Select / SegmentedControl / Slider | 同上 |
| Checkbox / RadioGroup / DatePicker / Timer | 同上 |
| Form | `components/layout.tsx` |

### Media and data

| Lang 名 | 源文件 |
|---------|--------|
| Icon（SearchImage / Image 为空占位，已禁用搜图） | `components/media.tsx` |
| Table | `components/table.tsx` |
| Chart | `components/chart.tsx` |
| Map / MapMarker | `components/map/map.tsx` |
| YouTube | `components/extra.tsx` |

### Play

| Lang 名 | 源文件 |
|---------|--------|
| Flashcard / Celebration | `components/extra.tsx` |

### Drawing

| Lang 名 | 源文件 |
|---------|--------|
| Svg / G / Circle / Ellipse / Rect / Line / Path / Polyline / Polygon / SvgText | `components/svg.tsx` |
| HtmlView | `components/html-view.tsx` |

### 内建函数（`@Name`）

除 `@openuidev/react-lang` 自带的 `@Count` / `@Sum` / `@Each` / `@Filter` 等外，本库在 `src/functions/` 注册：

| 模块 | 函数 |
|------|------|
| `lists.ts` | Append, Prepend, Concat, Remove, RemoveAt, Update, Toggle, Includes, Find, IndexOf, Take, Slice, Unique, Reverse, Range, Pick, Shuffle, Flatten, Chunk |
| `numbers.ts` | Pow, Sqrt, Random, Clamp, Percent, Lerp, Allocate, Payment, Convert |
| `text.ts` | Format, Join, Plural, Pad, Upper, Lower, Trim, Capitalize, Split, Replace, Duration, Default |
| `colors.ts` | MixColor |
| `dates.ts` | Now, Today, FormatDate, AddDays, AddMonths, DaysBetween, MonthsBetween, StartOf |
| `data.ts` | GroupBy, Pivot, Top, Between, Bucket, Cumulative, MovingAvg, Change, Histogram, Stats |

### 自定义动作

| Lang 名 | 源文件 | 行为 |
|---------|--------|------|
| CopyToClipboard | `actions.ts` | 复制文本到剪贴板；由 `mapAction` 在表面层处理，不触发下一轮对话 |

`prompt-options.ts` 里的 `dashboardPromptOptions` 还引用了 demo 工具规格（`demo-data.ts` 的 `Query(...)` 场景），用于仪表盘类示例；默认聊天用的 `promptOptions` **不含** tools。

---

## `prompt-options.ts` 与组件变更的关系

### 结论先说清

- **`src/prompt-options.ts` 不是由组件自动生成的。**  
  它是手写配置：布局/交互规则（`additionalRules`）、示例程序（`examples`）、是否开启 `$bindings`，以及可选的 tools / toolExamples。
- **组件签名变更会自动进入 `system-prompt.md`。**  
  构建时调用 `openuiLibrary.prompt(promptOptions)`：运行时根据各 `defineComponent` / `defineFunction` / `defineAction` 的 Zod schema 与 `description` 拼出「Component Signatures」「Built-in Functions」「Actions」等章节，再与 `promptOptions` 中的规则和示例合并。

关系可以理解为（与官方 demo 一致：`prompt-options` 手写，`system-prompt` 生成）：

```
defineComponent({ name, props: z.object(...), description })
        │  注册进 openuiLibrary.components
        ▼
library.prompt(promptOptions)     ← 手写 prompt-options.ts（rules / examples）
        │  yarn generate:prompt
        ▼
system-prompt.md                  ← 发给模型的完整系统提示（可随包发布）
```

### 改组件时要动哪里

| 变更 | 必改 | 可选 |
|------|------|------|
| 新增 / 删除 / 改 props 或 description | 组件源文件 + `library.ts` 的 `components`（及分组名） | 若影响用法，更新 `prompt-options.ts` 的 rules / examples |
| 只改视觉实现、不改 schema | 组件源文件 | 无需改 prompt |
| 改模型写作规范或示例 | `prompt-options.ts` | 然后 `yarn generate:prompt` 刷 `system-prompt.md` |

新增组件的推荐步骤：

1. 用 `defineComponent` 写好 `name`、Zod `props`、`description` 与 React 实现。  
2. 在 `library.ts` 的 `components` 数组和对应 `componentGroups` 中登记。  
3. 需要教模型怎么用时，在 `prompt-options.ts` 补规则或 example。  
4. 执行 `yarn generate:prompt`（或 `yarn build`），检查 `system-prompt.md` 是否出现新签名。

---

## 如何生成 `system-prompt.md`

**只刷新系统提示（改组件 / library / prompt-options 后常用）：**

```bash
yarn workspace @boteai/openui-render generate:prompt
# 或
cd packages/openui-render && yarn generate:prompt
```

脚本 `scripts/generate-prompt.mjs` 会：

1. 用 esbuild 把 `scripts/write-prompt-entry.ts` 打成 Node CJS（`dist/write-prompt.cjs`），CSS/Less stub 掉。  
2. 执行入口：`openuiLibrary.prompt(promptOptions)` → 写入包根 `system-prompt.md`。

**完整打包**（浏览器 bundle + 类型声明 + 同上生成 prompt）：

```bash
yarn workspace @boteai/openui-render build
```

`build` 末尾会调用同一套 `generatePrompt()`，保证产物与 `generate:prompt` 一致。  
`system-prompt.md` 列入 `package.json` 的 `files`，可随 npm 包发布。

---

## 打包后暴露什么

`package.json`：

- **入口**：`main` / `module` / `exports["."]` → `./dist/esm/index.js`  
- **类型**：`./dist/esm/index.d.ts`（由 `src/public-api.d.ts` 拷贝，刻意收窄公开 API）  
- **发布文件**：`dist/`、`system-prompt.md`

### 公开 API（`src/index.ts` / `public-api.d.ts`）

```ts
export { OpenuiSurface } from "./OpenuiSurface";
export type { OpenuiSurfaceProps } from "./OpenuiSurface";
export { openuiLibrary } from "./library";
```

| 导出 | 用途 |
|------|------|
| `OpenuiSurface` | 宿主渲染入口：`program`、`isStreaming?`、`onAction?` |
| `OpenuiSurfaceProps` | 上述 props 类型 |
| `openuiLibrary` | 同一份 library（高级用法：自建 Renderer、或再次调用 `.prompt(...)`） |

**未从包入口导出**（仅包内使用）：各组件实现、`promptOptions` / `dashboardPromptOptions`、`functions`、`actions`、`mapAction`、`demo-data` 等。需要系统提示时请使用发布的 `system-prompt.md`，或依赖方自行对 `openuiLibrary.prompt(...)` 传入自有 `PromptOptions`。

### 运行时产物形态

- `dist/esm/index.js`：浏览器 ESM bundle（依赖 `react` / `react-dom` / `zod` 为 external）。  
- `dist/esm/index.css`：由 footer `import "./index.css"` 引入（tokens、组件、地图、KaTeX、maplibre 等样式经 esbuild 汇总）。  
- `dist/esm/index.d.ts`：公开类型。  
- `system-prompt.md`：给 Agent / 后端拼装系统提示。

### 宿主用法示例

```tsx
import { OpenuiSurface } from "@boteai/openui-render";
// 样式：若打包工具未跟随 JS 旁路 CSS，需确保 index.css 被加载

<OpenuiSurface
  program={openuiLangText}
  isStreaming={streaming}
  onAction={({ content }) => {
    // 通常是 @ToAssistant 产生的下一轮用户消息（可带 formState）
  }}
/>
```

Playground 预览页：`app/src/pages/openui-preview`（仓库内 `file:` 依赖本包）。

---

## 目录结构（精简）

```
packages/openui-render/
├── package.json
├── system-prompt.md          # build 生成，可提交 / 发布
├── scripts/
│   ├── build.mjs             # esbuild 主包，末尾调用 generatePrompt
│   ├── generate-prompt.mjs   # yarn generate:prompt → system-prompt.md
│   └── write-prompt-entry.ts # Node 入口：library.prompt → 写文件
└── src/
    ├── index.ts              # 公开导出
    ├── public-api.d.ts       # 发布用类型声明源
    ├── library.ts            # createLibrary 注册表
    ├── OpenuiSurface.tsx     # React 表面
    ├── prompt-options.ts     # 手写 PromptOptions（不自动生成）
    ├── actions.ts / mapAction.ts
    ├── demo-data.ts
    ├── components/           # UI 组件
    ├── functions/            # @函数
    ├── styles/               # tokens / components / map CSS
    └── shims/                # React 17 facade
```

---

## 与仓库其他包的关系

本包实现的是 **OpenUI Lang** 协议面（声明式「程序文本 → UI」），与同仓的 `@boteai/a2ui-render`（A2UI JSON 协议渲染）是不同管线。Playground `app` 可同时挂两者做预览；业务侧按协议选型接入即可。
