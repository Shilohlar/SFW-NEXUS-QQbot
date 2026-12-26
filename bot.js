import { pathToFileURL } from 'node:url'
import { QQBot } from '@tencent-connect/qqbot-nodejs'
import { query } from './query.js'
import { card, closeCards } from './card.js'
import { groupGate } from './group.js'

let rendering = 0
export async function reply(bot, msg, { ask = query, render = card, pictures = process.env.QQBOT_IMAGES === '1' } = {}) {
  const target = msg.replyTarget
  if (!target) return
  let lines
  try { lines = await ask(msg.content) }
  catch { lines = ['公开数据暂不可用，请稍后重试。'] }
  if (!lines) return
  // 只把本站的作品原图地址交给 QQ 发送图片，普通链接留在文本里，方便用户直接打开。
  const raw = lines[1]?.match(/^原图　(https:\/\/sfwnexus\.com\/api\/guide-image\?id=[1-9]\d{0,8})$/)
  if (pictures && raw) {
    try {
      await bot.sendImage(target, { url:raw[1] })
      return
    } catch {
      console.warn('一图流图片发送失败，改发作品链接。')
    }
  }
  // Keep links selectable on phones.
  const links = lines.some(line=>line.includes('https://'))
  if (pictures && !links && rendering < 2 && lines.length > 1) {
    rendering++
    try {
      const buffer = await render(lines)
      await bot.sendImage(target, { buffer })
      return
    } catch {
      console.warn('图片不可用，改发文字。')
    } finally { rendering-- }
  }
  const text = lines.join('\n')
  try {
    await bot.sendText(target, text.length > 1400 ? text.slice(0,1350)+'…\n请缩短查询范围，输入更完整的名称。' : text)
  } catch (error) {
    if(!links || !pictures || rendering>=2)throw error
    rendering++
    try { await bot.sendImage(target, { buffer: await render(lines) }) }
    finally { rendering-- }
  }
}

export function listen(bot, gate, options) {
  bot.on('message', async (_ctx, msg) => {
    try {
      const action = gate(msg)
      if (action === 'paired') await bot.sendText(msg.replyTarget, '测试群已接入 SFW NEXUS。发送 /帮助 查看指令。')
      if (action === 'query') await reply(bot, msg, options)
    } catch { console.error('处理群消息失败，请检查应用权限、配对状态和连接。') }
  })
}

async function start() {
  const { QQBOT_APP_ID:appId, QQBOT_APP_SECRET:appSecret } = process.env
  if (!appId || !appSecret) throw Error('Missing configuration')
  const bot = new QQBot({ appId, appSecret })
  const gate = groupGate({ appId, dir:process.env.QQBOT_STATE_DIR, openid:process.env.QQBOT_GROUP_OPENID })
  listen(bot, gate)
  bot.on('ready', () => console.log('QQ 网关已就绪'))
  bot.on('resumed', () => console.log('QQ 网关已恢复'))
  bot.on('error', () => console.error('QQ 网关连接异常'))
  const stop = async () => {
    await bot.stop()
    await closeCards()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  await bot.start()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start().catch(() => {
    console.error('启动失败，请检查应用凭据、测试群配置和网络连接。')
    process.exitCode = 1
  })
}
