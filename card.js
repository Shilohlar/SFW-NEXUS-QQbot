import { chromium } from 'playwright-core'

let instance
export async function closeCards() {
  const browser = await instance
  instance = undefined
  if (browser) await browser.close()
}

export async function card(lines) {
  instance ??= chromium.launch({
    ...(process.env.QQBOT_BROWSER_PATH ? { executablePath:process.env.QQBOT_BROWSER_PATH } :
      { channel: process.env.QQBOT_BROWSER || 'msedge' }),
    headless: true, timeout: 8000
  }).catch(error => { instance = undefined; throw error })
  const browser = await instance
  if (!browser.isConnected()) { instance = undefined; throw Error('Browser disconnected') }
  const page = await browser.newPage({ viewport: { width: 680, height: 700 }, deviceScaleFactor: 1.25, offline: true })
  try {
    await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
      <style>
      *{box-sizing:border-box}
      body{margin:0;color:#132a40;font:23px/1.52 "Microsoft YaHei","Noto Sans CJK SC",sans-serif}
      article{background:#eaf2f6;padding-bottom:1px}
      header{background:radial-gradient(circle at 86% -40%,transparent 156px,#ffffff19 157px,transparent 159px,transparent 190px,#ffffff13 191px,transparent 193px),linear-gradient(112deg,#0c1b32,#105167);color:white;padding:25px 30px 31px;margin-bottom:19px}
      header>div{display:flex;align-items:center;justify-content:space-between}
      b{color:#75efdd;font:900 17px Arial;letter-spacing:2px}
      b:before{content:"";display:inline-block;background:#ffdb39;width:7px;height:15px;transform:skew(-14deg);margin-right:10px}
      small{font:600 14px Arial;color:#b9d3e5;letter-spacing:2px}
      h1{font-size:32px;line-height:1.35;margin:17px 0 0;overflow-wrap:anywhere}
      p{margin:10px 20px 0;padding:16px 20px 17px 64px;position:relative;background:white;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:10px;border:1px solid #d5e4eb;counter-increment:row}
      p:before{content:counter(row,decimal-leading-zero);position:absolute;left:15px;top:20px;display:grid;place-items:center;width:33px;height:27px;background:#103049;color:#85f1e2;font:800 16px Arial;border-radius:5px}
      p:first-line{font-weight:700}
      p:last-child{margin-bottom:21px}
      </style><article><header><div><b>SFW NEXUS</b><small>ENDFIELD　/　QQ BOT</small></div><h1></h1></header></article></html>`)
    await page.evaluate(([title, ...rows]) => {
      document.querySelector('h1').textContent = title
      for (const text of rows) {
        const el = document.createElement('p')
        el.textContent = text
        document.querySelector('article').append(el)
      }
    }, lines)
    return await page.locator('article').screenshot({ type:'png', timeout:5000 })
  } finally { await page.close() }
}
