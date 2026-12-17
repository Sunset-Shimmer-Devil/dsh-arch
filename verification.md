# DSH Desktop 架构图 · 独立核验报告

核验人：独立核验员（verifier） · 核验时间：2026-11-06
核验对象：Lead 的架构图所依据的 C1–C10 事实与统计数字
事实来源（只读，未改动 Lead 交付物）：

- `/Applications/DSH Desktop.app/Contents/Resources/app.asar`（412,419,179 字节 = 393 MiB，即俗称 412MB；asar 内 33,460 个条目；应用 `dsh-desktop@0.13.1`，主进程 `main: ./out/main/index.js`）
- `/Applications/DSH Desktop.app/Contents/Resources/{harness-node-entry.mjs,dsh-desktop.patch.yml,dsh-desktop-safe.patch.yml,dsh-desktop-market.patch.yml,plugin-recovery.html,safe-mode.html,application-rollback.html,app-update.yml}`
- 已解包到 `/tmp/asar_out` 的 692 个包清单 + 各包 `lib/` + `out/main/index.js` + `out/preload/index.cjs`
- 运行时旁证：`~/Library/Logs/DSH Desktop/harness.log` 与 `~/Library/Application Support/dsh-desktop/`（本机真实安装状态）

方法：直接解析 asar 头（权威文件树，非猜路径）、读主进程打包代码、读插件源码与 patch 文件、对照本机真实 profile 与启动日志。所有统计均给出可复现命令。
说明：`/tmp/asar_extract.py` 是**追加式**写入，不会删除 `/tmp/asar_out` 已有文件；本次核验额外解出 `dsh*/lib`、`dsh-app-boot`、`dsh-official-bundles`、`dsh-*` 前端包，属增量，未破坏原材料。

---

## 一、结论速览

| 条目 | 判定 | 一句话 |
|---|---|---|
| C1 主进程启动参数与加载方式 | **存疑** | 启动参数逐字正确、全程本机回环正确；但"解析打印的 URL 后 loadURL 该 URL"与代码不符：窗口先 loadURL 本地自定义协议 `dsh-desktop://harness/`，打印行只用来取 token，HTTP 地址只作后端 |
| C2 profile `web` / DSH_HOME | **已证实** | 代码、实机目录、实机 manifest 三方一致 |
| C3 分层补丁顺序 | **存疑** | 分层模型正确、"按 id 后写覆盖"正确、4 个 preset 正确；但**最后两层顺序写反了**：桌面补丁（`--patch`）在用户 `cordis.patch.yml` **之后**，优先级最高 |
| C4 双面插件 / dsh.client / 三个包角色 | **存疑** | 双面结构、`__DSH_BOOT__`、Typert Remote 宿主端均正确；"约 87 个包带 dsh.client"只是上游口径（含桌面自带 8 个是 95）；"client-connection 负责 fetch/SSE"里 SSE 归属错误 |
| C5 规模数字 | **已证实（需注明口径）** | 329 / 65 / 27 / 22 / 350 全部可复现；但"顶层包 350"仅指 DSH 相关包，全部顶层 npm 包是 703 |
| C6 前端三件套 | **已证实** | 三个包描述与产物完全对上，另有一个"桌面模式由主进程自己托管前端"的重要补充 |
| C7 智能体内核 | **已证实** | 13 个点名包全部存在，描述逐条吻合（含 SQLite FTS5 全文检索） |
| C8 本机自研 11 包 | **已证实** | 11 个包全在；小修正：`dsh-ppt` 不是桌面补丁直接插入，而是 `dsh-ppt-composer` 的依赖 |
| C9 可选 bundle | **存疑** | bundle 机制属实（官方可选目录 16+2 个）；但 office/ppt/image **不在**官方可选目录，是桌面自带包（image 默认禁用） |
| C10 桌面主进程其它职责 | **已证实** | 自动更新、安全模式、救援页、市场安装器、Cloudflare/Pinggy 隧道、移动窗口全部有代码证据；**托盘仅 Windows**（macOS 没有） |

**最需要 Lead 改图的两处**：C1 的"窗口直接加载 127.0.0.1 网页"、C3 的"桌面补丁在用户补丁之前"。其余为口径注释。

---

## 二、统计数字（独立实测，全部可复现）

