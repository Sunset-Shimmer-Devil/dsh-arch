# DSH Desktop 架构图（看得懂版）

> 桌面壳 `dsh-desktop@0.13.1` · 引擎 `@deepseek-ai/dsh@0.2.2-alpha.2` · React 18.3.1
> 整理时间：2026-11-06。素材来自**已安装应用** `app.asar`（412 MB）的静态解析 + 本机真实运行目录，未运行或修改任何东西。
> 独立核验记录见 [verification.md](verification.md)。

---

## 0. 先记住一句话

**DSH Desktop 不是"一个会聊天的软件"，而是"一个网页 + 一个引擎"被装进了一个桌面 App。**

30 秒速读：

- 你看到的窗口、按钮、对话框 —— 全是**网页**（React 写的界面插件）画的；
- 真正"思考"的是后台的**引擎**，它由约 **200 条插件装配**而成；
- 两者之间只通过**本机网址**说话（`127.0.0.1:43129`），不出外网；
- 所有记录都落在硬盘的一个文件夹里（`DSH_HOME`），所以关掉重开能接着聊。

用一家餐厅打比方，后面所有图都是同一件事的不同角度：

| 餐厅里的东西 | 这里对应的东西 | 作用 |
|---|---|---|
| 大堂、桌椅、菜单屏 | **界面插件**（⑥） | 你看到、点到的一切 |
| 店面建筑、门童、消防通道 | **桌面外壳**（②） | 开窗、更新、崩了能自救 |
| 后厨点火 | **启动器**（③） | 把引擎拉起来 |
| 厨房、厨师、厨具、食品安全 | **引擎内核**（④） | 真正干活、真正思考 |
| 传菜口 | **通信层**（⑤） | 前后端唯一的通道 |
| 供应商、仓库 | **外面的世界 + 硬盘**（⑦⑧） | 模型、工具、日志 |

---

## 1. 一眼看懂（主图）

![一眼看懂](img/01-一眼看懂.png)

**读图三句话：**

1. **从上往下**＝从你摸到的窗口，一层层看到引擎和硬盘。
2. **实线**＝启动或调用；**虚线**＝补充关系。
3. **每个色块是一"层"，不是一个进程、也不是一次点击。**

如果还想看更细的连接（谁转发页面、手机隧道、桌面自愈怎么接进来），看第二张：

![细节全景](img/02-细节全景.png)

> 第二张信息密度高，点开原图看更清楚；同样的 Mermaid 源码在 [architecture.mmd](architecture.mmd)。

<details>
<summary>展开主图（Mermaid 源码，可直接改）</summary>

```mermaid
flowchart TB
  classDef entry fill:#E8F1FF,stroke:#2563EB,stroke-width:2px,color:#0B2E6B
  classDef shell fill:#FFF3E5,stroke:#C2410C,stroke-width:2px,color:#5A2600
  classDef boot  fill:#F3E8FF,stroke:#7C3AED,stroke-width:2px,color:#3B1D6E
  classDef core  fill:#E9F9EE,stroke:#15803D,stroke-width:2px,color:#0D3B1D
  classDef trans fill:#E6FBFB,stroke:#0F766E,stroke-width:2px,color:#064E4A
  classDef ui    fill:#FDE8F3,stroke:#BE185D,stroke-width:2px,color:#5C0B2A
  classDef outr  fill:#F4F4F5,stroke:#52525B,stroke-width:2px,color:#27272A
  classDef dat   fill:#FEFCE8,stroke:#A16207,stroke-width:2px,color:#4A3300

  L1["① 入口 · 你直接摸到的<br/>桌面窗口 · 浏览器 · 手机"]
  L2["② 桌面外壳 Electron（不含 AI）<br/>开窗 · 自愈 · 更新<br/>隧道 · 预加载桥"]
  L3["③ 启动器<br/>harness-node-entry.mjs<br/>→ dsh web + 桌面补丁"]
  L4["④ 引擎内核 · 静态装配约 200 条<br/>会话 · 代理循环 · 27 组工具<br/>模型接口 · 权限沙箱"]
  L5["⑤ 通信层<br/>引擎网址 127.0.0.1:43129<br/>/api 网关（HTTP + WebSocket）"]
  L6["⑥ 界面插件 · 65 个 React 界面<br/>窗口里看到的一切都是它们画的"]
  L7["⑦ 外面的世界<br/>DeepSeek 模型 · MCP 工具<br/>你的电脑 · 插件市场"]
  L8["⑧ DSH_HOME 硬盘上的家<br/>会话日志 · 凭证设置 · profiles/web"]

  L1 --> L2
  L2 --> L3
  L3 --> L4
  L4 <--> L5
  L5 <--> L6
  L4 <--> L7
  L4 <--> L8

  class L1 entry
  class L2 shell
  class L3 boot
  class L4 core
  class L5 trans
  class L6 ui
  class L7 outr
  class L8 dat
```

