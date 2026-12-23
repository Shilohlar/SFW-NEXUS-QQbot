import { pathToFileURL } from 'node:url'
import { publicTable, essence, refinement, battles } from './tools.js'

const base = 'https://sfwnexus.com'
const paths = { schedule: '/api/calendar', catalog: '/community/catalog.json', atlas: '/community/atlas.json',
  essence:'/essence/', gear:'/refinement/', feed:'/api/feed?scope=public' }
const cache = new Map()
export function load(key) {
  if (!Object.hasOwn(paths, key)) throw Error('Unknown source')
  const hit = cache.get(key)
  if (hit && hit.until > Date.now()) return hit.value
  const value = fetch(base + paths[key], { signal: AbortSignal.timeout(12000), redirect: 'error' })
    .then(async r => {
      if (!r.ok) throw Error('Source unavailable')
      if (key==='essence' || key==='gear') return publicTable(await r.text(),key==='gear'?'GEAR':'DATA')
      return r.json()
    }).catch(err => { cache.delete(key); throw err })
  cache.set(key, { value, until: Date.now() + (['schedule','feed'].includes(key) ? 60000 : 3600000) })
  return value
}

const time = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
})
const date = t => t == null ? '待公布' : time.format(t)
const help = ['终末地查询帮助', '/活动　/即将结束　/卡池', '/版本日历　/活动 关键词', '/干员 大潘　/武器 宏愿',
  '/基质 寒夜幽影 聚合工业', '/反查 敏捷提升 攻击提升 迸发', '/精锻 险关装甲　/查轴 大潘', '翻页示例　/版本日历 第2页']
const commands = /^[/／](帮助|日历|版本日历|当期活动|活动|卡池|即将结束|干员|武器|基质|反查|精锻|查轴)(?:\s+(.+?))?$/u

function paginate(title, rows, page, cmd) {
  if (!rows.length) return [title, '暂无符合条件的记录']
  const pages = Math.ceil(rows.length / 6)
  const n = Math.min(pages, Math.max(1, page))
  return [title + (pages > 1 ? '　'+n+'/'+pages : ''), ...rows.slice((n-1)*6, n*6),
    ...(n < pages ? ['下一页　'+cmd+' 第'+(n+1)+'页'] : [])]
}

async function lookup(kind, key, page, cmd, source) {
  if (!key) return ['请输入名称', kind === '干员' ? '/干员 大潘' : '/武器 宏愿']
  const isOp = kind === '干员'
  const [catalog, atlas] = await Promise.all([source('catalog'), source('atlas')])
  const all = Object.entries(isOp ? catalog.chars : catalog.weapons)
  const matches = all.filter(([, v]) => v.name.toLowerCase().includes(key.toLowerCase()))
  const exact = matches.find(([, v]) => v.name.toLowerCase() === key.toLowerCase())
  if (!exact && matches.length !== 1) return paginate(kind+'查询', matches.map(([, v]) => v.name+' · '+v.type), page, cmd)
  const [id, item] = exact || matches[0]
  const info = atlas[id] || {}
  const title = item.name + '　' + '★'.repeat(item.stars || info.stars || 0)
  if (isOp) return [title, [info.job, info.element, item.type].filter(Boolean).join(' · '),
    ...(info.main ? ['主能力 '+info.main+'　副能力 '+info.sub] : []),
    ...item.skills.map((s,i) => ['普攻','战技','连携技','终结技'][i]+'　'+s)]
  return [title, item.type, ...(info.attack ? ['满级基础攻击力 '+info.attack] : []),
    ...(info.attrs || item.labels).map((attr,i) => '词条 '+(i+1)+'　'+attr)]
}

