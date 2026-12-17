#!/usr/bin/env bash
# 把 dsh-arch/*.mmd 重新渲染成 img/*.png
# 依赖：Node ≥ 18、系统安装 Google Chrome（不下载 Chromium）
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p .render
if [ ! -d .render/node_modules/mermaid ] || [ ! -d .render/node_modules/puppeteer-core ]; then
  echo "首次运行：安装 mermaid + puppeteer-core 到 .render/ …"
  ( cd .render && npm i --no-audit --no-fund mermaid puppeteer-core )
fi

node tools/render.js
echo "完成：img/*.png"
