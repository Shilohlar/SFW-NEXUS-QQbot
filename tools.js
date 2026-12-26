import { fold, fuzzy, operatorKey } from './dex.js'
// Only parse the public JSON literals. Never execute scripts returned by the website.
export function publicTable(html, name) {
  const line = html.split('\n').find(row => row.startsWith('const '+name+'='))
  if (!line) throw Error('Data source format changed')
  return JSON.parse(line.slice(line.indexOf('=')+1).trim().replace(/;$/, ''))
}

const split = text => text.split(/[\s,，、]+/u).filter(Boolean)
const slotName = ['基础','附加','技能']

export function essence({ gems, U, sites }, key, reverse) {
  const parts = [...new Set(split(key))]
  const all = Object.entries(gems).map(([id,v]) => ({...v,name:U[id].name}))
  if (reverse) {
    if (parts.length < 1 || parts.length > 3) return ['基质反查示例',['/反查 敏捷提升 攻击提升 迸发']]
    const found = all.filter(w => parts.every(term => w.attrs.includes(term)))
    return ['基质反查 · '+found.length+' 把', found.map(w => w.name+'　'+w.attrs.join(' / '))]
  }
  if (parts.length < 1 || parts.length > 8) return ['共刷查询支持 1 至 8 把武器',['/基质 寒夜幽影 聚合工业']]
  const weapons = parts.map(name => all.find(w => w.name.toLowerCase() === name.toLowerCase()))
  if (weapons.includes(undefined)) return ['未找到武器，请使用图鉴全名',parts.filter((_,i)=>!weapons[i])]
  const plans = []
  for (const site of sites) {
    const pool = site.pools
    const available = weapons.filter(w => w.attrs.every((attr,i)=>pool[i].includes(attr)))
    const options = []
    for (const slot of [1,2]) {
      for (const lock of new Set(available.map(w=>w.attrs[slot]))) {
        const same = available.filter(w => w.attrs[slot] === lock)
        for (const a of pool[0]) for (const b of pool[0]) for (const c of pool[0]) {
          if (!(a < b && b < c)) continue
          const bases = [a,b,c]
          const hits = same.filter(w=>bases.includes(w.attrs[0]))
          if (!hits.length) continue
          if (options.some(o=>o.hits.length===hits.length && o.hits.every(w=>hits.includes(w)))) continue
          options.push({ hits, bases, slot, lock, site:site.name })
        }
      }
    }
    plans.push(...options.filter(o=>!options.some(p=>o.hits.length<p.hits.length && o.hits.every(w=>p.hits.includes(w)))))
  }
  plans.sort((a,b)=>b.hits.length-a.hits.length)
  const missing = weapons.filter(w=>!plans.some(p=>p.hits.includes(w)))
  return ['基质刷取 · 同刷优先', [
    ...(missing.length ? ['暂无匹配地点　'+missing.map(w=>w.name).join('、')] : []),
    ...plans.map(p=>p.site+' · '+p.hits.length+' 把\n'+p.hits.map(w=>w.name).join('、')+
      '\n'+p.bases.join(' / ')+'\n锁定'+slotName[p.slot]+' · '+p.lock)
  ]]
}

export function refinement(table, text) {
  const all = Object.values(table)
  const target = all.find(g=>g.name===text)
  if (!text) return ['精锻查询示例',['/精锻 险关装甲']]
  if (!target) return ['选择装备全名',all.filter(g=>fuzzy(g.name,text)).map(g=>g.name+' · '+g.type)]
  const rows = target.slots.map(stat=>{
    const candidates = all.filter(g=>g.type===target.type).flatMap(g=>{
      const s = g.slots.find(v=>v.key===stat.key && v.unit===stat.unit)
      return s && s.v[0]>=stat.v[0] ? [{name:g.name,value:s.v[0]}] : []
    }).sort((a,b)=>b.value-a.value)
    const val = n => Number(n.toFixed(4))+stat.unit
    return stat.name+'　'+val(stat.v[0])+' → '+val(stat.v.at(-1))+
      '\n可用耗材　'+candidates.slice(0,3).map(x=>x.name+' +'+val(x.value)).join('、')
  })
  return [target.name+' · 精锻',rows]
}

