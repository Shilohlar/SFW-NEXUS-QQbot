const names = ['普攻','战技','连携技','终结技']
const aliases = new Map([['提夫罗斯','提弗洛斯'],['提弗罗斯','提弗洛斯'],['决','诀'],['佩利卡','佩丽卡']])
const moves = new Map([...names.map((s,i)=>[s,i]),['连携',2],['大招',3],['终结',3]])
const rank = i => i > 8 ? '专'+(i-8) : 'Lv.'+(i+1)
export const fold = s => String(s??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
export function fuzzy(text, key) {
  const line = fold(text), term = fold(key)
  if (!term || line.includes(term)) return true
  let pos = -1
  for (const ch of term) {
    pos = line.indexOf(ch,pos+1)
    if (pos === -1) return false
  }
  return true
}

function breaks(skill) {
  const rows = []
  for (const [j,name] of skill.metrics.entries()) {
    const cd = /连携冷却/.test(name)
    if (!cd && (!/恢复技力|技力恢复|返还技力|技力返还|脆弱|增幅/.test(name) || /时长|持续时间|对应意志值/.test(name))) continue
    const changes = []
    for (let n=1;n<skill.levels.length;n++) {
      const a=skill.levels[n-1][j], b=skill.levels[n][j]
      if ((parseFloat(b)-parseFloat(a))*(cd?-1:1)>0) changes.push(rank(n)+' '+a+'→'+b)
    }
    if (changes.length) rows.push(name+'　'+(changes.length===skill.levels.length-1?'逐级提升':changes.join('、')))
  }
  return rows
}
export async function dex(kind,key,source) {
  const isOp = kind !== '武器'
  const hint = {技能:'洁尔佩塔 连携 专3',潜能:'洁尔佩塔 3',关键等级:'洁尔佩塔',专武:'洁尔佩塔',干员:'大潘',武器:'宏愿'}
  const usage = ['查询示例',['/'+kind+' '+hint[kind]]]
  if (!key) return usage
  const [catalog,atlas] = await Promise.all([source('catalog'),source('atlas')])
  const table = isOp ? catalog.chars : catalog.weapons
  let [input,...args] = key.normalize('NFKC').split(/\s+/u)
  if (kind==='武器'||kind==='干员') { input=key; args=[] }
  const term = aliases.get(fold(input)) || fold(input)
  if (!term) return usage
  const exact = Object.keys(table).find(id=>fold(table[id].name)===term)
  const matches = exact?[exact]:Object.keys(table).filter(id=>fuzzy(table[id].name,term))
  if (matches.length!==1) return [kind+'查询',matches.map(id=>table[id].name+' · '+table[id].type)]
  const id=matches[0], item=table[id], info=atlas[id]||{}
  const title = item.name+'　'+'★'.repeat(item.stars||info.stars||0)
  const signature=catalog.weapons[info.signatureWeapon]
  if (!isOp || kind==='专武') {
    if (isOp&&!signature) return [item.name,['图鉴暂未标注专武。']]
    const w=isOp?signature:item, data=isOp?atlas[info.signatureWeapon]||{}:info
    return [isOp?item.name+' · 专武 '+w.name:title,[
      [w.type,data.attack?'满级基础攻击力 '+data.attack:''].filter(Boolean).join(' · '),
      ...(data.attrs || w.labels || []).map((attr,i)=>'词条 '+(i+1)+'　'+attr),
      '/基质 '+w.name]]
  }
  if (kind==='潜能') {
    if (args.length>1 || (args.length && !/^[0-5]潜?$/.test(args[0]))) return usage
    const n=parseInt(args[0]??'5',10)
    const rows=(info.potentials||[]).slice(0,n).map((p,i)=>'潜能 '+(i+1)+'　'+p.name+'\n'+p.text)
    return [item.name+' · '+n+' 潜',n?rows:['0 潜暂无潜能加成。']]
  }
  const forms=info.forms||[]
  if (kind==='干员') return [title,[
    [info.job,info.element,item.type].filter(Boolean).join(' · '),
    ...(info.main ? ['主能力 '+info.main+'　副能力 '+info.sub] : []),
    ...(signature?['专武　'+signature.name]:[]),
    ...forms.map(f=>f.name+'　'+f.condition),
    (item.skills||[]).map((s,i)=>names[i]+'　'+s).join('\n'),
    '/技能 '+item.name+' 战技 专3　/潜能 '+item.name+' 3'
  ].filter(Boolean)]
  let form=forms[0]
  const mode=forms.find(f=>[f.name,f.name.slice(-1),f.name.slice(-1)+'形态'].includes(args[0]))
  if(mode){form=mode;args.shift()}
  const skills=form?.overrides?[info.skills[0],...form.overrides]:info.skills
  const subject=item.name+(form?' · '+form.name:'')
  if(!skills?.length)return [subject,['技能资料尚未补全。']]
  if(kind==='关键等级'){
    const list=skills.flatMap((s,i)=>breaks(s).map(line=>names[i]+' · '+line))
    return [subject+' · 关键等级',list.length?list:['未找到连携冷却、回技力、脆弱或增幅的等级变化。']]
  }
  if(!args.length)return [subject+' · 技能',skills.map((s,i)=>names[i]+'　'+s.name+'\n/技能 '+item.name+(form?' '+form.name.slice(-1):'')+' '+names[i]+' 专3')]
  const i=moves.get(args[0])??skills.findIndex(s=>s.name===args[0])
  const s=skills[i],lv=args[1]??'专3'
  const m=/^(?:专精?([1-3])|(?:lv\.?)?([1-9]|1[0-2]))$/i.exec(lv)
  if(!s||args.length>2||!m)return usage
  const index=m[1]?8+Number(m[1]):Number(m[2])-1
  if(!s.levels[index])return [subject,['该技能等级数据暂缺。']]
  const metrics=s.metrics.map((label,j)=>label+'　'+s.levels[index][j])
  const desc=[form?.condition,s.text].filter(Boolean).join('\n')
  const data=[]
  for(let j=0;j<metrics.length;j+=5)data.push(metrics.slice(j,j+5).join('\n'))
  return [subject+' · '+s.name+' '+rank(index),[desc,...data].filter(Boolean)]
}