复现脚本：`python3 /tmp/verify_asar.py`、`/tmp/count350.py`、`/tmp/lists.py`、`/tmp/compose.py`（内容见文末"复现命令"）。

| 指标 | 任务声明 | 独立实测 | 判定 |
|---|---|---|---|
| `dsh-*` 包 | 约 329 | **329** = `@deepseek-ai` 下名为 `dsh` 或 `dsh-*` 的包（`dsh-` 前缀 328 + `dsh` 本体 1） | 一致 |
| 非 scoped `dsh-*` 包 | （未单列） | **11** = 8 个 `dsh-desktop-*` + `dsh-image-generation` + `dsh-ppt` + `dsh-ppt-composer` | 补充 |
| `client-ui-*` | 约 65 | **65**（名字含 `client-ui-` 的全部包）。严格 `dsh-client-ui-*` 前缀为 **60**，另 5 个是 `dsh-experimental-client-ui-*` | 一致（需注明口径） |
| `dsh-tool-*` | 约 27 | **27** | 一致 |
| 带 `dsh.bundle` | 约 22 | **25** = 上游 22 + 桌面自带 3（`dsh-image-generation`/`dsh-ppt`/`dsh-ppt-composer`） | 一致（上游口径） |
| 带 `dsh.client` | 约 87 | **95** = 上游 **87** + 桌面自带 8（`dsh-desktop-client-ui/-workbenches/-onboarding/-market-installer/-office` + `dsh-image-generation`/`dsh-ppt`/`dsh-ppt-composer`） | 一致（上游口径） |
| 顶层包（DSH 相关） | 350 | **350** = 329（`dsh` 家族）+ 10（非 dsh：`cordis`、`cordis-plugin-{group,hmr,include,loader,timer}`、`cosmokit`、`libreoffice-kit`、`node-addon-system`、`schemastery`）+ 11（非 scoped `dsh-*`） | 一致 |
| 顶层包（全部 npm） | — | **703** 个目录（含 `@aws-sdk` 18、`@opentelemetry` 10、`react` 等普通依赖） | 若"顶层包"指全部则**错**，建议改称"DSH 相关包 350 个" |
| `cordis.patch.yml` | 约 30 份 | **31** = asar 内 28 + Resources 3（`dsh-desktop.patch.yml`/`-safe`/`-market`） | 一致 |
| 装配后的插件条目 | 约 200 | dsh-base 97 + dsh-web-app 93 = 190；+4 个 preset = **194**；+桌面补丁 9 条（`dsh-image-generation` 默认被裁掉）= **203** | 一致 |
| 应用/引擎版本 | — | 桌面 `dsh-desktop@0.13.1`，Harness 包族 `0.2.2-alpha.2`，React `18.3.1` | 备查 |
| asar 体量 | 412MB | 412,419,179 B；条目 33,460；根目录仅 `node_modules/ out/ package.json` | 一致 |

注：`@deepseek-ai` 目录共 341 个，其中含 2 个平台变体目录（`libreoffice-kit-darwin-x64`、`node-addon-system-darwin-x64`，包名与主包同名），因此按"包名"去重后是 339 个；这正是 Lead 解包的 339 个目录 + 11 = 350 的来源。

---

## 三、逐条证据

### C1 —— 主进程启动参数 / 加载方式：**存疑（结论对，机制两处错）**

**已证实**（文件 `/tmp/asar_out/out/main/index.js`，可 grep 下列字符串）：

1. 参数逐字正确：
   ```js
   function buildNodeArguments(nodeEntryPath, dshEntryPath2, port, patchPaths, profile = "web") {
     return ["--expose-internals", nodeEntryPath, dshEntryPath2, ...buildHarnessArguments(port, patchPaths, profile)];
   }
   function buildHarnessArguments(port, patchPaths, profile = "web") {
     return [
       ...profile === "web" ? ["web"] : ["--profile", profile],
       ...patches.flatMap((patchPath) => ["--patch", patchPath]),
       "--no-open", "--host", "127.0.0.1", "--port", String(port)
     ];
   }
   ```
   即 `--expose-internals <Resources/harness-node-entry.mjs> <asar>/node_modules/@deepseek-ai/dsh/lib/bin.js web --patch … --no-open --host 127.0.0.1 --port N`。