</details>

---

## 2. 一层层看：每层到底在干嘛

| 层 | 大白话 | 真实名字（代码里能搜到） | 这台机器上的位置 |
|---|---|---|---|
| ① 入口 | 你从哪儿进去 | 桌面窗口、浏览器、手机 | — |
| ② 桌面外壳 | 装应用的那个"壳"，本身不懂 AI | Electron 主进程、预加载、11 个本地包 | `out/main/index.js`、`out/preload/index.cjs` |
| ③ 启动器 | 点火，把引擎跑起来 | `harness-node-entry.mjs` + `dsh web` | `Resources/harness-node-entry.mjs` |
| ④ 引擎内核 | 真正的 AI 工作区 | 约 200 条插件装配 | `node_modules/@deepseek-ai/dsh*` |
| ⑤ 通信层 | 前后端唯一通道 | `host-webserver`、`api-gateway` | 引擎内，本机 `43129` 端口 |
| ⑥ 界面插件 | 窗口里画出来的所有东西 | 65 个 `dsh-client-ui-*` 等 | 打包进 `dsh-web-frontend/dist` |
| ⑦ 外面世界 | 模型、第三方工具、你的电脑 | DeepSeek API、MCP、shell、Office | 网络 / 本机 |
| ⑧ 硬盘上的家 | 所有记录和配置 | `DSH_HOME` | `~/Library/Application Support/dsh-desktop/harness` |

### 五个最容易被误解的点

1. **窗口里的页面不是"从网上下载的"**：它是打包在应用里的前端。窗口先打开本地外壳页 `dsh-desktop://harness/`，页面里的数据请求再由外壳转发到引擎（`127.0.0.1:43129`）。
2. **`127.0.0.1:43129` 是"引擎"的门牌号，不是"页面来源"**。默认固定 `43129`，被占用才临时换；永远是本机地址，不是外网。
3. **桌面窗口 ≠ 浏览器，但看的是同一套界面**：同一个网址在浏览器里也能打开，只是桌面窗口多了外壳提供的能力（原生菜单、目录选择、更新等）。
4. **手机远程**是外壳开了一条隧道（Cloudflare Quick Tunnel，失败回退 Pinggy SSH），把本机网址转发出去，手机上看到的还是同一套界面。
5. **"插件"不是外挂，是零件**：约 200 个插件是一个个 npm 包，靠声明"我要什么服务、我提供什么服务"自动接好，像主板插槽而不是一个写死的大程序。

---

## 3. 一次对话是怎么走完的

![一次对话的旅程](img/03-对话旅程.png)

1. **你按回车** → 界面插件把消息通过 `/api` 网关（HTTP）发给引擎。
2. **先记账再干活** → 会话服务把"用户说了什么"写进日志，然后才唤醒代理。
3. **代理循环开始转** → 把上下文 + 工具清单发给模型；模型说"我要读文件"，就执行工具、把结果记进日志，再问一遍模型。
4. **边跑边说** → 每一步事件通过 WebSocket 实时推回界面，所以你看到"逐字出现"、工具卡片一个个亮起来。
5. **需要你拍板时** → 权限关卡会拦下来问你（写文件、删东西、发消息这类动作）。

