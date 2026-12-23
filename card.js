import { chromium } from 'playwright-core'

let instance
export async function closeCards() {
  const browser = await instance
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
      body{margin:0;color:#22272a;font:23px/1.48 "Microsoft YaHei","Noto Sans CJK SC",sans-serif}
      article{background:#f1f2ee;border-top:8px solid #ffd015;padding-bottom:18px}
      header{background:#202426;color:white;padding:24px 28px}
      b{color:#ffd015;font:bold 18px Arial;letter-spacing:2px}
      h1{font-size:30px;margin:10px 0 0}
      p{margin:12px 18px 0;padding:14px 18px;background:white;white-space:pre-wrap;overflow-wrap:anywhere;border-left:5px solid #ffcf16}
      p:first-line{font-weight:bold}
      </style><article><header><b>///　SFW NEXUS</b><h1></h1></header></article></html>`)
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
