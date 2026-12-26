import { fold, fuzzy } from './dex.js'

// Three-piece bonuses summarized separately from the website's individual item stats.
const bonuses = new Map(Object.entries({
  生物辅助:'治疗效率 +20%。受治疗目标减伤 15%，溢出治疗时改为 30%，持续 10 秒，不叠加。',
  险关:'法术伤害 +16%。自然或寒冷爆发使源石技艺强度 +16，20 秒独立计时，上限 3 层，间隔 0.1 秒。',
  点剑:'失衡效率 +20%。触发物理异常后追加 250% 物理伤害、10 点失衡，冷却 15 秒。',
  旧锋:'攻击力 +8%。猛击或碎甲按最多消耗的破防层数，每层加 6% 物伤，持续 20 秒，不叠加。对物理脆弱、失衡或源石结晶目标效果乘 1.5。',
  潮涌:'所有技能伤害 +20%。使敌人达到至少 2 层法术附着后，法伤 +35%，持续 15 秒，不叠加。',
  碾骨:'攻击力 +15%。每次连携让下次战技增伤 30%，最多 2 层。',
  集成重型:'生命 +500。击败敌人回复 100 生命，冷却 5 秒。',
  壤流:'攻击力 +10%。消耗导电或腐蚀时按异常等级叠层，每层电磁和自然伤害 +15%，最多 3 层，独立持续 25 秒。',
  集成轻型:'生命 +500。击败敌人后攻击力 +20，持续 5 秒。',
  蚀电屏蔽:'智识 +50。生命高于 80% 时，法术伤害 +20%。',
  动火用:'源石技艺强度 +30。施加燃烧提升灼热伤害，施加腐蚀提升自然伤害，各 +50%，持续 10 秒，同种不叠加。',
  天灾防护:'终结技充能效率 +20%。战技返还 50 技力，每场战斗限一次。',
  拓荒:'连携冷却缩减 +15%。技能恢复技力后全队增伤 16%，持续 15 秒，不叠加。',
  巡行信使:'敏捷 +50。生命高于 80% 时物理伤害 +20%。',
  'M.I.警用':'暴击率 +5%。暴击后攻击力 +5%，持续 5 秒，最多 5 层。满层额外加 5% 暴击率，不叠加。',
  重装信使:'力量 +50。生命低于 50% 时减伤 30%。',
  脉冲式:'源石技艺强度 +30。施加导电提升电磁伤害，施加冻结提升寒冷伤害，各 +50%，持续 10 秒，同种不叠加。',
  蚀电防护:'意志 +50。生命低于 50% 时治疗效果 +30%。',
  长息:'生命 +1000。施加增幅、庇护、脆弱或虚弱后，其他队友增伤 16%，持续 15 秒，不叠加。',
  清波:'连携冷却缩减 +15%。施放连携后所有技能伤害 +20%，最多 2 层，各自持续 15 秒。',
  阿伯莉遗声:'所有技能伤害 +24%。战技、连携、终结技各自提供 5% 攻击力，持续 15 秒，同种不叠加。',
  集成实训:'全伤害 +20%，受到伤害 -10%，终结技充能效率 +10%。',
  '50式应龙':'攻击力 +15%。任一队员施放战技为装备者叠 1 层，每层使下次连携增伤 20%，最多 3 层。',
  轻超域:'攻击力 +8%。施加破防后物伤 +8%，持续 15 秒，最多 4 层。使目标达到 4 层破防时，物伤额外 +16%，持续 10 秒，不叠加。'
}))