> 关键设计：**日志是"原件"，界面是"投影"**。所以关掉重开能接着聊、能导出、能全文检索——因为每一步的原件都在硬盘上。

---

## 4. 千层糕：为什么"桌面版 = 网页版 + 补丁"

![装配层次](img/04-千层糕.png)

整套引擎不是写死的一个大程序，而是**一层层补丁叠出来的插件清单**，后一层可以按 `id` 覆盖前一层：

1. `dsh-base` —— 核心 97 条装配（会话 / 代理 / 工具 / 模型 / 沙箱）。
2. `dsh-web-app` —— 网页面 93 条装配（网页服务 + 全套界面插件 + 4 个 Agent 预设：`standard` / `ptc` / `minimal` / `cordis`）。
3. **你装的 bundle** —— 本机实际是：`dsh-pocket`、电脑操控、Agent Teams、便签墙、内容工作台。
4. **你的补丁** —— `profiles/web/cordis.patch.yml`，另外还有一层全局 `$DSH_HOME/cordis.patch.yml`。本机就是在这一层把默认模型设成了 `deepseek-flash`。
5. **桌面补丁（最后落笔，优先级最高）** —— `dsh-desktop.patch.yml` 共 13 条改动（10 条插入 + 3 条覆盖/禁用）。品牌、PPT、市场入口、Office 都是这一层加的。

两个特例，别误当成"额外的层"：

- **安全模式**是**另一套 profile**（`desktop-safe-mode`）：只装 `dsh-base + dsh-web-app`，不读任何第三方插件，用 `dsh-desktop-safe.patch.yml` **替换**正常桌面补丁。启动失败时才会走这条路。
- **市场补丁** `dsh-desktop-market.patch.yml` 只在装了 `dshmarket` 时才**追加**。

---

## 5. 引擎内部：约 200 条装配怎么分工

![引擎分工](img/05-引擎分工.png)

| 组 | 干什么 | 代表包（真实存在） |
|---|---|---|
| 🧠 思考与调度 | 谁来决定下一步做什么 | `dsh-agent`、`dsh-agent-loop`、`dsh-agent-preset`、`dsh-subagent`、`dsh-workflow`、`dsh-goal`、`dsh-plan-mode` |
| 📒 记事与检索 | 记住每一句话，能翻旧账 | `dsh-session`、`persistence-jsonl`、`query-sqlite`（SQLite 全文检索）、`projection`、`compaction`、`token-meter` |
| 💬 接模型 | 把话说给大模型听 | `dsh-llm`、`dsh-llm-deepseek`、`dsh-llm-retry` |
| 🛠️ 动手（工具） | 能读文件、能跑命令 | 27 个 `dsh-tool-*`：文件、命令、搜索、子代理、待办、提问、交付、定时 |
| 🛡️ 兜底 | 权限、沙箱、存储、技能 | `dsh-permission-presets`、`dsh-sandbox*`、`dsh-credentials`、`dsh-attachment`、`dsh-mcp-client`、`dsh-skill*` |
| 🔌 连前后端 | 界面和引擎的翻译官 | `dsh-api-gateway`、10 个 `dsh-api-*` 控制器、`dsh-host-webserver`、`dsh-client-connection` |
| 🎨 界面 | 画出来的界面 | 65 个 `dsh-client-ui-*`、`dsh-client-modules`、`renderer` / `slots` / `theme` |

---

## 6. 安装结构：代码到底放在哪

![安装结构](img/06-安装结构.png)

