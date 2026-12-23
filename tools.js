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
  if (!target) return ['选择装备全名',all.filter(g=>g.name.includes(text)).map(g=>g.name+' · '+g.type)]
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

export function battles(feed, key) {
  const list = feed.filter(w => w.kind==='battle' && w.status==='approved' && Number.isSafeInteger(w.id) &&
    [w.title,w.category,w.description].join(' ').toLowerCase().includes(key.toLowerCase()))
  return ['已收录战斗轴 · '+list.length+' 条',list.map(w=>String(w.title).replace(/\s+/g,' ').slice(0,60)+' · '+w.category+
    '\nhttps://sfwnexus.com/community/#work/'+w.id)]
}