function describe(e, now) {
  const cuts = [['结束',e.end],['兑换截止',e.exchangeEnd],['领奖截止',e.rewardEnd]]
    .filter(([,t]) => t != null && t > now).sort((a,b) => a[1]-b[1])
  if (e.start == null) return { state:'待公布' }
  if (e.start > now) return { state:'将开启', at:e.start }
  if (e.point || e.permanent || !cuts.length && e.end != null) return { state:e.permanent?'常驻':'已结束' }
  const state = e.end == null || e.end > now ? '进行中' : e.exchangeEnd > now ? '仅可兑换' : '仅可领奖'
  return { state, active:true, at:cuts[0]?.[1], action:cuts[0]?.[0] }
}
function schedule(data, kind, key, page, cmd, now) {
  const version = data.versions.find(v => v.start <= now && now < v.end)
  const calendar = ['日历','版本日历'].includes(kind)
  const soon = kind === '即将结束'
  if (!version) return ['版本日历', '当前版本日程尚未更新，请以游戏公告为准。']
  const items = data.events.filter(e => e.version === version.id ||
    (!e.permanent && e.start != null && e.start < version.end &&
      Math.max(e.end ?? 0,e.exchangeEnd ?? 0,e.rewardEnd ?? 0) > version.start))
    .filter(e => kind !== '卡池' || ['角色寻访','武库申领'].includes(e.type))
    .filter(e => [e.title,e.up,e.type].join(' ').toLowerCase().includes(key.toLowerCase()))
    .map(e => ({ ...e, ...describe(e,now) }))
    .filter(e => soon ? e.active && e.at <= now + 48*3600000 : calendar || key || e.active || e.state === '将开启')
    .sort((a,b) => calendar ? (a.start ?? Infinity)-(b.start ?? Infinity) :
      Number(!!b.active)-Number(!!a.active) || (a.at ?? Infinity)-(b.at ?? Infinity))
  const rows = items.map(e => {
    const title = e.title + (e.up && !e.title.includes(e.up) ? ' · '+e.up : '')
    const dates = calendar || key ? date(e.start)+(e.end?' — '+date(e.end):'') :
      e.at ? date(e.at)+' '+(e.action || '开放') : '截止时间待公布'
    const extra = key ? [e.exchangeEnd && '兑换至 '+date(e.exchangeEnd), e.rewardEnd && '领奖至 '+date(e.rewardEnd),
      e.description?.slice(0,160), e.url].filter(Boolean).join('\n') : ''
    return [title, e.state+' · '+(e.estimated?'暂定 ':'')+dates, extra].filter(Boolean).join('\n')
  })
  const header = (soon?'48 小时内截止':kind)+' · '+version.name
  return [...paginate(header, rows, page, cmd), '北京时间 · '+(data.stale?'缓存数据，待核对':'更新于 '+date(data.updated))]
}

export async function query(message, source = load, now = Date.now()) {
  const text = String(message ?? '').trim().replace(/^<@!?\d+>\s*/, '')
  if (text.length > 80) return null
  const match = commands.exec(text)
  if (!match) return null
  const kind = match[1]
  if (kind === '帮助') return help
  const parts = (match[2] || '').match(/^(.*?)(?:\s*第(\d{1,3})页)?$/)
  const key = parts[1].trim()
  const page = Number(parts[2] || 1)
  const cmd = '/'+kind+(key?' '+key:'')
  if (kind==='基质'||kind==='反查') return paginate(...essence(await source('essence'),key,kind==='反查'),page,cmd)
  if (kind==='精锻') return paginate(...refinement(await source('gear'),key),page,cmd)
  if (kind==='查轴') return paginate(...battles(await source('feed'),key),page,cmd)
  if (kind === '干员' || kind === '武器') return lookup(kind, key, page, cmd, source)
  return schedule(await source('schedule'), kind, key, page, cmd, now)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const answer = await query(process.argv.slice(2).join(' ') || '/帮助')
    console.log((answer || help).join('\n'))
  } catch {
    console.error('公开数据暂时不可用，请稍后重试。')
    process.exitCode = 1
  }
}