const grade = text => fold(text).replace(/[一1壹]型/g,'壹型').replace(/[二2贰]型/g,'贰型').replace(/[三3叁]型/g,'叁型')
const statValue = (s, n) => Number(n.toFixed(4))+s.unit
const bonus = name => bonuses.has(name) ? '三件套　'+bonuses.get(name) : ''
export async function equipment(kind,key,source) {
  const [catalog,low] = await Promise.all([source('catalog'),source('extras')])
  // 低等级装备单独收录在补充表。先按装备 ID 合并，套组数量与单件查询才能使用同一份清单。
  const all = Object.entries({...catalog.gear,...low.extra}).map(([id,g])=>({
    ...g,level:g.minimumLevel??low.levels?.[id]
  }))
  const pieces = g => [g.name,g.type,g.level?'Lv.'+g.level:''].filter(Boolean).join(' · ')
  const sets = [...new Set(all.map(g=>g.set))]
  const match = t=>key.split(/\s+/).every(q=>fuzzy(grade(t),grade(q)))
  if(kind==='套装'||kind==='套组'||sets.some(s=>grade(s)===grade(key))){
    const found=sets.filter(s=>match(s))
    const name=found.find(s=>grade(s)===grade(key))??(found.length===1?found[0]:null)
    if(!name)return ['套组索引',found.map(s=>s+' · '+all.filter(g=>g.set===s).length+' 件')]
    const items=all.filter(g=>g.set===name)
    const rows=['护甲','护手','配件'].map(t=>items.filter(g=>g.type===t).map(g=>g.name)).filter(a=>a.length)
    return [name+' · '+items.length+' 件',[bonus(name),...rows.map(a=>a.join('、')),'查看属性　/装备 '+items[0].name].filter(Boolean)]
  }
  if(!key)return ['装备图鉴 · '+all.length+' 件',['/装备 长息 护甲','/装备 敏捷 连携','/套装 长息　/装备 简易护甲']]
  const exact=all.filter(g=>grade(g.name)===grade(key))
  const found=exact.length?exact:all.filter(g=>match([g.name,g.set,g.type,...g.slots.map(s=>s.name)].join(' ')))
  if(found.length!==1)return ['装备图鉴 · '+found.length+' 件',found.map(g=>pieces(g)+'\n'+g.slots.map(s=>s.name).join(' / '))]
  const g=found[0], forge=g.slots.some(s=>s.v.length>1)
  return [pieces(g),[
    g.set+' · '+(forge?'按精锻等级从 +0 起排列':'不可精锻'),
    ...g.slots.map(s=>s.name+'　'+s.v.map(n=>statValue(s,n)).join(' → ')),
    bonus(g.set),forge?'/精锻 '+g.name:''
  ].filter(Boolean)]
}

export function enemy(catalog,key) {
  const all=Object.values(catalog.enemies)
  const exact=all.filter(e=>fold(e.name)===fold(key))
  const found=exact.length?exact:all.filter(e=>fuzzy(e.name,key))
  if(found.length!==1&&!exact.length)return ['敌人图鉴 · '+found.length+' 个模板',found.map(e=>e.name+'　Lv.90 · 生命 '+e.stats[0].toLocaleString('zh-CN'))]
  return [found[0].name+' · 排轴器 Lv.90 模板',found.map((e,i)=>{
    const [hp,atk,def,poise,...values]=e.stats
    const res=['物理','灼热','电磁','寒冷','自然'].map((label,j)=>label+' '+values[j])
    const weak=res.filter((_,j)=>values[j]<0)
    return [(found.length>1?'模板 '+(i+1)+'　':'')+'生命 '+hp.toLocaleString('zh-CN')+'　攻击 '+atk,
      '防御 '+def+'　失衡值 '+poise,'抗性　'+res.join(' / '),weak.length?'负抗性　'+weak.join('、'):''].filter(Boolean).join('\n')
  })]
}

export function stamina(key,now,date){
  const m=/^(\d{1,4})(?:\s*[/／\s]\s*(\d{1,4}))?$/.exec(key)
  if(!m||Number(m[2])===0)return ['理智回满估算','输入当前理智和上限，例如 /理智 143/360。省略上限按 360 计算。']
  const current=Number(m[1]),cap=Number(m[2]??360)
  const seconds=Math.max(0,cap-current)*432, minutes=Math.ceil(seconds/60)
  return ['理智估算 · '+current+' / '+cap,...(seconds?[
    '还差 '+(cap-current)+' 点，约 '+Math.floor(minutes/60)+' 小时 '+minutes%60+' 分钟',
    '预计回满　'+date(now+seconds*1000)+' 北京时间',
    '按每 7 分 12 秒恢复 1 点估算，未计入当前恢复进度。'
  ]:['已达到上限，可以消耗理智了。'])]
}
