# DSH Desktop 架构图

用 Mermaid 画的 DeepSeek Harness Desktop 架构图集：桌面壳、引擎、React 界面、启动流程和仓库结构。

主文档：[DSH-Desktop-架构图.md](DSH-Desktop-架构图.md)

## 目录

- `*.mmd` — Mermaid 源文件（`00-overview`、`02-journey`、`03-assembly`、`04-engine`、`05-repo` 等）
- `img/` — 渲染后的 PNG
- `tools/render.js` — 渲染脚本
- `render.sh` — 一键重新渲染
- `verification.md` — 静态核验记录

## 重新渲染

需要 Node ≥ 18 和系统安装的 Google Chrome（不下载 Chromium）：

```bash
./render.sh
```

> 说明：架构图基于当时已安装应用的 `app.asar` 静态解析与本机运行目录整理，具体版本和核验记录见主文档与 `verification.md`。

## 许可

MIT（见 [LICENSE](LICENSE)）。
