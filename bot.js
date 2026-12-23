import { pathToFileURL } from 'node:url'
import { QQBot } from '@tencent-connect/qqbot-nodejs'
import { query } from './query.js'
import { card, closeCards } from './card.js'

let rendering = 0
export async function reply(bot, msg, { ask = query, render = card, pictures = process.env.QQBOT_IMAGES === '1' } = {}) {
  const target = msg.replyTarget
  if (!target) return
  let lines
  try { lines = await ask(msg.content) }
  catch { lines = ['公开数据暂不可用，请稍后重试。'] }
  if (!lines) return
  if (pictures && rendering < 2 && lines.length > 1) {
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
  await bot.sendText(target, text.length > 1400 ? text.slice(0,1350)+'…\n请缩短查询范围，输入更完整的名称。' : text)
}

async function start() {
  const { QQBOT_APP_ID:appId, QQBOT_APP_SECRET:appSecret } = process.env
  if (!appId || !appSecret) throw Error('Missing configuration')
  const bot = new QQBot({ appId, appSecret })
  bot.on('message', async (_ctx, msg) => {
    try { await reply(bot, msg) }
    catch { console.error('消息未能发出，请检查机器人权限和连接。') }
  })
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
    console.error('启动失败，请检查 QQBOT_APP_ID、QQBOT_APP_SECRET 和网络连接。')
    process.exitCode = 1
  })
}