const bands={low:'低潜 0–1',mid:'中潜 2–3',high:'高潜 4–5',full:'全满潜',any:'通用轴'}
const site='https://sfwnexus.com/community/#work/'
const clean=s=>String(s||'').replace(/[\s\p{Cf}]+/gu,' ').slice(0,60)
export function workNumber(key){
  return /^#?[1-9]\d{0,8}$/.test(key)?Number(key.replace('#','')):null
}
function eligible(w,kind){
  return w?.status==='approved'&&!w.retracted&&w.kind===kind&&Number.isSafeInteger(w.id)&&w.id>0
}
const tracks={axis:'技能顺序',cold:'冷启动',hot:'热启动',loop:'简单循环'}
function steps(p,track,catalog,title){
  const data=p?.practice
  const name=i=>catalog.chars[data.team[i]]?.name||'未知干员'
  if(data?.tracks&&(!p.axis||track)){
    const choices=Object.keys(tracks).filter(k=>data.tracks[k])
    const k=track?choices.find(k=>tracks[k].includes(track.replace(/轴$/,''))):choices[0]
    if(!k)return [title,['可选分段　'+choices.map(k=>tracks[k]).join(' / ')]]
    const part=data.tracks[k]
    const labels=['普攻','战技','连携技','终结技','重击','射箭']
    return [title+' · '+tracks[k],[...part.steps.map(a=>typeof a==='string'?'◇ '+clean(a):
      name(a[0])+' · '+labels[a[1]]+(a[2]>1?' ×'+a[2]:'')),...(part.tip?['提示　'+clean(part.tip)]:[])]]
  }
  const axis=p?.axis??p
  if(!axis?.actions?.length||track)return [title,['没有对应的步骤，请用 /跟练 查看作品。']]
  const labels=['普攻','战技','连携技','终结技','处决攻击','主控切换','闪避','跳跃','下落攻击','自定义']
  return [title+' · '+axis.actions.length+' 步',axis.actions.map((a,i)=>{
    let note=String(a.note||''),move=a.kind===0&&a.hold?'重击':labels[a.kind]
    if(a.kind===0&&!a.hold&&note.startsWith('〔射箭〕')){move='射箭';note=note.slice(4)}
    if([1,2,3].includes(a.kind)&&/^〔[一二]段〕/.test(note)){move+=note.slice(1,3);note=note.slice(4)}
    const split=note.match(/^【([^】]+)】\s*/)
    if(split)note=note.slice(split[0].length)
    const op=catalog.chars[axis.team[a.member]?.char]?.name||'未知干员'
    return (split?'◇ '+clean(split[1])+'\n':'')+(i+1)+'. '+a.tick+'F　'+op+' · '+move+(note?'\n'+clean(note):'')
  })]
}

function build(p,catalog,extras,title){
  const axis=p?.axis??p
  const team=axis?.team??p?.practice?.team?.map((char,i)=>({char,...p.practice.loadouts?.[i]}))
  const rows=(team||[]).flatMap((m,i)=>{
    if(!m.char)return []
    const gear=(m.items??m.gear??[]).map(v=>v?.id??v).filter(Boolean)
    const level=n=>n?' Lv.'+n:'',pot=n=>n!=null?' '+n+'潜':''
    return [[(i+1)+'. '+(catalog.chars[m.char]?.name||'未知干员')+level(m.level)+pot(m.potential),
      m.weapon&&(catalog.weapons[m.weapon]?.name||'未知武器')+level(m.weaponLevel)+pot(m.weaponPotential),
      m.skills?.length&&'技能　'+m.skills.map(n=>n>9?'专'+(n-9):n).join(' / '),
      gear.map(id=>catalog.gear?.[id]?.name??extras.extra?.[id]?.name??'未知装备').join('、')
    ].filter(Boolean).join('\n')]
  })
  return [title+' · 队伍配装',rows.length?rows:['该作品未附编队数据。']]
}