```
DSH Desktop.app/Contents/Resources/
├── app.asar                  ← 412 MB 压缩包，真正的代码全在这里面
│   ├── package.json          ← 应用清单（dsh-desktop 0.13.1，依赖表）
│   ├── out/                  ← 主进程构建产物
│   │   ├── main/index.js        （窗口/自愈/更新/隧道/市场）
│   │   └── preload/index.cjs    （桌面能力 → 网页的桥）
│   └── node_modules/         ← 顶层 703 个包，DSH 相关 350 个
│       ├── @deepseek-ai/dsh        引擎命令行入口
│       ├── @deepseek-ai/dsh-base   核心装配层（97 条）
│       ├── @deepseek-ai/dsh-web-app 网页面装配层（93 条 + 4 预设）
│       ├── @deepseek-ai/dsh-agent* / session* / tool* / llm*   引擎零件
│       ├── @deepseek-ai/dsh-client-ui-*   65 个界面插件
│       ├── @deepseek-ai/dsh-web-frontend 打包好的网页 dist（窗口直接加载它）
│       ├── @deepseek-ai/cordis           插件框架
│       ├── 22 个 dsh.bundle 装配包（可选功能 + 安全组合）
│       └── dsh-desktop-* / dsh-ppt* / dsh-image-generation   11 个本地包
├── harness-node-entry.mjs    ← 启动器（asar 外面，方便替换）
├── dsh-desktop.patch.yml     ← 桌面补丁（正常启动）
├── dsh-desktop-safe.patch.yml← 安全模式补丁
├── dsh-desktop-market.patch.yml ← 市场补丁（按需）
├── office-runtime/           ← 离线 Office 引擎
└── app.asar.unpacked/        ← 原生模块（终端、语音、搜索、Office）
```

**为什么分"asar 里面"和"外面"**：包里是纯 JS，打成一个文件，加载快、不易被误改；外面放原生二进制、启动脚本和补丁——这些需要被系统或更新器直接替换。

**源码仓库（构建前）**：主进程/预加载源码构建后成为 `out/`；`packages/` 放本地包源码（应用清单里写的是 `file:packages/...`）；`build/` 放 `harness-node-entry.mjs` 这类启动脚本。
⚠️ 这一小段是**推断**：安装包里只有构建产物、没有源码和 sourcemap。

---

## 7. 数字速查

| 指标 | 数字 | 口径 |
|---|---|---|
| 安装包 | 412 MB（412,419,179 字节） | `app.asar` 单文件 |
| 版本 | 桌面壳 0.13.1 · 引擎 0.2.2-alpha.2 | 两个独立版本号 |
| DSH 相关包 | **350** | 329 个 `@deepseek-ai/dsh*` + 10 个非 dsh + 11 个本地包 |
| 全部顶层 npm 包 | 703 | 含 React、AWS SDK 等普通依赖 |
| 有浏览器半边的包 | 95（上游 87 + 桌面自带 8） | `package.json` 的 `dsh.client` 字段 |
| 界面插件 | 65（含 5 个实验包） | 名字含 `client-ui-` |
| 模型可用工具包 | **27** | 名字含 `dsh-tool-` |
| 可装配包 | 25（上游 22） | `dsh.bundle` 字段 |
| 核心装配 | base 97 + web-app 93 + 4 预设 = 194 | `cordis.patch.yml` 条目数 |
| 桌面补丁 | 13 条改动 | `dsh-desktop.patch.yml` |
| 最终静态装配 | **约 200 条**（203） | 不等于运行时进程数 |
| 补丁文件总数 | 31 | asar 内 28 + Resources 3 |

---

## 8. 名词对照表

| 名词 | 大白话 |
|---|---|
| **Cordis** | 插件框架，相当于"主板 + 插槽"，负责把插件接通 |
| **插件 / plugin** | 一个 npm 包，声明"我要什么服务、我提供什么服务" |
| **服务 / service** | 插件之间互相调用的接口名，如 `ctx.fs`、`ctx.session` |
| **双面插件 / dual-face** | 同一个包有"宿主半边（Node）"和"浏览器半边（React）"，不是两个产品 |
| **Typert Remote** | 前后端 RPC 通道的底层机制（HTTP POST + WebSocket 流） |
| **profile** | 一套插件配置，相当于"存档"；桌面正常用 `web`，自救用 `desktop-safe-mode` |
| **bundle** | 一份"插件清单补丁"，装上即生效，比如 `dsh-base`、`dsh-web-app` |
| **patch** | 覆盖层，按 `id` 改前面的配置或插入新行，后写的赢 |
| **会话 / Session** | 一次对话的完整事件日志（不是一段聊天记录文本） |
| **投影 / projection** | 从日志算出来的、给界面用的视图 |
| **接缝 / seam** | 抽象接口，比如"能读文件"这件事，谁来实现都行 |
| **沙箱 / sandbox** | 给工具加围栏，限定能写哪里、能跑什么 |
| **MCP** | 外部工具的通用协议，接上后模型就能用别人的工具 |
| **Agent 预设** | 能力套餐：同样内核，换一套工具组合（`standard` / `ptc` / `minimal` / `cordis`） |

