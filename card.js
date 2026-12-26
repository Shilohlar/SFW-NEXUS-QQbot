import { chromium } from 'playwright-core'

// 并发请求共享浏览器启动任务，每张卡片单独开页。启动失败后清空任务，让下一次查询重新尝试。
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
      header{background:radial-gradient(circle at 85% 90%,transparent 77px,#68d8f135 78px,transparent 79px,transparent 92px,#68d8f127 93px,transparent 94px),radial-gradient(ellipse at 83% 120%,#225881,transparent 70%),linear-gradient(112deg,#081225,#161932);color:white;padding:25px 30px 31px;margin-bottom:19px;position:relative;isolation:isolate}
      header:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(1px 1px at 20% 30%,#cef,transparent) 0 0/73px 99px,radial-gradient(1px 1px at 30% 50%,white,transparent) 0 0/57px 67px,radial-gradient(2px 2px at 74% 40%,#7defe0,transparent) 0 0/135px 108px;opacity:.6}
      header:after{content:"";position:absolute;left:30px;bottom:0;width:82px;height:6px;transform:skewX(-18deg);background:repeating-linear-gradient(90deg,#ffdc16 0 9px,transparent 9px 13px)}
      header>div{display:flex;align-items:center;justify-content:space-between}
      b{color:white;font:italic 900 18px Arial;letter-spacing:1px}
      b:before{content:"";display:inline-block;background:#ffdb39;width:7px;height:15px;transform:skew(-14deg);margin-right:10px}
      small{font:600 14px Arial;color:#b9d3e5;letter-spacing:2px}
      h1{font-size:32px;line-height:1.35;margin:17px 0 0;overflow-wrap:anywhere}
      p{margin:10px 20px 0;padding:16px 20px 17px 64px;position:relative;background:white;white-space:pre-wrap;overflow-wrap:anywhere;border-radius:10px;border:1px solid #d5e4eb;counter-increment:row}
      p:before{content:counter(row,decimal-leading-zero);position:absolute;left:15px;top:20px;display:grid;place-items:center;width:33px;height:27px;background:#103049;color:#85f1e2;font:800 16px Arial;border-radius:5px}
      p:first-line{font-weight:700}
      p:last-child{margin-bottom:21px}
      </style><article><header><div><b>SFW NEXUS</b><small>OUTPOST　/　01</small></div><h1></h1></header></article></html>`)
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