// Bound the fan-out on a busy group. Retain only aggregate inputs, never comments or users.
const samples=new WeakMap()
async function sample(feed,source){
  const recent=feed.filter(w=>eligible(w,'battle')).slice(0,20)
  const key=recent.map(w=>w.id+':'+w.updated).join(',')
  const hit=samples.get(source)
  if(hit?.key===key&&hit.until>Date.now())return hit.value
  const value=(async()=>{
    const teams=[]
    for(let i=0;i<recent.length;i+=3){
      // 每批最多请求三份详情。个别作品撤回时仍可统计其余样本，整批失败则停止继续请求。
      const batch=await Promise.allSettled(recent.slice(i,i+3).map(async w=>{
        const d=await source('work',w.id)
        if(d?.id===w.id&&eligible(d,'battle')&&d.payload?.team?.length)
          return {id:w.id,members:d.payload.team.map(({char,potential,weapon,items})=>({char,potential,weapon,items}))}
      }))
      for(const r of batch)if(r.value)teams.push(r.value)
      if(batch.every(r=>r.status==='rejected'))break
    }
    if(recent.length&&!teams.length)throw Error('Sample unavailable')
    return teams
  })().catch(e=>{samples.delete(source);throw e})
  samples.set(source,{key,value,until:Date.now()+60000})
  return value
}
export async function trends(kind,key,source){
  const [feed,catalog,extras]=await Promise.all([source('feed'),source('catalog'),source('extras')])
  const teams=await sample(feed,source)
  if(!teams.length)return ['社区战斗轴',['暂无已审核战斗轴。']]
  const scope='最近 '+teams.length+' 条已收录战斗轴'
  if(kind==='配队'){
    const terms=split(key).map(operatorKey)
    const found=teams.filter(t=>terms.every(term=>t.members.some(m=>fuzzy(catalog.chars[m.char]?.name,term))))
    const rows=found.map(t=>{
      const names=t.members.map(m=>catalog.chars[m.char]?.name||'未知干员')
      const work=feed.find(w=>w.id===t.id)
      return '#'+t.id+' '+names.join(' / ')+'\n'+[bands[work.potentialBand],'/跟练 '+t.id,'/配装 '+t.id].filter(Boolean).join('　')
    })
    return [scope+' · 匹配 '+rows.length+' 条',rows]
  }
  const players=teams.flatMap(t=>t.members)
  const ids=[...new Set(players.map(m=>m.char))].filter(id=>catalog.chars[id])
  const term=operatorKey(key)
  const matches=ids.filter(id=>fuzzy(catalog.chars[id].name,term))
  const exact=matches.find(id=>fold(catalog.chars[id].name)===term)
  const chosen=exact?[exact]:matches
  const percent=(n,size)=>(n*100/size).toFixed(1)+'%'
  if(kind==='干员统计'){
    const rows=chosen.map(id=>{
      const selected=players.filter(m=>m.char===id)
      const pots=selected.map(m=>m.potential).filter(Number.isInteger)
      return {n:selected.length,name:catalog.chars[id].name,avg:pots.length?(pots.reduce((a,b)=>a+b,0)/pots.length).toFixed(2):'未标注'}
    }).sort((a,b)=>b.n-a.n)
    return [scope+' · 出场率',rows.map(r=>r.name+'　'+r.n+' 次 · '+percent(r.n,teams.length)+' · 平均潜能 '+r.avg)]
  }
  if(key&&chosen.length!==1)return ['请选择有出场记录的干员',chosen.map(id=>'/配装 '+catalog.chars[id].name)]
  const selected=key?players.filter(m=>m.char===chosen[0]):players
  const item=id=>catalog.gear?.[id]??extras.extra?.[id]
  function count(title,collect){
    const counts=new Map()
    // 按干员出场次数计数。同一套组装备多件时，该次出场只贡献一次。
    for(const m of selected)for(const label of new Set(collect(m).filter(Boolean)))counts.set(label,(counts.get(label)||0)+1)
    const rows=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5)
    return title+'\n'+(rows.map(([k,n])=>k+'　'+n+' 次 · '+percent(n,selected.length)).join('\n')||'暂无记录')
  }
  return [key?catalog.chars[chosen[0]].name+' · 配装统计':'全队配装统计',[
    scope+'，按 '+selected.length+' 个出场位统计，同一位置去重。',
    count('武器',m=>[catalog.weapons[m.weapon]?.name]),
    count('三件套',m=>{
      const sets=(m.items||[]).map(v=>item(v?.id)?.set).filter(s=>s&&s!=='独立装备')
      return sets.filter(s=>sets.filter(v=>v===s).length>=3)
    }),
    count('单件装备',m=>(m.items||[]).map(v=>item(v?.id)?.name))
  ]]
}
export function battles(feed,key,kind='battle'){
  const label=kind==='guide'?'一图流':'战斗轴'
  const id=workNumber(key)
  const list=feed.filter(w=>eligible(w,kind)&&(id?w.id===id:
    key.split(/\s+/u).every(k=>[w.title,w.category,w.description,bands[w.potentialBand],w.reach,w.ease].some(t=>fuzzy(t,k)))))
  return ['已收录'+label+' · '+list.length+' 条',list.map(w=>
    ['#'+w.id+' '+clean(w.title),bands[w.potentialBand],kind==='battle'?w.category:''].filter(Boolean).join(' · ')+'\n'+site+w.id)]
}
export async function community(kind,key,source){
  const [number,track]=kind==='步骤'?key.split(/\s+/,2):[key]
  const id=workNumber(number)
  if(['步骤','配装'].includes(kind)&&!id)return [kind+'用法',['/'+kind+' 14'+(kind==='步骤'?'　/步骤 15 冷启动':'')]]
  if(kind==='跟练'&&!id)return ['跟练用法',['先用 /查轴 或 /一图流 找到编号，再发 /跟练 14。']]
  const feed=await source('feed')
  if(kind==='蓝图'&&!id){
    const list=feed.filter(w=>eligible(w,'base')&&key.split(/\s+/).every(q=>
      [w.title,w.region,w.product,w.description].some(t=>fuzzy(t,q))))
    return ['基建蓝图 · '+list.length+' 条',list.map(w=>'#'+w.id+' '+clean(w.title)+' · '+clean(w.region)+'\n'+clean(w.product)+(w.hasCode?' · 有蓝图码':' · 搭建步骤')+'\n'+site+w.id)]
  }
  if(!id)return battles(feed,key,kind==='一图流'?'guide':'battle')
  const missing=['未找到已收录作品',['请检查作品编号与类型，或重新搜索。']]
  const allowed=kind==='蓝图'?['base']:kind==='查轴'?['battle']:kind==='一图流'?['guide']:['guide','battle']
  const found=feed.find(w=>w.id===id&&allowed.includes(w.kind))
  if(!found||!eligible(found,found.kind))return missing
  // Never rely on cached feed status for the body of a work or an image.
  const detail=await source('work',id)
  if(!eligible(detail,found.kind)||detail.id!==id)return missing
  const title='#'+id+' '+clean(detail.title),p=detail.payload
  if(kind==='蓝图'){
    const code=String(p.code||'').trim()
    return [title,[clean(p.region)+' · '+clean(p.product),
      /^[A-Za-z0-9_+-]{4,180}$/.test(code)?'蓝图码　'+code:code?'请在作品页复制完整蓝图码。':'仅搭建步骤',
      clean(p.steps),site+id,'工业仿真　https://www.sfwnexus.com/factory/'].filter(Boolean)]
  }
  if(kind==='步骤')return steps(p,track,await source('catalog'),title)
  if(kind==='配装')return build(p,await source('catalog'),await source('extras'),title)
  if(found.kind==='guide'){
    const steps=p?.axis?.actions?.length
    const playable=steps||p?.practice||Object.keys(p?.axisLinks||{}).length
    const lines=[playable?'打开作品，选择「跟练」或对应的详细轴。':'此图没有附带可跟练的战斗轴。',site+id]
    if(steps||p?.practice)lines.push('/步骤 '+id+'　/配装 '+id)
    if(kind==='一图流')lines.unshift('原图　https://sfwnexus.com/api/guide-image?id='+id)
    return [title,lines]
  }
  const catalog=await source('catalog')
  const members=p.team.map((m,i)=>[
    (i+1)+'. '+(catalog.chars[m.char]?.name||'未知干员'),m.potential!=null?m.potential+'潜':'',catalog.weapons[m.weapon]?.name
  ].filter(Boolean).join(' ')).join('\n')
  return [title,[
    [bands[detail.potentialBand],detail.category,p.actions.length+' 步'].filter(Boolean).join(' · '),
    members,'悬浮跟练　'+site+id+'/train','导入排轴器　'+site+id+'　打开后点「导入到排轴器」',
    '/步骤 '+id+'　/配装 '+id
  ]]
}
