import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

function read(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
}

// The numeric QQ group number is only an operator-facing hint, never an OpenID.
export function createPairing(dir, appId, now = Date.now()) {
  if (!appId) throw Error('Missing appId')
  mkdirSync(dir, { recursive:true, mode:0o700 })
  if (read(join(dir,'group.json'))) throw Error('Group already linked')
  const code = randomBytes(12).toString('hex')
  writeFileSync(join(dir,'pending.json'), JSON.stringify({ appId, code, expires:now+900000 }), { mode:0o600 })
  return code
}

export function groupGate({ dir, appId, openid, clock = Date.now }) {
  if (!appId || (!dir && !openid)) throw Error('Missing test group configuration')
  const seen = new Map()
  const file = dir && join(dir,'group.json')
  const pending = dir && join(dir,'pending.json')
  let active = openid ? { appId, id:openid } : read(file)
  let budget = 0, refreshAt = 0
  return function accept(msg) {
    const t = msg.replyTarget
    if (msg.kind !== 'group' || msg.author?.isBot || msg.senderIsBot ||
        !msg.groupOpenid || !msg.messageId || t?.scope !== 'group' ||
        t.targetId !== msg.groupOpenid || t.msgId !== msg.messageId) return
    const now = clock()
    const text = String(msg.content || '').trim().replace(/^<@!?\d+>\s*/, '')
    if (!active) {
      const match = /^[/／]接入\s+([0-9a-f]{24})$/.exec(text)
      if (!match) return
      const job = read(pending)
      if (!job || job.appId !== appId || !(job.expires > now) || job.code !== match[1]) return
      const group = { appId, id:t.targetId }
      writeFileSync(file, JSON.stringify(group), { mode:0o600, flag:'wx' })
      active = group
      unlinkSync(pending)
      return 'paired'
    }
    if (active.appId !== appId || t.targetId !== active.id || !/^[/／]/.test(text) || /^[/／]接入/.test(text)) return
    // 先按消息 ID 去重，避免平台重投同一条消息时重复占用回复额度。
    for (const [id, expires] of seen) if (expires <= now) seen.delete(id)
    if (seen.has(t.msgId)) return
    if (now >= refreshAt) { budget = 10; refreshAt = now + 10000 }
    if (budget === 0) return
    budget--
    seen.set(t.msgId, now + 300000)
    return 'query'
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== 'pair' || !process.env.QQBOT_STATE_DIR || process.env.QQBOT_GROUP_OPENID) {
    console.error('先配置配对目录和应用信息，指定群 OpenID 时无需配对。')
    process.exitCode = 1
  } else {
    try {
      const code = createPairing(process.env.QQBOT_STATE_DIR, process.env.QQBOT_APP_ID)
      console.log('仅在指定测试群中 @机器人 并发送以下指令，15 分钟内首次使用有效。请勿转发。')
      console.log('/接入 '+code)
    } catch {
      console.error('未生成新口令，请检查是否已经绑定群、应用配置或目录权限。')
      process.exitCode = 1
    }
  }
}