---

## 9. 想弄懂 / 想改某个功能，该去哪看

| 你想弄清的事 | 该看哪里 |
|---|---|
| 换默认模型、改行为开关 | `~/Library/Application Support/dsh-desktop/harness/profiles/web/cordis.patch.yml`（第 4 层） |
| 加了哪些插件 | 同目录 `package.json` 的 `dsh.profile.bundles`（第 3 层） |
| 界面某个按钮/文案 | 对应 `dsh-client-ui-*` 包（如 `dsh-client-ui-sidebar`） |
| 工具怎么被调用 | `dsh-tool-*` 包 + `dsh-tools`（工具注册表） |
| 模型怎么被调用 | `dsh-llm`（接口）→ `dsh-llm-deepseek`（适配器） |
| 窗口、菜单、自动更新、隧道 | `out/main/index.js` 对应的主进程源码 |
| 启动参数、补丁加载顺序 | `harness-node-entry.mjs`、`dsh web` 的装配流程 |
| 历史对话原文 | `~/Library/Application Support/dsh-desktop/harness/sessions/` |
| 出问题看日志 | `~/Library/Logs/DSH Desktop/harness.log` |
| 插件坏了怎么自救 | 安全模式（`desktop-safe-mode`）+ `plugin-recovery.html` 救援页 |

---

## 10. 这份图怎么来的、边界在哪

**怎么来的（全部静态分析，没有运行或修改应用）：**

1. 直接解析 `app.asar` 头部文件表，得到 33,460 个条目的权威路径（不靠猜）。
2. 读每个包的 `package.json`：版本、依赖、`dsh.bundle` / `dsh.client` 字段。
3. 读 31 份 `cordis.patch.yml`：得到"第 1 层 97 条、第 2 层 93 条、4 个预设"等装配事实。
4. 读 `out/main/index.js`：启动参数、端口 43129、`dsh-desktop://harness/` 外壳、安全模式、隧道、更新。
5. 对照本机真实目录 `profiles/web/` 与 `harness.log`，确认分层顺序：**base → web-app → 你的 bundle → 你的补丁 → 桌面补丁（最后、优先级最高）**。
6. 由独立核验员逐条复核，纠正了 5 处口径问题（C1 启动方式 / C3 补丁顺序 / C4 双面插件口径 / C5 包数口径 / C9 可选包归属）（见 [verification.md](verification.md)）。

**边界（这些没被证实，别当结论用）：**

- 安装包**只有构建产物、没有源码**（无 sourcemap），所以"源码仓库目录"一节是推断。
- 运行态最终注入清单未核对（本机 `/api/desktop/boot` 返回 401，拿不到 token），"约 200 条"是**静态装配条数**，不是运行中进程数。
- 安全模式、救援页的**实机表现**只做了代码判定；托盘图标只在 Windows 有，macOS 没有。
- 所有数字都给了口径；换口径数字会变（如"界面插件"严格前缀是 60，含实验包 65）。

---

*配套文件：`00-overview.mmd`（主图源码）、`architecture.mmd`（细节全景）、`02-journey.mmd`、`03-assembly.mmd`、`04-engine.mmd`、`05-repo.mmd`、`img/`（渲染图）、`render.sh`（重新出图）、`verification.md`（独立核验）。*
