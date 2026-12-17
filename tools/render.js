#!/usr/bin/env node
// 把 dsh-arch/*.mmd 渲染成 PNG（用系统 Chrome，不下载 Chromium）
// 首次使用：bash render.sh   （会自动在 .render/ 里装 mermaid + puppeteer-core）
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const archDir = process.env.ARCH_DIR ?? resolve(here, '..')
const outDir = join(archDir, 'img')
mkdirSync(outDir, { recursive: true })

const renderDir = join(archDir, '.render')
const require = createRequire(join(renderDir, 'noop.js'))
const puppeteer = require('puppeteer-core')

const CHROME = process.env.CHROME_PATH ??
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const mermaidJs = process.env.MERMAID_JS ??
  join(renderDir, 'node_modules', 'mermaid', 'dist', 'mermaid.min.js')
if (!existsSync(mermaidJs)) throw new Error(`找不到 mermaid.min.js：${mermaidJs}`)

const jobs = [
  ['00-overview.mmd', '01-一眼看懂.png'],
  ['architecture.mmd', '02-细节全景.png'],
  ['02-journey.mmd', '03-对话旅程.png'],
  ['03-assembly.mmd', '04-千层糕.png'],
  ['04-engine.mmd', '05-引擎分工.png'],
  ['05-repo.mmd', '06-安装结构.png'],
]

const browser = await puppeteer.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--disable-gpu'],
})
try {
  for (const [src, out] of jobs) {
    const text = readFileSync(join(archDir, src), 'utf8')
    const html = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:#fff}#out{padding:28px;display:inline-block}</style>
<script>window.addEventListener('load',async()=>{document.getElementById('src').textContent=${JSON.stringify(text)};mermaid.initialize({startOnLoad:false,theme:'neutral',themeVariables:{noteBkgColor:'#FFF8DC',noteBorderColor:'#A16207',noteTextColor:'#3F2A00',actorBkg:'#F4F6FA',actorBorder:'#475569'},fontFamily:'-apple-system,"PingFang SC","Microsoft YaHei",sans-serif',flowchart:{useMaxWidth:false,htmlLabels:true,wrappingWidth:260,nodeSpacing:30,rankSpacing:60,fontSize:15},sequence:{useMaxWidth:false}});await mermaid.run({querySelector:'.mermaid'});window.__done=true})</script>
<script src="${pathToFileURL(mermaidJs).href}"></script></head>
<body><div id="out"><pre class="mermaid" id="src"></pre></div></body></html>`
    const htmlPath = join(renderDir, 'page.html')
    writeFileSync(htmlPath, html)
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.error('[pageerror]', e.message))
    await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 2 })
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' })
    await page.waitForFunction('window.__done === true', { timeout: 60000 })
    const size = await page.evaluate(() => {
      const r = document.querySelector('#out').getBoundingClientRect()
      return { w: Math.ceil(r.width), h: Math.ceil(r.height) }
    })
    await page.setViewport({ width: size.w, height: size.h, deviceScaleFactor: 2 })
    const el = await page.$('#out')
    await el.screenshot({ path: join(outDir, out) })
    console.log(`✓ ${out}  ${size.w}x${size.h}`)
    await page.close()
  }
} finally {
  await browser.close()
}
