# A2UI 实践分享：从协议到渲染器，再到开放组件生态

> **分享时长**：约 40 分钟  
> **适用场景**：技术直播 / 内部分享 / 开源实践宣讲  
> **主讲视角**：Bote A2UI（`@boteai/a2ui-render` 等）在 Web / React 场景的落地实践  
> **仓库**：[github.com/BoteAI/a2ui](https://github.com/BoteAI/a2ui)

---

## 开场与议程（约 2 分钟）

大家好，今天分享的主题是：**A2UI 协议以及我们在博特侧的落地实践**。

过去一年，大家对 Agent 已经非常熟悉：能对话、能调工具、能写代码。但有一个体验痛点一直存在——**Agent 和用户之间，大多还在用纯文本对话**。表单、表格、图表、确认按钮……这些「真正能办事」的界面，往往还要靠前端手写，或者靠危险的「模型吐 HTML / JS」。

Google 开源的 **A2UI（Agent-to-User Interface）** 就是在回答这个问题：让 Agent 安全地「说出」界面，由客户端用自有组件原生渲染。

我们今天会按这条线讲：

| 段落 | 内容 | 建议时长 |
|------|------|----------|
| 一 | A2UI 出来的背景与解决的问题 | 8 分钟 |
| 二 | 为什么我们要做自己的 A2UI 渲染器 | 8 分钟 |
| 三 | 整体架构与三包分工 | 5 分钟 |
| 四 | 预设组件实践（Preset） | 7 分钟 |
| 五 | 自定义开放组件模式 | 7 分钟 |
| 六 | 价值总结与展望 | 3 分钟 |

中间会穿插 Playground / 预设目录的演示建议，大家可以按现场情况调整。

---

## 一、A2UI 出来的背景：Agent 需要「会说话的界面」（约 8 分钟）

### 1.1 从「能聊天」到「能办事」

先对齐一个共识：**文本不是交互的终点**。

典型 Agent 场景里，用户真正需要的往往是：

- 填一张工单、选几个选项、确认一次操作
- 看一张 KPI 卡、一张表、一张图
- 在对话气泡里完成一段业务流程，而不是跳到另一个后台页面

如果 Agent 只能回 Markdown 段落，前端还要二次理解意图再画 UI，链路就长、体验也割裂。

### 1.2 行业里常见的几条路，各自卡在哪里

可以粗略分成三类：

**路径 A：纯文本 / Markdown**

- 优点：简单、安全、易流式
- 缺点：交互弱，复杂业务靠「复制粘贴式」沟通

**路径 B：模型直接生成 HTML / JSX / 可执行代码**

- 优点：看起来「什么都能画」
- 缺点：安全边界模糊；样式不可控；跨端难；审核与沙箱成本高

**路径 C：后端写死一套业务组件，Agent 只返回业务数据**

- 优点：可控、安全
- 缺点：每种新界面都要发版；Agent 的「生成能力」被锁死在固定模板里

A2UI 选的是第四条路：**声明式 UI 蓝图 + 客户端可信组件目录**。

### 1.3 A2UI 是什么？一句话定义

**A2UI = Agent 生成描述界面的 JSON 消息，客户端用自己的原生组件把它画出来。**

关键点：

1. **传的是数据，不是可执行代码** —— Agent 下发组件树、数据绑定、交互动作的声明，不直接跑 JS。
2. **客户端拥有渲染权** —— 组件白名单、主题、品牌样式都在客户端。
3. **为 LLM 友好而设计** —— 扁平邻接表结构，便于流式增量生成，不要求一次吐出完美嵌套 JSON。
4. **协议与传输解耦** —— 可通过 A2A、WebSocket、HTTP 等通道传递；渲染器与框架无关（官方有 Lit、Angular、Flutter 等实现）。

官方站点：[a2ui.org](https://a2ui.org/) · 协议仓库可参考 Google / A2UI 开源项目。

### 1.4 一次完整交互长什么样？

用六步把闭环讲清楚：

```mermaid
flowchart LR
  U[用户提问] --> A[Agent 生成 A2UI 消息]
  A --> C[客户端接收 JSON]
  C --> R[渲染器匹配组件目录]
  R --> V[原生可交互界面]
  V --> X[用户操作回传 action]
  X --> A
```

1. 用户向 Agent 发消息  
2. Agent 生成 A2UI 消息（结构 + 数据）  
3. 消息流式或批量到达客户端  
4. 客户端用本地组件目录渲染  
5. 用户点击、选择、提交 → `action` 回传  
6. Agent 再下发 `updateComponents` / `updateDataModel` 更新界面  

这就是 **Agent-driven UI**：不是「聊天窗口里嵌一块死板卡片」，而是对话过程中界面可以持续演进。

### 1.5 A2UI 真正解决了什么问题？

分享时可以落到这四个「痛」：

| 痛点 | A2UI 的解法 |
|------|-------------|
| Agent 只能吐文字，业务交互弱 | 声明式组件 + 数据绑定 + action |
| 生成可执行代码不安全 | 只传 JSON 蓝图，客户端白名单渲染 |
| 跨端 / 多宿主样式失控 | 同一套消息，各端用自己的原生组件与主题 |
| LLM 难一次生成深嵌套 UI | 扁平消息、可流式、可增量更新 |

**一句话收束本节**：A2UI 把「Agent 生成 UI」从危险的代码生成，变成了安全的、可审计的、可品牌化的声明式协议。

---

## 二、为什么我们要做自己的 A2UI 渲染器？（约 8 分钟）

### 2.1 官方有实现，为什么还要再做一层？

这是观众最容易问的问题，建议正面回答。

官方方向更偏协议本身，以及 Lit / Angular / Flutter 等参考渲染器。而我们的业务现实是：

1. **主技术栈是 React 17 + 企业 Web**  
   对话气泡、管理后台、微前端宿主，都是 React 生态。需要的是「开箱即用的 React SDK」，而不是在业务里直接啃 Lit Surface。

2. **需要与博特产品体验对齐**  
   主题、字体、间距、对话场景的视觉语言，要能一行切换（`themePreset`），而不是每次业务自己改 CSS。

3. **标准 catalog 不够覆盖业务 UI**  
   官方基础组件解决布局与基础输入；真实 Agent 场景还要表格、图表、KPI、领域卡片……这些需要 **Preset 扩展层**。

4. **多团队、微前端、远程交付**  
   组件不能永远塞进主包。需要 **本地注册 + 远程 ESM** 两套开放模式，让业务线独立开发、CDN 分发、运行时加载。

5. **协议演进期要可平滑过渡**  
   我们同时支持 **v0.8 / v0.9**，并支持从 messages 自动推断版本，降低接入成本。

所以：**我们不是另起炉灶发明协议，而是在协议之上，补齐 Web / React 企业落地所需的「渲染引擎 + 组件扩展体系 + 开发工具链」。**

### 2.2 Bote A2UI 的产品定位

一句话：

> **面向 Web 的 A2UI 协议 React 渲染 SDK —— 把 LLM / Agent 下发的 UI 消息，实时渲染为可交互界面；内置主题、预设组件与自定义开放扩展。**

适用场景举例：

- Agent 对话气泡中的动态表单 / 确认卡  
- 运营、客服、运维后台里的「对话驱动界面」  
- 微前端宿主中按需加载远程业务组件  
- 配置器 / Prompt / Codegen：用 Schema 约束 Agent 能生成哪些组件  

### 2.3 最小接入长什么样？

现场可投屏这段代码，强调「三行就能跑起来」：

```tsx
import { BaseRenderer } from '@boteai/a2ui-render';

<BaseRenderer
  messages={messages}
  protocolVersion="0.9"
  themePreset="conversation"
  onAction={({ name, context }) => {
    // 按钮点击、表单提交等 → 回传业务 / Agent
  }}
/>
```

讲清楚三个关键词：

- **`messages`**：协议消息数组（结构 + 数据更新）  
- **`themePreset`**：视觉主题，不用重新构建  
- **`onAction`**：交互出口，把 UI 事件接回业务闭环  

### 2.4 我们额外补上的能力清单

相对「只做一个能渲染标准组件的壳」，我们刻意补了：

| 能力 | 说明 |
|------|------|
| 双协议 | v0.8 / v0.9，可自动推断 |
| 主题体系 | default / conversation / cyber / platformInterconnect / deepBlueWisdom |
| Preset 组件包 | 表格、图表、指标卡等开箱即用 |
| 自定义组件工具链 | Zod API → Element → Registry → 远程 `.mjs` |
| 远程加载 | `remoteComponentUrls` / `loadRemoteA2UICustomRegistry` |
| Playground | 30+ 示例、JSON 在线编辑、主题与协议切换 |
| Schema 导出 | 供 Agent 提示词、配置器、codegen 使用 |

**本节收束**：做渲染器，是为了让协议「能进生产」——安全、好看、可扩展、可协作。

---

## 三、整体架构：三包怎么分工？（约 5 分钟）

### 3.1 一张图讲清职责边界

```mermaid
flowchart TB
  Agent[Agent 或后端]
  Agent -->|A2UI JSON| Render["@boteai/a2ui-render"]
  Render --> Preset["@boteai/a2ui-comp-preset"]
  Render --> Kit["@boteai/a2ui-custom-kit"]
  Kit --> Biz[业务自定义组件]
  Preset --> UI[可交互界面]
  Biz --> UI
```

| 包 | npm | 你什么时候需要它 |
|----|-----|------------------|
| **a2ui-render** | `@boteai/a2ui-render` | 只要渲染协议界面，必装 |
| **a2ui-comp-preset** | `@boteai/a2ui-comp-preset` | 要表格 / 图表 / KPI 等内置扩展 |
| **a2ui-custom-kit** | `@boteai/a2ui-custom-kit` | 要开发本地或远程自定义组件 |

怎么选，可以记成三句：

- **只用标准 A2UI 组件** → 装 render 即可  
- **要开箱业务 UI** → render + preset  
- **要自己造组件或远程分发** → kit 开发，render 消费  

### 3.2 渲染链路（略深一点，给技术同学）

简化叙述：

1. `BaseRenderer` 接收 messages  
2. 进入 Lit Surface 宿主，渲染标准 Web Components  
3. 遇到自定义组件名 → 查 `customComponents` / 远程注册表  
4. 用户交互 → `onAction` 回到业务层  

底层我们对接了 `@a2ui/lit` / `@a2ui/web_core` 等协议实现能力，对外则暴露 **React 友好 API**，业务同学不必深入 Lit 细节。

### 3.3 Playground：没有 Agent 也能试

建议直播切屏演示（本地 `yarn start`）：

- Playground v0.9：组件示例库、主题切换、JSON 编辑  
- Preset Catalog：按分类看 12 个预设组件  
- 自定义组件开发指南页  

强调价值：**降低理解成本**——先看渲染效果，再接 Agent，而不是一上来就联调全链路。

---

## 四、扩展的预设组件：让 Agent「开箱能画业务 UI」（约 7 分钟）

### 4.1 为什么要有 Preset？

官方 basic catalog 解决的是「通用积木」：Text、Button、Card、List、基础布局等。

但企业 Agent 场景高频出现的是：

- 指标卡、仪表盘摘要  
- 数据表格、柱状图、饼图  
- 更贴近产品视觉的标题、徽章、选择器  
- 甚至领域卡片（例如航班卡这类示例）

如果每个接入方都从零实现，会出现：

- 重复造轮子  
- Agent 提示词里的组件名不统一  
- Schema 不一致，模型生成质量差  

所以我们把这批能力沉淀为 **`@boteai/a2ui-comp-preset`**。

### 4.2 当前 12 个预设组件（按分类讲）

直播时不必逐个读 Props，按分类扫一遍即可：

**布局**

- `PresetRow` / `PresetColumn`：Flex 布局，支持间距与对齐；v0.9 下还可按数据模板展开子项  

**内容**

- `PresetTitle`：区块标题  
- `PresetMetric`：KPI（标签、数值、趋势）  
- `PresetBadge`：状态徽章  

**数据展示**

- `PresetDataTable`：表格  
- `PresetBarChart` / `PresetPieChart`：基于 recharts 的图表  

**交互**

- `PresetButton`：样式化按钮 + action  
- `PresetSelect`：基于 antd 的下拉（单选 / 多选 / 搜索）  

**卡片**

- `PresetDashboardCard`：仪表盘卡片容器  
- `PresetFlightCard`：领域示例（证明「Preset 可以长出业务形态」）  

### 4.3 接入方式：注册表即插即用

```tsx
import { BaseRenderer } from '@boteai/a2ui-render';
import { a2uiPresetComponentRegistry } from '@boteai/a2ui-comp-preset';

<BaseRenderer
  messages={messages}
  protocolVersion="0.9"
  customComponents={a2uiPresetComponentRegistry}
  onAction={handleAction}
/>
```

补充两个工程化细节，会显得「我们想过生产问题」：

1. **子路径导出**  
   - `/registry`：只给运行时  
   - `/schemas`：只给 Agent 提示词、配置器、codegen  

2. **构建自动化**  
   - `manifest.ts` 登记组件名 → build 自动生成 registry、JSON Schema、内嵌样式  

### 4.4 Preset 对 Agent 侧意味着什么？

不只是前端多了几个组件，而是形成闭环：

```
Schema 约束 Agent 能生成什么
        ↓
Agent 输出带 PresetXxx 的 messages
        ↓
渲染器按同名组件渲染
        ↓
用户 action 回传，继续对话
```

**本节收束**：Preset 把「协议能画」推进到「业务常用界面开箱能画」，并把 Schema 同步给 Agent，减少幻觉组件名。

---

## 五、自定义开放组件模式：本地注册 + 远程 ESM（约 7 分钟）

### 5.1 开放扩展的出发点

Preset 再全，也不可能覆盖所有业务。开放模式要满足：

- 业务团队能用 React 或原生 DOM 写组件  
- 组件名进入协议后能被渲染器匹配  
- 可以本地塞进主应用，也可以远程独立发版  
- props 有 Schema，便于校验与提示词生成  

这就是 **`@boteai/a2ui-custom-kit`** 的职责。

### 5.2 统一注册表模型

无论本地还是远程，结构一致：

1. **`defineComponentApi`**：Zod 定义组件名与 props  
2. **`createReactComponent` / `createNativeElement`**：实现  
3. **`defineRegistryEntry` + `mergeRegistryEntries`**：合成注册表  
4. 交给 `BaseRenderer.customComponents`，或打包成 `.mjs` 远程加载  

### 5.3 两种集成方式对比

| 方式 | 适用场景 | 怎么用 |
|------|----------|--------|
| **本地注册表** | 组件与宿主同仓、同发版 | `customComponents={registry}` |
| **远程 ESM** | 独立团队、CDN、微前端、按需加载 | `remoteComponentUrls={[url]}` |

推荐话术：

> 业务页面如果只消费远程组件，**不必安装 custom-kit**；开发组件、打 `.mjs` 时才需要 kit。渲染器已经内置远程加载能力。

远程加载示例：

```tsx
<BaseRenderer
  messages={messages}
  protocolVersion="0.9"
  remoteComponentUrls={[
    'https://cdn.example.com/YourComponent.mjs',
  ]}
  injectAntdStylesInShadow  // 远程组件用到 antd 时建议开启
  onAction={handleAction}
/>
```

也可与 Preset、本地注册表合并：

```tsx
customComponents={mergeRegistryEntries(presetRegistry, localRegistry)}
remoteComponentUrls={[...]}
```

### 5.4 开发体验：两条实现路径

**原生 DOM（`createNativeElement`）**

- 适合轻量标签、徽章、简单展示  
- bundle 更小，无 React 运行时负担  

**React 桥接（`createReactComponent`）**

- 适合复杂 JSX、复用现有业务组件 / antd  
- 对外仍是 Custom Element，能进入 A2UI 目录  

复杂 UI 建议分层：普通受控 React 组件 + binding hooks + 薄桥接 element，避免在 kit 回调里直接滥用 Hooks。

### 5.5 安全与边界（建议点到为止）

开放不等于「Agent 任意执行代码」：

- Agent 仍然只下发 **组件名 + props 数据**  
- 客户端只渲染 **已注册 / 已加载** 的组件  
- 远程包是你方发布到 CDN 的可信产物，而不是模型现场生成的脚本  

这与 A2UI「声明式、白名单」的安全哲学一致，只是把白名单从「官方基础组件」扩展到「你们业务认证过的组件目录」。

**本节收束**：开放模式让平台与业务解耦——平台提供渲染与工具链，业务按协议扩展组件能力。

---

## 六、能带来什么价值？（约 3 分钟）

把价值按角色讲，比只讲技术更有说服力。

### 对产品 / 业务

- Agent 从「能回答」升级为「能在对话里完成操作」  
- 新交互不必事事发版：协议消息 + 已有组件目录即可组合出界面  
- 体验统一：主题与组件视觉可控，品牌不碎片化  

### 对前端工程

- 用熟悉的 React 接入，而不是强推另一套框架  
- Preset 减少重复建设；Schema 可对接配置器与 codegen  
- 远程 ESM 支持微前端与多团队并行交付  

### 对 Agent / 算法侧

- 输出目标清晰：生成符合 catalog / schema 的 JSON，而不是自由 HTML  
- 流式与增量更新更贴合模型生成习惯  
- action 回传形成可观测的人机闭环  

### 对组织与安全

- 渲染权在客户端，组件需注册，降低「模型执行任意代码」风险  
- 协议标准化后，多产品线可复用同一套渲染与扩展约定  

### 可量化的「实践收益」话术模板（按你们真实数据替换）

> 接入成本：标准场景可在 X 天内完成渲染器接入；  
> 组件复用：Preset 覆盖常见数据展示，业务侧少写 Y 类重复卡片；  
> 协作效率：远程组件让业务线独立发版，主应用无需为每个卡片改包。  

（直播时用你们内部真实数字替换，会更有说服力。）

---

## 七、演示脚本建议（可穿插在第四、五节）

若直播可演示，建议控制在 5～8 分钟内完成「看见效果」：

1. **打开 Playground v0.9**  
   - 切主题：`conversation` → `deepBlueWisdom`  
   - 改一段 JSON，看即时渲染  

2. **打开 Preset Catalog**  
   - 点开 `PresetMetric`、`PresetDataTable`、`PresetBarChart`  
   - 说明：这些就是 Agent messages 里可以出现的组件名  

3. **自定义组件（可选）**  
   - 展示一个远程 `.mjs` URL 接入，或本地 Demo 组件  
   - 强调：改的是注册表，不是改协议本身  

---

## 八、结尾与 Q&A 引导（约 2 分钟）

### 今日三条结论

1. **A2UI 解决的是**：Agent 如何安全、原生、可流式地驱动用户界面。  
2. **我们做渲染器是因为**：企业 Web / React 需要可生产的引擎、主题、Preset 与开放扩展，而不只是协议论文。  
3. **Preset + 自定义开放模式**：一边「开箱加速」，一边「按业务无限延伸」，形成平台化组件目录。  

### 欢迎继续交流的问题方向

- 和纯 Markdown / 生成 HTML 方案怎么选？  
- 自定义组件如何做版本管理与灰度？  
- Schema 如何进 Prompt / 配置器？  
- v0.9 到未来 v1.0 的兼容策略？  

### 相关链接

- 本仓库：[https://github.com/BoteAI/a2ui](https://github.com/BoteAI/a2ui)  
- A2UI 官方：[https://a2ui.org/](https://a2ui.org/)  
- 包：`@boteai/a2ui-render` · `@boteai/a2ui-comp-preset` · `@boteai/a2ui-custom-kit`  

感谢大家，欢迎提问。

---

## 附录 A：时间分配速查卡（提词器用）

| 时间点 | 你在讲什么 |
|--------|------------|
| 0:00–2:00 | 开场、议程 |
| 2:00–10:00 | 背景与问题：文本不够、代码不安全、模板太死 |
| 10:00–18:00 | 为什么自研渲染器：React、主题、Preset、远程、双协议 |
| 18:00–23:00 | 三包架构 + Playground 一瞥 |
| 23:00–30:00 | Preset 组件分类与接入价值 |
| 30:00–37:00 | 自定义开放：本地 / 远程、kit 流程、安全边界 |
| 37:00–40:00 | 价值总结 + 结尾 + Q&A |

若超时：压缩「架构细节」与「Props 罗列」，保住背景、动机、Preset、开放模式、价值五块。

---

## 附录 B：金句备选（可用于封面 / 转场）

- 「Agent 不该只会说话，还应该会递界面。」  
- 「传蓝图，不传可执行代码——安全边界在客户端。」  
- 「协议解决通用语言，渲染器解决生产落地。」  
- 「Preset 负责加速度，开放组件负责业务边界。」  
- 「同一套 messages，对话气泡与后台宿主都能原生渲染。」  

---

## 附录 C：可能的观众提问与简答

**Q：这和 MCP / A2A 什么关系？**  
A：A2A 等更偏 Agent 间传输与协作；A2UI 偏「Agent 如何描述 UI」。可以组合：传输走 A2A，载荷里带 A2UI messages。

**Q：必须用你们的 Preset 吗？**  
A：不必。只用标准组件可以只装 render；Preset 与自定义都是可选扩展。

**Q：远程组件安全吗？**  
A：远程包应由你们自己构建与托管；渲染器加载的是已发布注册表，不是模型现场生成的脚本。仍建议做来源白名单与版本锁定。

**Q：和低代码页面搭建有何不同？**  
A：低代码偏人编排页面；A2UI 偏 Agent 在对话中动态生成与更新界面。二者可互补：低代码沉淀组件，A2UI 负责运行时编排。

---

*完稿说明：本稿基于当前仓库公开能力整理（render / preset / custom-kit / Playground）。直播前请按最新版本号、主题名与组件清单再核对一遍 README。*
