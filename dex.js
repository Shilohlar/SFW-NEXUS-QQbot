const names = ['普攻','战技','连携技','终结技']
const aliases = new Map([['提夫罗斯','提弗洛斯'],['提弗罗斯','提弗洛斯'],['决','诀'],['佩利卡','佩丽卡']])
export const operatorKey = text => aliases.get(fold(text)) || fold(text)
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
  const hint = {技能:'洁尔佩塔 连携 专3',潜能:'洁尔佩塔 3',关键等级:'洁尔佩塔',专武:'洁尔佩塔',干员:'大潘',武器:'使命必达 4 5 3 0潜',天赋:'小刻',后勤:'小刻'}
  const usage = ['查询示例',['/'+kind+' '+hint[kind]]]
  if (!key) return usage
  const [catalog,atlas] = await Promise.all([source('catalog'),source('atlas')])
  const table = isOp ? catalog.chars : catalog.weapons
  let [input,...args] = key.normalize('NFKC').split(/\s+/u)
  if (kind==='干员'||kind==='武器'&&Object.values(table).some(w=>fold(w.name)===fold(key))) { input=key; args=[] }
  const term = isOp?operatorKey(input):fold(input)
  if (!term) return usage
  const exact = Object.keys(table).find(id=>fold(table[id].name)===term)
  const matches = exact?[exact]:Object.keys(table).filter(id=>fuzzy(table[id].name,term))
  if (matches.length!==1) {
    const result=matches.length?matches:Object.keys(table).filter(id=>{
      const a=atlas[id]||{}
      return [a.element,a.job,a.main,table[id].type,...(a.attrs||[])].some(v=>fuzzy(v,term))
    })
    return [kind+'查询',result.map(id=>table[id].name+' · '+table[id].type)]
  }
  const id=matches[0], item=table[id], info=atlas[id]||{}
  const title = item.name+'　'+'★'.repeat(item.stars||info.stars||0)
  const signature=catalog.weapons[info.signatureWeapon]
  if (!isOp || kind==='专武') {
    if (isOp&&!signature) return [item.name,['图鉴暂未标注专武。']]
    const w=isOp?signature:item, data=isOp?atlas[info.signatureWeapon]||{}:info
    const potential=args.at(-1)?.match(/^([0-5])潜$/)
    const p=Number(potential?.[1]??0)
    if(potential)args.pop()
    const traits=data.traits||[], n=traits.length
    const levels=args.join('/').split('/')
    if(args.length&&(!n||levels.length!==n||levels.some(x=>!/^[1-9]$/.test(x))))return usage
    const min=1+p, max=min+(n===3?3:0)
    const ranks=args.length?levels.map(Number):traits.map((_,i)=>i===n-1?min:1)
    const last=ranks.at(-1)
    if(n&&(last>(n===3?9:6)||potential&&(last<min||last>max)))
      return [w.name+' · 词条等级不匹配',['末词条在 '+p+' 潜时可选 '+min+(min===max?'':'–'+max)+' 级。']]
    const owners=Object.keys(catalog.chars).filter(k=>atlas[k]?.signatureWeapon===(isOp?info.signatureWeapon:id))
    const labels=w.labels||data.attrs||[]
    return [isOp?item.name+' · 专武 '+w.name:title,[
      [w.type,data.attack?'满级基础攻击力 '+data.attack:'',owners.length?owners.map(k=>catalog.chars[k].name).join('、')+'专武':''].filter(Boolean).join(' · '),
      ...labels.map((attr,i)=>traits[i]?attr+' · Lv.'+ranks[i]+'\n'+traits[i][ranks[i]-1]:'词条 '+(i+1)+'　'+attr),
      ...(n?[potential?p+' 潜 · 末词条可选 '+min+(min===max?'':'–'+max)+' 级':
        args.length?'按实际词条等级展示，至少 '+Math.max(0,last-1-(n===3?3:0))+' 潜':'默认基础等级，可指定词条　/武器 '+w.name+(n===3?' 4 5 3 0潜':' 4 1 0潜')]:[]),
      '/基质 '+w.name]]
  }
  if(kind==='天赋'||kind==='后勤'){
    const list=(kind==='天赋'?info.talents:info.base)||[]
    return [item.name+' · '+kind,list.length?list.map((v,i)=>{
      const count=list.filter(t=>t.name===v.name).length
      const index=list.slice(0,i+1).filter(t=>t.name===v.name).length
      return v.name+(count>1?' · 阶段 '+index+'/'+count:'')+'\n'+v.text
    }):['图鉴暂未收录该项。']]
  }
  if (kind==='潜能') {
    if (args.length>1 || (args.length && !/^[0-5]潜?$/.test(args[0]))) return usage
    const n=parseInt(args[0]??'5',10)
    // 潜能效果逐级累加。查询三潜时要保留前两级已生效的效果。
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
    '/技能 '+item.name+' 战技 专3　/潜能 '+item.name+' 3\n/天赋 '+item.name+'　/配装 '+item.name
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
