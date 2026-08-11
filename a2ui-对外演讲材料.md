# A2UI 实践：从协议到渲染器，再到开放组件生态

**对外演讲材料 · 投屏版**

| 项目 | 说明 |
|------|------|
| 主题 | Agent-driven UI 协议落地与 Bote A2UI 实践 |
| 时长 | 约 40 分钟 |
| 配套 | 主讲使用《a2ui-直播分享稿.md》 |
| 仓库 | [github.com/BoteAI/a2ui](https://github.com/BoteAI/a2ui) |
| 协议 | [a2ui.org](https://a2ui.org/) |

> 使用说明：每一节对应一页或一组投屏内容；标题可直接作为幻灯片标题，正文保持短句，便于观众扫读。

---

## 01 · 封面

# A2UI 实践

### 从协议到渲染器，再到开放组件生态

Agent 不只会说话 —— 还应该会递界面

Bote A2UI · Web / React 落地实践

---

## 02 · 今天要讲什么

1. A2UI 从哪里来，解决什么问题  
2. 为什么我们要做自己的渲染器  
3. 整体架构：三包怎么分工  
4. 预设组件 Preset 实践  
5. 自定义开放组件模式  
6. 能带来什么价值  

---

## 03 · 一个共同感受

### Agent 已经很强了

- 能对话 · 能调工具 · 能写代码  

### 但交互仍经常停在「文字」

- 表单、表格、图表、确认操作……  
- 真正能办事的界面，往往还要另写一套前端  

**文本不是交互的终点。**

---

## 04 · 用户真正需要什么

在对话里直接完成业务，而不是跳走：

- 填工单 / 选选项 / 确认操作  
- 看 KPI、表格、图表  
- 在气泡里走完一段流程  

Agent 若只能回 Markdown → 前端二次理解再画 UI → 链路长、体验割裂

---

## 05 · 行业里常见的三条路

| 路径 | 优点 | 卡点 |
|------|------|------|
| 纯文本 / Markdown | 简单、安全、易流式 | 交互弱 |
| 模型生成 HTML / 可执行代码 | 看起来什么都能画 | 不安全、难控样式、难跨端 |
| 后端写死模板 + 只返数据 | 可控 | 新界面要发版，生成能力被锁死 |

---

## 06 · A2UI 选的第四条路

# 声明式 UI 蓝图 + 客户端可信组件目录

- Agent 描述「要什么界面」  
- 客户端决定「怎么画、用什么组件」  
- 传数据，不传可执行代码  

---

## 07 · 一句话认识 A2UI

# A2UI = Agent-to-User Interface

**Agent 生成描述界面的 JSON，客户端用自己的原生组件渲染出来。**

由 Google 开源，面向 Agent 驱动的跨端界面协议

官网：a2ui.org

---

## 08 · 四个关键设计

| # | 设计原则 | 含义 |
|---|----------|------|
| 1 | 数据不是代码 | 下发组件树、数据绑定、action 声明 |
| 2 | 客户端拥有渲染权 | 白名单、主题、品牌样式在客户端 |
| 3 | LLM 友好 | 扁平结构，支持流式与增量生成 |
| 4 | 协议与传输解耦 | 可走 A2A / WebSocket / HTTP 等 |

---

## 09 · 一次完整交互闭环

```mermaid
flowchart LR
  U[用户提问] --> A[Agent 生成 A2UI]
  A --> C[客户端接收 JSON]
  C --> R[渲染器匹配组件]
  R --> V[原生可交互界面]
  V --> X[action 回传]
  X --> A
```

不是嵌一块死板卡片，而是对话中界面可持续演进。

---

## 10 · A2UI 解决了什么

| 痛点 | 解法 |
|------|------|
| Agent 只会吐文字 | 组件 + 数据绑定 + action |
| 生成代码不安全 | JSON 蓝图 + 客户端白名单 |
| 跨端样式失控 | 同消息，各端原生渲染 |
| LLM 难吐深嵌套 | 扁平、可流式、可增量更新 |

**把「生成 UI」从危险的代码生成，变成可审计的声明式协议。**

---

## 11 · 章节转场

# 协议有了，为什么还要做渲染器？

官方偏协议与参考实现  
企业落地还需要：React SDK · 主题 · 业务组件 · 开放扩展

---

## 12 · 我们面对的现实约束

1. 主栈是 **React 17 + 企业 Web**  
2. 要与产品体验对齐：**一行切换主题**  
3. 标准 catalog **盖不住** 表格 / 图表 / KPI 等业务 UI  
4. 多团队、微前端需要 **本地 + 远程** 交付  
5. 协议演进期要平滑：**同时支持 v0.8 / v0.9**

---

## 13 · 我们的定位

# Bote A2UI

面向 Web 的 A2UI **React 渲染 SDK**

把 Agent / LLM 下发的 UI 消息  
实时渲染为可交互界面

内置：主题 · 预设组件 · 自定义开放扩展

---

## 14 · 我们不是另起炉灶

```text
A2UI 协议  ──►  通用语言
     │
     ▼
Bote 渲染器 + 扩展体系  ──►  生产落地
```

补齐的是：

**渲染引擎 · 组件扩展 · 开发工具链**

---

## 15 · 适用场景

- 对话气泡里的动态表单 / 确认卡  
- 运营、客服、运维后台的「对话驱动界面」  
- 微前端宿主按需加载远程业务组件  
- 配置器 / Prompt / Codegen：用 Schema 约束可生成组件  

---

## 16 · 最小接入

```tsx
import { BaseRenderer } from '@boteai/a2ui-render';

<BaseRenderer
  messages={messages}
  protocolVersion="0.9"
  themePreset="conversation"
  onAction={({ name, context }) => { /* ... */ }}
/>
```

三个关键词：`messages` · `themePreset` · `onAction`

---

## 17 · 能力一览

| 能力 | 说明 |
|------|------|
| 双协议 | v0.8 / v0.9，可自动推断 |
| 主题体系 | 多套预设，运行时切换 |
| Preset 组件 | 表格、图表、指标卡等开箱即用 |
| 自定义工具链 | Zod API → Element → Registry → 远程包 |
| 远程加载 | URL 传入即可合并注册表 |
| Playground | 示例库、JSON 编辑、主题预览 |
| Schema 导出 | 服务 Agent 提示词与 codegen |

**目标：让协议能进生产 —— 安全、好看、可扩展、可协作。**

---

## 18 · 章节转场

# 整体架构

三包分工，按需组合

---

## 19 · 架构总览

```mermaid
flowchart TB
  Agent[Agent 或后端]
  Agent -->|A2UI JSON| Render["a2ui-render 渲染引擎"]
  Render --> Preset["a2ui-comp-preset 预设组件"]
  Render --> Kit["a2ui-custom-kit 开发工具"]
  Kit --> Biz[业务自定义组件]
  Preset --> UI[可交互界面]
  Biz --> UI
```

---

## 20 · 三包怎么选

| 包 | npm | 何时需要 |
|----|-----|----------|
| 渲染引擎 | `@boteai/a2ui-render` | 渲染协议界面，必装 |
| 预设组件 | `@boteai/a2ui-comp-preset` | 表格 / 图表 / KPI 等 |
| 开发工具 | `@boteai/a2ui-custom-kit` | 开发本地或远程自定义组件 |

**记住三句**

- 标准组件 → 只装 render  
- 开箱业务 UI → render + preset  
- 自己造组件 → kit 开发，render 消费  

---

## 21 · 渲染链路简图

1. `BaseRenderer` 接收 messages  
2. 宿主渲染标准 A2UI 组件  
3. 自定义组件名 → 查本地 / 远程注册表  
4. 用户交互 → `onAction` 回到业务 / Agent  

对外是 **React 友好 API**，业务不必深入底层细节。

---

## 22 · Playground

无需先接 Agent，也能试：

- 30+ 组件示例  
- v0.8 / v0.9 协议切换  
- 主题实时预览  
- JSON 在线编辑即时渲染  
- Preset 组件目录  
- 自定义组件开发指南  

**先看见效果，再联调全链路。**

---

## 23 · 章节转场

# 预设组件 Preset

让 Agent「开箱能画业务 UI」

---

## 24 · 为什么需要 Preset

官方 basic catalog = 通用积木  
企业场景还高频需要：

- 指标卡 · 仪表盘摘要  
- 数据表格 · 柱状图 · 饼图  
- 产品化标题 / 徽章 / 选择器  
- 领域卡片  

各自从零实现 → 重复建设 · 组件名不统一 · Schema 不一致 · 模型易幻觉

---

## 25 · Preset 组件地图 · 12 个

| 分类 | 组件 |
|------|------|
| 布局 | PresetRow · PresetColumn |
| 内容 | PresetTitle · PresetMetric · PresetBadge |
| 数据 | PresetDataTable · PresetBarChart · PresetPieChart |
| 交互 | PresetButton · PresetSelect |
| 卡片 | PresetDashboardCard · PresetFlightCard |

包名：`@boteai/a2ui-comp-preset`

---

## 26 · 一行接入 Preset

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

注册表即插即用。

---

## 27 · 工程化细节

**子路径导出**

- `/registry` → 只给运行时渲染  
- `/schemas` → 给 Agent 提示词、配置器、codegen  

**构建自动化**

- `manifest` 登记组件名  
- build 自动生成 registry · JSON Schema · 内嵌样式  

---

## 28 · Preset 对 Agent 的意义

```text
Schema 约束可生成组件
        ↓
Agent 输出 PresetXxx messages
        ↓
渲染器按同名组件渲染
        ↓
用户 action 回传，继续对话
```

不只是前端多几个组件，而是 **前后端与模型共用同一套目录语言**。

---

## 29 · 章节转场

# 自定义开放组件

Preset 负责加速度  
开放模式负责业务边界

---

## 30 · 开放模式要满足什么

- 业务可用 React 或原生 DOM 写组件  
- 组件名进入协议后可被匹配渲染  
- 支持本地同仓，也支持远程独立发版  
- props 有 Schema，便于校验与提示词  

工具包：`@boteai/a2ui-custom-kit`

---

## 31 · 统一注册表模型

无论本地还是远程，流程一致：

1. `defineComponentApi` —— Zod 定义 API  
2. `createReactComponent` / `createNativeElement` —— 实现  
3. `defineRegistryEntry` + `mergeRegistryEntries` —— 合成注册表  
4. 交给渲染器，或打包为远程 `.mjs`  

---

## 32 · 两种集成方式

| 方式 | 适用 | 用法 |
|------|------|------|
| 本地注册表 | 同仓同发版 | `customComponents={registry}` |
| 远程 ESM | 独立团队 · CDN · 微前端 | `remoteComponentUrls={[url]}` |

只消费远程组件时：**业务页不必安装 custom-kit**  
开发与打包时才需要 kit。

---

## 33 · 远程加载示例

```tsx
<BaseRenderer
  messages={messages}
  protocolVersion="0.9"
  remoteComponentUrls={[
    'https://cdn.example.com/YourComponent.mjs',
  ]}
  onAction={handleAction}
/>
```

可与 Preset、本地注册表合并使用。

---

## 34 · 两条实现路径

| 路径 | 适合 | 特点 |
|------|------|------|
| 原生 DOM | 轻量标签、徽章 | bundle 小，无 React 运行时 |
| React 桥接 | 复杂 JSX、复用 antd / 业务组件 | 对外仍是 Custom Element |

---

## 35 · 安全边界

开放 ≠ Agent 任意执行代码

- Agent 只下发 **组件名 + props 数据**  
- 客户端只渲染 **已注册 / 已加载** 的组件  
- 远程包是 **己方发布的可信产物**，不是模型现场生成的脚本  

白名单从「官方基础组件」扩展到「业务认证过的组件目录」。

---

## 36 · 章节转场

# 能带来什么价值

按角色看收益

---

## 37 · 对产品 / 业务

- Agent：从「能回答」→「能在对话里完成操作」  
- 新交互：消息 + 已有组件目录即可组合，不必事事发版  
- 体验：主题与组件可控，品牌不碎片化  

---

## 38 · 对前端工程

- 熟悉的 React 接入  
- Preset 减少重复建设  
- Schema 对接配置器与 codegen  
- 远程 ESM 支持微前端与多团队并行  

---

## 39 · 对 Agent / 算法

- 输出目标清晰：符合 catalog / schema 的 JSON  
- 流式与增量更新贴合模型生成习惯  
- action 回传形成可观测人机闭环  

---

## 40 · 对组织与安全

- 渲染权在客户端，组件需注册  
- 降低「模型执行任意代码」风险  
- 多产品线复用同一套渲染与扩展约定  

---

## 41 · 三条结论

1. **A2UI** 解决：Agent 如何安全、原生、可流式地驱动界面  
2. **渲染器** 解决：企业 Web / React 的生产落地  
3. **Preset + 开放模式**：开箱加速 + 按业务延伸  

---

## 42 · 一句话带走

# 协议解决通用语言  
# 渲染器解决生产落地  
# Preset 负责加速度  
# 开放组件负责业务边界

---

## 43 · 相关资源

| 资源 | 链接 / 名称 |
|------|-------------|
| 本仓库 | github.com/BoteAI/a2ui |
| A2UI 官方 | a2ui.org |
| 渲染引擎 | `@boteai/a2ui-render` |
| 预设组件 | `@boteai/a2ui-comp-preset` |
| 开发工具 | `@boteai/a2ui-custom-kit` |

欢迎体验 Playground · 欢迎反馈与贡献

---

## 44 · Q&A

# 谢谢

欢迎提问与交流

---

## 附录 · 演示页备用标题

直播切屏时可单独投这些页：

### D1 · 演示：Playground

主题切换 · JSON 编辑 · 即时渲染

### D2 · 演示：Preset Catalog

PresetMetric · PresetDataTable · PresetBarChart

### D3 · 演示：自定义组件

注册表扩展 · 远程 `.mjs` 加载  
改的是组件目录，不是协议本身

---

## 附录 · 与演讲稿的对应关系

| 对外材料 | 演讲稿章节 |
|----------|------------|
| 01–10 | 开场 + 背景与问题 |
| 11–17 | 为什么做渲染器 |
| 18–22 | 架构与 Playground |
| 23–28 | Preset |
| 29–35 | 自定义开放模式 |
| 36–44 | 价值、结论、Q&A |

主讲按《a2ui-直播分享稿.md》口述；本文件只保留观众可读的短句与结构。
