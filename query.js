import { pathToFileURL } from 'node:url'
import { publicTable, essence, refinement, community, trends, workNumber } from './tools.js'
import { dex, fuzzy } from './dex.js'
import { equipment, enemy, stamina } from './field.js'

const base = 'https://sfwnexus.com'
const paths = { schedule: '/api/calendar', catalog: '/community/catalog.json', atlas: '/community/atlas.json',
  extras:'/community/guide-gear.json', essence:'/essence/', gear:'/refinement/', feed:'/api/feed?scope=public' }
const cache = new Map()
async function request(path) {
  for(let attempt=0;attempt<2;attempt++){
    try {
      const response=await fetch(base+path,{signal:AbortSignal.timeout(12000),redirect:'error'})
      if(response.status>=500)throw Error('Website unavailable')
      return response
    }catch(e){if(attempt)throw e}
  }
}
// 作品详情按 ID 即时读取，避免沿用撤回前的数据。公共表缓存请求本身，让同时到达的查询共用一次下载。
export function load(key,id) {
  if(key==='work'&&Number.isSafeInteger(id)&&id>0&&id<=999999999){
    return request('/api/work?id='+id).then(r=>r.ok?r.json():null)
  }
  if (!Object.hasOwn(paths, key)) throw Error('Unknown source')
  const hit = cache.get(key)
  if (hit && hit.until > Date.now()) return hit.value
  const value = request(paths[key]).then(async r => {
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
const help = ['终末地 · 空间站指令帮助',
  '版本日程\n/今日　/活动　/即将结束　/卡池　/版本日历　/公告\n/高难　/理智 143/360',
  '干员档案\n/干员 大潘　/天赋 小刻　/后勤 佩丽卡\n/技能 诀 意 连携 专3　/潜能 小刻 3　/关键等级 诀',
  '武器与装备\n/专武 洁尔佩塔　/武器 寒夜幽影 4 5 3 0潜\n/装备 长息 护甲　/套装 拓荒　/精锻 险关装甲',
  '基质规划\n/基质 寒夜幽影 聚合工业\n/反查 敏捷提升 攻击提升 迸发',
  '排轴与跟练\n/敌人 天鼓　/配队 小刻　/查轴 中潜　/一图流 低潜\n/跟练 14　/配装 14　/步骤 14 第2页',
  '社区与基建\n/干员统计　/配装统计 小刻　/蓝图 武陵\n/练度　/导航　/版本日历 第2页']
const commands = /^[/／](帮助|菜单|导航|练度|森空岛绑定|日历|版本日历|当期活动|活动|卡池|即将结束|公告|今日|高难|高难关卡|理智|干员|武器|专武|潜能|技能|关键等级|天赋|后勤|装备|套组|套装|敌人|基质|反查|精锻|查轴|一图流|跟练|配队|步骤|配装|配装统计|干员统计|蓝图)(?:\s+(.+?))?$/u
const navigation=['SFW NEXUS · 站内导航',
  '日历与图鉴　'+base+'/community/calendar.html',
  '战斗排轴　'+base+'/community/#editor',
  '制作一图流　'+base+'/community/guide.html',
  '基质刷取　'+base+'/essence/','精锻规划　'+base+'/refinement/',
  '公共交流区　'+base+'/community/#feed',
  '基建蓝图库　'+base+'/community/#base',
  '工业仿真　https://www.sfwnexus.com/factory/']

function paginate(title, rows, page, cmd) {
  if (!rows.length) return [title, '暂无符合条件的记录']
  const pages = Math.ceil(rows.length / 6)
  const n = Math.min(pages, Math.max(1, page))
  return [title + (pages > 1 ? '　'+n+'/'+pages : ''), ...rows.slice((n-1)*6, n*6),
    ...(n < pages ? ['下一页　'+cmd+' 第'+(n+1)+'页'] : [])]
}

function notices(data,key,page,cmd){
  const news=data.official
  const rows=(news?.notices||[]).filter(n=>fuzzy(n.title,key)).map(n=>
    date(n.published)+'　'+n.title+(/^https:\/\/endfield\.hypergryph\.com\/news\/\d+$/.test(n.url)?'\n'+n.url:''))
  return paginate('国服公告'+(news?.stale?' · 缓存':''),rows,page,cmd)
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
    .filter(e => !kind.startsWith('高难') || e.type==='高难挑战'||/战争回响|影拓丰碑/.test(e.title))
    .filter(e => fuzzy([e.title,e.up,e.type].join(' '),key))
    .map(e => ({ ...e, ...describe(e,now) }))
    .filter(e => soon ? e.active && e.at <= now + 48*3600000 :
      calendar || kind==='今日' || key || e.active || e.state === '将开启' || kind.startsWith('高难')&&e.permanent)
    .sort((a,b) => calendar ? (a.start ?? Infinity)-(b.start ?? Infinity) :
      Number(!!b.active)-Number(!!a.active) || (a.at ?? Infinity)-(b.at ?? Infinity))
  if(kind==='今日'){
    const day=t=>Math.floor((t+8*3600000)/86400000)
    const rows=items.flatMap(e=>[['开启',e.start],['结束',e.end],['兑换截止',e.exchangeEnd],['领奖截止',e.rewardEnd]]
      .filter(([,t])=>t!=null&&day(t)===day(now))
      .map(([label,t])=>({t,line:date(t)+' '+label+'　'+e.title+(e.estimated?'（暂定）':'')})))
      .sort((a,b)=>a.t-b.t).map(r=>r.line)
    if(!rows.length){
      rows.push('今天没有新增或截止的日程。')
      const next=items.filter(e=>e.at>now&&day(e.at)>day(now)).sort((a,b)=>a.at-b.at)[0]
      if(next)rows.push('下次变动　'+date(next.at)+' '+(next.action||'开启')+'\n'+next.title+(next.estimated?'（暂定）':''))
    }
    return [...paginate('今日节点 · '+version.name,rows,page,cmd),'北京时间'+(data.stale?' · 缓存':'')+'　/活动 查看进行中活动']
  }
  const rows = items.map(e => {
    const title = e.title + (e.up && !e.title.includes(e.up) ? ' · '+e.up : '')
    const dates = calendar || key || e.permanent ? date(e.start)+(e.end?' — '+date(e.end):'') :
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
  if (kind === '帮助'||kind==='菜单') return help
  if (kind==='导航')return navigation
  if (kind==='练度'||kind==='森空岛绑定')return ['私人练度库',base+'/community/#profile',
    '登录网站 → 森空岛 → 绑定账号或管理练度。仅在网站操作，请勿在群里发送验证码、登录凭据或角色卡。']
  const parts = (match[2] || '').match(/^(.*?)(?:\s*第(\d{1,3})页)?$/)
  const key = parts[1].trim()
  const page = Number(parts[2] || 1)
  const cmd = '/'+kind+(key?' '+key:'')
  if(kind==='理智')return stamina(key,now,date)
  if(kind==='敌人')return paginate(...enemy(await source('catalog'),key),page,cmd)
  if(['装备','套装','套组'].includes(kind))return paginate(...await equipment(kind,key,source),page,cmd)
  if(kind==='配队'||kind==='干员统计'||kind==='配装统计'||kind==='配装'&&!workNumber(key))
    return paginate(...await trends(kind,key,source),page,cmd)
  if (kind==='基质'||kind==='反查') return paginate(...essence(await source('essence'),key,kind==='反查'),page,cmd)
  if (kind==='精锻') return paginate(...refinement(await source('gear'),key),page,cmd)
  if (['查轴','一图流','跟练','步骤','配装','蓝图'].includes(kind)) return paginate(...await community(kind,key,source),page,cmd)
  if (['干员','武器','技能','潜能','专武','关键等级','天赋','后勤'].includes(kind)) return paginate(...await dex(kind,key,source),page,cmd)
  if (kind==='公告') return notices(await source('schedule'),key,page,cmd)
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