2. 子进程启动：`launchProcess: (executablePath2, args, options) => process.platform === "darwin" ? launchDisclaimedUtilityProcess(utilityProcess, args, options, …) : spawn(executablePath2, args, options)`。macOS 上实际是 Electron **utilityProcess**（自带 Node 运行时），不是外部 Node。
3. 端口与 URL 由主进程自己算：`const DEFAULT_HARNESS_PORT = 43129;`、`const url = \`http://127.0.0.1:${port}\`;`，并用 `reserveLoopbackPort` 抢端口。
4. 全程本机：`HARNESS_SHELL_URL = "dsh-desktop://harness/"`；代理连接校验 `if (url.protocol !== "http:" || !["127.0.0.1", "[::1]", "localhost"].includes(url.hostname) …) throw new Error("Harness backend must be an owned loopback HTTP URL")`；`isHarnessBootPage` 只允许 `http:` + `127.0.0.1`。
5. 打印行只用来取 **token**：`function extractLaunchToken(line) { const match = /\bdsh web:\s*(\S+)/u.exec(line); … token === null || token === "" ? void 0 : token }`，写入 `this.launchToken`，用于 HTTP 探测/认证。

**与声明不符（修正）**：

- 主窗口 `loadURL` 的不是 `http://127.0.0.1:N`，而是 `dsh-desktop://harness/`：`harnessPagePreparation = navigateDesktopWindow(window, desktopHarnessUrl(HARNESS_SHELL_URL, …))`，随后 `await harnessShell.connect(url, authToken)`。主进程用 `protocol.handle` 提供该自定义协议：从打包的 `node_modules/@deepseek-ai/dsh-web-frontend/dist` 读 `index.html`/静态资源，向 `<head>` 注入 `BOOT_SCRIPT`，并把其余路径（`/api` 等）用后端 cookie 反代到 `http://127.0.0.1:N`。
- 所以"解析打印 URL → loadURL 该 URL"应改为："主进程固定本地回环端口 → 启动子进程 → 从子进程打印行里取 token → 窗口加载本地 `dsh-desktop://harness/` 外壳 → 外壳把请求反代到 `127.0.0.1:N` 后端"。

**运行时旁证**（`~/Library/Logs/DSH Desktop/harness.log`）：
```
[desktop] endpoint http://127.0.0.1:43129
[desktop] local Harness shell prepared; waiting for backend boot
[stdout] dsh web: http://127.0.0.1:43129/?token=…
[desktop] Harness announced its endpoint; probing until it answers
```
顺序证明：窗口外壳先加载，后端地址/token 后到；不是"先拿 URL 再加载页面"。

### C2 —— profile `web` 与 DSH_HOME：**已证实**

