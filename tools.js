import { fuzzy } from './dex.js'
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
export function battles(feed,key,kind='battle'){
  const label=kind==='guide'?'一图流':'战斗轴'
  const id=workNumber(key)
  const list=feed.filter(w=>eligible(w,kind)&&(id?w.id===id:
    key.split(/\s+/u).every(k=>[w.title,w.category,w.description,bands[w.potentialBand],w.reach,w.ease].some(t=>fuzzy(t,k)))))
  return ['已收录'+label+' · '+list.length+' 条',list.map(w=>
    ['#'+w.id+' '+clean(w.title),bands[w.potentialBand],kind==='battle'?w.category:''].filter(Boolean).join(' · ')+'\n'+site+w.id)]
}
export async function community(kind,key,source){
  const id=workNumber(key)
  if(kind==='跟练'&&!id)return ['跟练用法',['先用 /查轴 或 /一图流 找到编号，再发 /跟练 14。']]
  const feed=await source('feed')
  if(!id)return battles(feed,key,kind==='一图流'?'guide':'battle')
  const missing=['未找到已收录作品',['请检查作品编号与类型，或重新搜索。']]
  const found=feed.find(w=>w.id===id&&(kind==='跟练'||w.kind===(kind==='一图流'?'guide':'battle')))
  if(!found||!['guide','battle'].includes(found.kind)||!eligible(found,found.kind))return missing
  // Never rely on cached feed status for the body of a work or an image.
  const detail=await source('work',id)
  if(!eligible(detail,found.kind)||detail.id!==id)return missing
  const title='#'+id+' '+clean(detail.title),p=detail.payload
  if(found.kind==='guide'){
    const steps=p?.axis?.actions?.length
    const playable=steps||p?.practice||Object.keys(p?.axisLinks||{}).length
    const lines=[playable?'打开作品，选择「跟练」或对应的详细轴。':'此图没有附带可跟练的战斗轴。',site+id]
    if(kind==='一图流')lines.unshift('原图　https://sfwnexus.com/api/guide-image?id='+id)
    return [title,lines]
  }
  const catalog=await source('catalog')
  const members=p.team.map((m,i)=>[
    (i+1)+'. '+(catalog.chars[m.char]?.name||'未知干员'),m.potential!=null?m.potential+'潜':'',catalog.weapons[m.weapon]?.name
  ].filter(Boolean).join(' ')).join('\n')
  return [title,[
    [bands[detail.potentialBand],detail.category,p.actions.length+' 步'].filter(Boolean).join(' · '),
    members,'悬浮跟练　'+site+id+'/train','导入排轴器　'+site+id+'　打开后点「导入到排轴器」'
  ]]
}