- profile 名 `web`：`buildHarnessArguments` 在 `profile === "web"` 时直接传子命令 `["web"]`；`dsh/lib/bin.js` 帮助文本：`dsh web … boot the web profile (same as: dsh --profile web)`；启动日志 `[desktop] profile web`。
- profile 目录：`function profilePackageJsonPath(dshHome) { return join(dshHome, "profiles", "web", "package.json"); }`、`profileCordisPatchPath` 同为 `profiles/web/cordis.patch.yml`；`SAFE_MODE_PROFILE` 时才用 `profiles/desktop-safe-mode`。
- DSH_HOME：子进程 env `DSH_HOME: dshHome`，且 `const dshHome = join(app.getPath("userData"), "harness")`（启动、修复、市场、IPC 多处一致）。
- 实机验证：`~/Library/Application Support/dsh-desktop/harness/profiles/web/` 存在，`package.json` 里 `dsh.profile.bundles` 前两项正是 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`；用户补丁 `profiles/web/cordis.patch.yml` 存在（793 B）。
- 即：DSH_HOME 默认 = `~/Library/Application Support/dsh-desktop/harness`（Electron userData 是 `dsh-desktop`）。

### C3 —— 分层补丁：**存疑（最后两层顺序颠倒）**

**已证实**：

- 第 1、2 层：`@deepseek-ai/dsh-official-bundles/lib/index.js` → `PROFILE_TEMPLATES = { web: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"] }, … }`；实机 profile manifest 同样以这两项开头，之后才是用户自己装的 bundle（本机为 `dsh-pocket`、`@anionex/dsh-computer-use`、`dsh-experimental-agent-team-profile`、`dsh-note-wall`、`dsh-oil-creator`）。
- "4 个 agent preset"：`dsh-web-app/package.json` 的 `dsh.bundle.patch` 是数组 `["./cordis.patch.yml","./presets/standard.patch.yml","./presets/ptc.patch.yml","./presets/minimal.patch.yml","./presets/cordis.patch.yml"]`，四个文件分别 insert `preset-standard`/`preset-ptc`/`preset-minimal`/`preset-cordis`（`name: '@deepseek-ai/dsh-agent-preset'`，`config.id` 与 `order` 1–4）。**声明正确。**
- "后层按 id 覆盖前层"：`@deepseek-ai/dsh-app-boot/lib/index.js` 的 `applyEntryPatches`——非 `insert` 的 patch 按 `id` 找行并 `target[key] = value`（整个 `config` 值替换，不深合并）；`dsh-base/cordis.patch.yml` 注释亦写明 "with the last write winning per row"。**声明正确。**
- 桌面补丁确实以 `--patch` 传入，且是"同一份桌面补丁按需改写后落盘"：正常启动时 `prepareHostPluginSourcesPatch` 把 host 插件 `name` 改写成解析后的绝对路径，写到 `$DSH_HOME/desktop-host-sources.patch.yml` 再传入；日志 `[desktop] patch $DSH_HOME/desktop-host-sources.patch.yml`。

**与声明不符（修正顺序）**：

实际顺序（`@deepseek-ai/dsh-app-boot/lib/index.js` 的 `readProfilePatches`）：
```
1. 各 bundle 的 patch —— 按 dsh.profile.bundles 顺序（dsh-base → dsh-web-app[+4 preset] → 用户装的 bundle）
2. profile 自己的 cordis.patch.yml          （$DSH_HOME/profiles/web/cordis.patch.yml）
3. $DSH_HOME/cordis.patch.yml               （home 级用户层，若有；本机没有）
4. --patch overlays                         （桌面补丁等，按 argv 顺序）
5. telemetry 开关 patch（若设置 DSH_TELEMETRY_DISABLED 且存在该行）
```
即**桌面补丁排在用户 profile 之后、优先级最高**，不是"桌面补丁 → 用户 profile"。
另外三个桌面补丁不是顺序叠三层：`dsh-desktop-safe.patch.yml` 在安全模式下**替换**正常桌面补丁；`dsh-desktop-market.patch.yml` 仅当 profile 的 `dsh.profile.bundles` 含 `dshmarket` 时才追加（`profileBootsMarket`）。本机正常启动只看到 1 个 `--patch`。

**旁证**：Lead 自己 `dsh-arch/03-assembly.mmd` 画的顺序（base → web-app → 你装的 bundle → 你的补丁 → 桌面补丁最后）与我实测一致，是正确的；任务书 C3 的叙述把最后两层写反了。建议按图为准，只改文字口径。

### C4 —— 双面插件 / `dsh.client` / 三个包角色：**存疑（两个子结论需修正）**

**已证实**：

- 双面结构：同一个包 `exports` 同时给宿主与浏览器入口，例如 `dsh-client-ui-chat/package.json`：`"." → ./lib/index.js`、`"./client" → ./lib/client.js`；`lib/client.js` 内有大量 `react`/`jsx`/`createElement`（React 18.3.1 在 asar 内）。`dsh.client` 声明形如 `{ "inject": [...], "platform": "web" }`；`dsh-client-modules` README 原文："node half composes the `__DSH_BOOT__` entry graph (incremental `dsh.client` scan, bundle route, index tap, webPlugins service); browser half is the lazy-CJS module table …"；`dsh-client-modules/lib/index.js` 有 `name: "__DSH_BOOT__"`。**"dsh-client-modules 组装 window.__DSH_BOOT__" 正确。**
- `dsh-api-gateway` 的官方描述：`Typert Remote Host dispatcher and Client API endpoint` → **"Typert Remote 的宿主端" 正确。**
- `dsh.client` 计数：上游 `@deepseek-ai` 内 **87** 个包带 `dsh.client`（且全部 `platform: "web"`）；桌面自带的 8 个也带（`dsh-desktop-client-ui`、`-workbenches`、`-onboarding`、`-market-installer`、`-office`、`dsh-image-generation`、`dsh-ppt`、`dsh-ppt-composer`），合计 **95**。

**与声明不符（修正）**：

- "约 87 个包带 dsh.client"只在"只数上游 `@deepseek-ai`"这个口径下成立；面向架构图更准确的说法是 **95 个包有浏览器半边**（其中 87 上游、8 桌面自带）。若图里写"87 个双面包"，建议标注口径。
- "dsh-client-connection 负责 fetch/SSE"：**fetch 对、SSE 错**。该包 README："远程 RPC、带重连的事件流投递、精确 Fetch 路由、/api HTTP 桥与浏览器信任栅栏"；正文："浏览器通过 HTTP POST 执行 Remote 一元调用；**API Gateway 自己拥有 `/api/remote.mux` WebSocket** 及其逻辑流"。代码里 `dsh-client-connection` 无 `EventSource`/`text/event-stream`。真正的 SSE 出现在 `dsh-client-hmr`（HMR 热更新）与 `dsh-llm-deepseek`（上游模型流式响应）等，`dsh-host-webserver` 只是在 gzip 中间件里跳过对 `text/event-stream` 的压缩。
  → 建议：connection 的职责写"Remote RPC（HTTP POST）+ 精确 Fetch 路由 + `/api` 桥 + 浏览器认证/信任栅栏 + 断线重连"；实时进度另画到 API Gateway 的 WebSocket 流（`/api/remote.mux`）。

### C5 —— 规模数字：**已证实（口径需注明）**

见第二节统计表。关键复现：
- `dsh-*` = 329：`@deepseek-ai` 下包名匹配 `^dsh$|^dsh-` 的包。
- `client-ui-*` = 65（含 5 个 `dsh-experimental-client-ui-*`；严格 `dsh-client-ui-` 前缀 60）。
- `dsh-tool-*` = 27（另 7 个名字含 tool 但不是工具包，如 `dsh-agent-tool-presentation`、`dsh-client-ui-tool`、`dsh-compaction-tool-result-pruner`、`dsh-repeat-tool-reminder` 等，未计）。
- `dsh.bundle` = 25（上游 22 + 本地 3）。
- `dsh.client` = 95（上游 87 + 本地 8）。
- 350 = 329 + 10 非 dsh 包名 + 11 非 scoped `dsh-*`；**全部顶层 npm 包是 703**，所以"顶层包 350 个"应表述为"DSH 相关包 350 个"。

### C6 —— 前端三件套：**已证实（有一个重要补充）**

- `dsh-web-frontend/package.json` 描述："Web application entry: **vite build** over the `@deepseek-ai/dsh-client-web` shell library; **dist/ served by** apps/cli's `dsh web`"。产物为 Vite 指纹：`dist/index.html` 中 `<script type="module" crossorigin src="./assets/index--TtJvO-i.js">`、`<link rel="modulepreload" …>`，`dist/assets/` 有 hashed 的 `index--TtJvO-i.js`/`vendor-7utBqO4o.js` 等。**"vite 构建 shell" 正确。**
- `dsh-host-frontend-static` 描述："SPA dist server for the Web shell: owns the webserver fallback seat, serving explicit index entries and static assets with traversal rejection and 404 misses"。**正确。**
- `dsh-host-webserver` 描述："Web route-registration plugin: HTTP and upgrade routes, per-Peer index transform taps, and static dist fallback"。**正确。**
- **补充（容易画错）**：桌面模式下，窗口里的 SPA 页面由**主进程**用自定义协议直接从打包的 `dsh-web-frontend/dist` 提供（`new HarnessShell({ frontendRoot: join(bundledRuntimeRoot(), "node_modules", "@deepseek-ai", "dsh-web-frontend", "dist") })`），`host-frontend-static` 的静态托管主要服务于"浏览器直接访问 `http://127.0.0.1:N`"的非桌面路径。图里不要把"桌面窗口的页面"画成由本地 web 服务器提供。

### C7 —— 智能体内核：**已证实**

13 个点名包全部存在，官方描述逐条吻合：

| 包 | 官方 description（节选） |
|---|---|
| `dsh-agent` | Agent interface, registry, initiator scope, and event vocabulary |
| `dsh-agent-loop` | The concrete agent loop plugin |
| `dsh-agent-preset` | Declare an Agent capability composition in Cordis YAML |
| `dsh-agent-preset-registry` | Declarative Agent preset registry and profile-backed editing |
| `dsh-session` | **Event-sourced** session store |
| `dsh-session-persistence-jsonl` | **JSONL** durable session persistence backend |
| `dsh-session-query-sqlite` | Concrete `ctx.sessionQuery` backend with **SQLite FTS5 search**（即全文检索） |
| `dsh-session-projection` | Session-projection seam … |
| `dsh-llm` | Provider-neutral LLM service interface |
| `dsh-llm-deepseek` | DeepSeek Messages adapter |
| `dsh-tools` | Tool registry and execution pipeline |
| `dsh-compaction` | Abstract compaction service seam (`ctx.compaction`)（另有 `-basic`/`-image-offload`/`-tool-result-pruner`） |
| `dsh-token-meter` | Replay-aware token measurement service (`ctx.tokenMeter`) |

`dsh-tool-*` 共 27 个（bash/fs/goal/jobs/present/subagent…），与"管工具"一致。

### C8 —— 本机自研 11 包：**已证实（两处小修正）**

11 个包全部在 asar 顶层 `node_modules/`（非 scoped，版本 0.1.0/0.1.1-rc.2）：
`dsh-desktop-client-ui`、`-workbenches`、`-onboarding`、`-market-installer`、`-office`、`-preset-transfer`、`-hmr-fallback`、`-log-bridge`、`dsh-image-generation`、`dsh-ppt`、`dsh-ppt-composer`。
`dsh-desktop.patch.yml` 直接插入其中 **10 个**：8 个 `dsh-desktop-*` + `dsh-image-generation` + `dsh-ppt-composer`（`-safe` 版只插 `dsh-desktop-log-bridge`、`-client-ui`、`-hmr-fallback`）。

修正：
1. `dsh-ppt` 没有被桌面补丁直接插入，它是 `dsh-ppt-composer` 的依赖（`dsh-ppt-composer/package.json` → `"dependencies": {"dsh-ppt": …}`）；`dsh-ppt` 自身也声明了 `dsh.bundle`，图里标"随 ppt-composer 装入"更准。
2. `dsh-image-generation` 默认被桌面主进程**从补丁里裁掉**：`DEFAULT_DISABLED_HOST_PLUGINS = [BUILTIN_IMAGE_GENERATION]`，`prepareHostPluginSourcesPatch` 里 `withoutDisabledInsertions(...)` 会删掉这一行。所以"装了但默认不启用"。

"不属于上游内核"成立：它们不在 `@deepseek-ai` scope 下，描述均为 "DSH Desktop …"。

### C9 —— 可选能力 bundle：**存疑（机制对，例子错位）**

- 官方可选目录（`@deepseek-ai/dsh-official-bundles/lib/index.js`）：`OPTIONAL_BUNDLES` 共 **16** 个（`personalized-recommendations`、`cua-bundle`、`experimental-session-search`、`-ralph-bundle`、`-terminal-bundle`、`-badge-skill-bundle`、`-session-titles-bundle`、`-agent-team-profile`、`-voice-input-bundle`、`-cot-translation-bundle`、`-auto-review`、`-inspector-profile`、`-liveshare`、`-plugin-market-bundle`、`-tool-worktree`、`-forge-bundle`），另有 `ON_DEMAND_BUNDLES` 2 个（`dsh-subagent-claude-code`、`dsh-subagent-codex`）。`EXPERIMENTAL_BUNDLES` 15 个带 Experimental 徽章。**"experimental-* / cua-bundle / voice-input 以 bundle 形式按需安装" 正确。**
- `dsh-base/cordis.patch.yml` 里对 `experimental-`/`cua-bundle`/`voice-input`/`dsh-image-generation`/`dsh-ppt`/`dsh-desktop` 的引用数为 **0** → **"不进入 dsh-base" 正确。**
- **修正**：`office`/`ppt`/`image` **不在**官方可选 bundle 目录，它们是桌面自带包（C8）；其中 image 用桌面自己的 host-plugin 开关按需启用/禁用（`DEFAULT_DISABLED_HOST_PLUGINS`），office 由 `dsh-desktop-office` 插入并靠 `process.env.DSH_DESKTOP_OFFICE_RESOURCES/CLI` 决定引擎资源，PPT 由 `dsh-ppt-composer` 插入。所以图上"office/ppt/image 是可选 bundle"的说法不准确，建议标注"桌面自带、可开关"。

### C10 —— 桌面主进程其它职责：**已证实（一处平台限定）**

| 能力 | 证据（`/tmp/asar_out/out/main/index.js` 与 Resources） |
|---|---|
| 自动更新 | `import electronUpdater from "electron-updater"; const { autoUpdater } = electronUpdater;` + `Resources/app-update.yml`：`provider: generic`、`url: https://dshdesktop.com/updates/latest/`、`updaterCacheDirName: dsh-desktop-updater`；有 `checkForUpdates`/feed 校验/跳过版本/回滚流程 |
| 安全模式 | `const SAFE_MODE_PROFILE = "desktop-safe-mode";`、`const SAFE_MODE_BUNDLES = ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"];`、`ensureSafeModeProfile()` 写入 `profiles/desktop-safe-mode/package.json` 且 `cordis.patch.yml` 为空补丁；`Resources/safe-mode.html` 为对应页面 |
| 插件故障救援页 | `plugin-recovery.html`（35KB，`isPluginRecoveryPage` 判定）+ 自定义导航协议 `dsh-recovery://`，动作集 `{check-updates, auto-process, show-log, quit, restart, safe-mode, rollback}`；另有 `application-rollback.html`（应用回滚）、`web-import.html`（从网页版导入）、`splash.html` |
| 市场安装器 | `import { … } from "dsh-desktop-market-installer/market-registry"`；`dsh-desktop-market.patch.yml` 对 `dsh-market` 行 `inject: [desktopProfiles]`、`config.profile: web`、`allowRestart: false`；仅当 profile 启用 `dshmarket` 时应用 |
| 手机远程隧道 | `startCloudflareQuickTunnel`：`spawn(binaryPath, ["tunnel","--url", "http://127.0.0.1:"+port])`，正则 `https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com`；失败回退 `startPinggyTunnel`：`ssh`（`PINGGY_HOST = "free.pinggy.io"`、`PINGGY_USER = "dsh"`，正则匹配 `*.pinggy.link`/`*.pinggy.online`）。cloudflared 二进制自带 sha256 清单并按平台下载缓存 |
| 移动端窗口 | `mobileWindow = new BrowserWindow({ width: 560, height: 720, title: … "Connect Mobile Device", parent: mainWindow, sandbox: true … })`，加载 `mobileBridge.createDesktopUrl()` |
| **托盘** | `function ensureTray() { if (process.platform !== "win32" || tray) return; … }` → **托盘只在 Windows 创建，macOS 没有**。若图上画了 macOS 菜单栏图标，属于画错 |

---

## 四、无法核实 / 限制（不猜）

1. **实时 `window.__DSH_BOOT__` 注入数量**：运行中的 GUI `http://127.0.0.1:43129` 对 `/api/desktop/boot` 返回 `401 dsh web authentication required`，本会话拿不到启动 token/cookie，因此只核验到"静态元数据 95 个包带 dsh.client / 上游 87"这一层，未读到运行实例真实注入清单。
2. **"console 里给出约 87"的原始输出**：无法定位 Lead 当时的 console 上下文；但 87 可由包元数据精确复现（仅 `@deepseek-ai` 口径）。
3. **运行实例最终生效插件条数**：按 patch 文件静态装配为 194（base+web+4 preset）/203（含桌面补丁 9 条），未与运行中 Loader 的实际行数逐一核对。
4. **托盘的 macOS 实机表现**：仅代码判定（win32 分支），未在 GUI 里做交互验证（遵守"不碰用户前台 App"）。
5. 卸载器/GPU 回退/更新下载等旁支功能只看到代码与配置，未做端到端触发验证。

---

## 五、面向完全不懂代码的人：最容易画错的 8 件事

1. **窗口里的页面不是"从网上下载的网页"**，而是打包在应用里的静态前端；窗口先打开一个本地外壳页（`dsh-desktop://harness/`），引擎起来后才把内容接上。别画成"打开 127.0.0.1 网页"。
2. **`127.0.0.1:43129` 是"引擎（后端）"的门牌号，不是"页面来源"**。页面由本地外壳提供，数据请求再从这个门牌号进出。图上最好把"页面来源"和"数据通道"画成两件事。
3. **端口不是随机的**：默认固定 `43129`，被占用才临时换；也绝不是外网地址。
4. **桌面补丁是最后一层、权限最高**（排在用户自己的 `cordis.patch.yml` 之后），不是倒数第二层。"安全模式补丁"与"市场补丁"不是另两层：前者在安全模式下替换正常补丁，后者只在装了 `dshmarket` 时追加。
5. **"安全模式"不是一个小开关**，而是一个独立 profile（`desktop-safe-mode`），只装 `dsh-base + dsh-web-app`，不加载任何第三方插件、不读用户补丁。
6. **87 只是"上游包"的数量**；加上桌面自带的 8 个"浏览器半边"包是 **95**。同理 `dsh.bundle` 上游 22、含桌面自带 3 个是 **25**。图里要么标口径，要么用总数。
7. **界面插件是"半个包"**：同一个 npm 包，一半跑在 Node（宿主），一半跑在浏览器（React）；别画成两个独立产品。
8. **托盘只在 Windows 存在**；macOS 上没有菜单栏托盘。"约 200 个插件"是静态装配行数（约 194–203），不等于运行中的进程数或线程数。

---

## 六、复现命令

```bash
# 1) 权威文件树统计（不依赖解包目录，直接读 asar 头）
python3 /tmp/verify_asar.py     # 顶层 package.json 703、@deepseek-ai 341、dsh-family 等
python3 /tmp/count350.py        # 350 的推导：341 目录 + 11 非 scoped dsh-*
python3 /tmp/lists.py           # dsh.client 95 / dsh.bundle 25 / client-ui 65 / dsh-tool-* 27
python3 /tmp/compose.py         # 分层装配条目：base 97 + web 93 + 4 preset = 194；+桌面 9 = 203

# 2) C1 关键字符串
grep -o 'buildNodeArguments\|buildHarnessArguments\|--expose-internals\|--no-open\|HARNESS_SHELL_URL\|desktop-host-sources' /tmp/asar_out/out/main/index.js | sort | uniq -c
grep -a 'local Harness shell prepared\|Harness announced its endpoint\|\[desktop\] endpoint' ~/Library/Logs/DSH\ Desktop/harness.log | tail -5

# 3) C2 实机
cat ~/Library/Application\ Support/dsh-desktop/harness/profiles/web/package.json

# 4) C3 顺序（源码级）
grep -n 'readProfilePatches\|readBundlePatches\|overlays' /tmp/asar_out/node_modules/@deepseek-ai/dsh-app-boot/lib/index.js | head
grep -n 'PROFILE_TEMPLATES' /tmp/asar_out/node_modules/@deepseek-ai/dsh-official-bundles/lib/index.js

# 5) C8/C10 桌面补丁与救援页
grep -nE 'id: ' "/Applications/DSH Desktop.app/Contents/Resources/dsh-desktop.patch.yml"
ls "/Applications/DSH Desktop.app/Contents/Resources/" | grep -E 'html|patch|app-update'
```

---

## 七、给 Lead 的落地建议（只改图/文字，不改事实）

1. C1 文字改为："主进程用固定本地端口启动 Harness 子进程（macOS 为 Electron utilityProcess）；窗口加载本地 `dsh-desktop://harness/` 外壳，外壳反代到 `127.0.0.1:43129` 后端；打印行只用来取 token。"
2. C3 顺序改为："dsh-base → dsh-web-app(+4 preset) → 用户装的 bundle → `profiles/web/cordis.patch.yml` → 桌面补丁（`--patch`，最后落笔，优先级最高）"（与 `03-assembly.mmd` 现有画法一致）。
3. C4 把 "87 个双面包" 标注为"上游 87 / 含桌面自带 95"；connection 职责去掉 SSE，改"HTTP POST RPC + Fetch 路由 + `/api` 桥 + 认证"；实时流标到 API Gateway 的 `/api/remote.mux` WebSocket。
4. C5 把"顶层包 350"改为"DSH 相关包 350（另有普通 npm 依赖，顶层共 703 个目录）"。
5. C9 把 office/ppt/image 从"可选 bundle"里拿出来，标"桌面自带、可开关（image 默认关闭）"。
6. 若图里有 macOS 托盘图标，删掉或在图注写"仅 Windows"。
