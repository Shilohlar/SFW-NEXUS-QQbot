import test from 'node:test'
import assert from 'node:assert/strict'
import { query } from '../query.js'

const now=Date.UTC(2026,9,2,15,0)
const hour=3600000
const member={char:'a',potential:0,weapon:'w',weaponPotential:0,skills:[9,10,11,12],
  items:[{id:'c'},{id:'c'},{id:'c'},{id:'g'}]}
const battle={id:11,kind:'battle',status:'approved',title:'首领',payload:{team:[member],actions:[
  {tick:0,member:0,kind:0,hold:true},{tick:100,member:0,kind:0,note:'〔射箭〕【开始循环】 看目标'},
  {tick:130,member:0,kind:1,note:'〔二段〕'}
]}}
const guide={id:12,kind:'guide',status:'approved',title:'模拟一图流',payload:{practice:{
  team:['a'],loadouts:[{potential:0,weapon:'w',gear:['g']}],
  tracks:{cold:{steps:[[0,4,2],'下一行',[0,5,1]],tip:'留技力'}}}}}
const blueprint={id:13,kind:'base',status:'approved',title:'示例',product:'饮料',region:'山谷',
  payload:{region:'山谷',product:'饮料',code:'TEST-code',steps:'接入仓库'}}
const data={
  catalog:{chars:{a:{name:'诀'}},enemies:{e:{name:'靶子',stats:[2000,5,6,7,8,-10,15,0,5]}},
    weapons:{w:{name:'蓝剑',labels:['属性1','属性2','技能']}},
    gear:{c:{name:'长息手套·壹型',type:'护手',set:'长息',slots:[{name:'敏捷',unit:'%',v:[1,2,3,4]}]}}},
  extras:{levels:{c:70},extra:{g:{name:'练习甲',set:'独立装备',minimumLevel:10,type:'护甲',slots:[{name:'力量',v:[3],unit:''}]}}},
  atlas:{a:{talents:[{name:'测试',text:'前'},{name:'测试',text:'后'}],base:[{name:'生产',text:'加成'}]},
    w:{traits:['甲','乙','丙'].map(t=>Array.from({length:9},(_,i)=>t+(i+1)))}},
  feed:[battle,guide,blueprint,{...battle,id:14,status:'pending'},{...battle,id:15,retracted:true}],
  schedule:{versions:[{id:'v',name:'当期',start:now-hour*12,end:now+hour*30}],events:[
    {title:'常驻挑战',type:'高难挑战',permanent:true,version:'v',start:now-hour*6},
    {title:'已结束活动',type:'活动',version:'v',start:now-hour*4,end:now-hour},
    {title:'明天开启',type:'活动',version:'v',start:now+hour}],updated:now}
}
const source=(k,id)=>k==='work'?data.feed.find(w=>w.id===id):data[k]
const ask=async (q,load=source)=>(await query(q,load,now)).join('\n')
test('词条独立等级、武器潜能上下限和天赋阶段',async()=>{
  assert.match(await ask('/武器 蓝剑 4 5 3 0潜'),/甲4[\s\S]+乙5[\s\S]+丙3/)
  assert.match(await ask('/武器 蓝剑 4/5/9 0潜'),/不匹配/)
  assert.match(await ask('/武器 蓝剑 4/5/9 5潜'),/丙9/)
  assert.match(await ask('/武器 蓝剑 4 5 2 5潜'),/不匹配/)
  assert.match(await ask('/天赋 决'),/阶段 2\/2\n后/)
  assert.match(await ask('/后勤 诀'),/生产/)
})
test('基础装备、精锻区间、套装三件效果与敌人抗性顺序',async()=>{
  assert.match(await ask('/装备 练习甲'),/Lv.10[\s\S]*不可精锻/)
  assert.match(await ask('/装备 长息 一型 敏捷'),/1% → 2% → 3% → 4%/)
  assert.match(await ask('/套组 长息'),/三件套[\s\S]*长息手套/)
  assert.match(await ask('/敌人 靶子'),/灼热 -10 \/ 电磁 15[\s\S]+负抗性　灼热 -10/)
})
test('今日包含刚结束的事件、排除次日零点，高难含常驻，理智估算跨日',async()=>{
  const daily=await ask('/今日')
  assert.match(daily,/已结束活动/)
  assert.doesNotMatch(daily,/明天开启/)
  assert.match(await ask('/高难'),/常驻挑战/)
  assert.match(await ask('/理智 350/360'),/10\/03 00:12/)
  assert.match(await ask('/理智 80 80'),/已达到/)
  assert.match(await ask('/理智 12\/0'),/例如/)
})
test('公开战斗轴、图中步骤和配装保留段落、重击、射箭与零潜',async()=>{
  assert.match(await ask('/步骤 #11'),/重击[\s\S]*开始循环[\s\S]*射箭[\s\S]*看目标[\s\S]*战技二段/)
  assert.match(await ask('/步骤 12 冷启动轴'),/重击 ×2[\s\S]*下一行[\s\S]*射箭[\s\S]*留技力/)
  assert.match(await ask('/配装 12'),/0潜[\s\S]*蓝剑[\s\S]*练习甲/)
  assert.match(await ask('/配装 11'),/技能　9 \/ 专1 \/ 专2 \/ 专3/)
  assert.match(await ask('/蓝图 山谷 饮料'),/#13/)
  assert.match(await ask('/蓝图 13'),/TEST-code/)
  for(const cmd of ['/步骤 14','/配装 15','/蓝图 11','/配装 13'])assert.match(await ask(cmd),/未找到/)
  assert.doesNotMatch(await ask('/蓝图 13',k=>k==='feed'?data.feed:{...blueprint,status:'rejected'}),/TEST-code/)
})
test('社区统计共用样本，拒绝未收录、已撤回和详情已失效的作品',async()=>{
  const ids=[]
  const load=(k,id)=>{
    if(k==='work'){ids.push(id);return id===16?{...battle,id,status:'rejected'}:source(k,id)}
    if(k==='feed')return [...data.feed,{...battle,id:16}]
    return source(k)
  }
  const [chars,gear,teams]=await Promise.all(['/干员统计','/配装统计 决','/配队 诀'].map(q=>ask(q,load)))
  assert.match(chars,/1 次 · 100.0% · 平均潜能 0.00/)
  assert.match(gear,/蓝剑[\s\S]*长息　1 次[\s\S]*长息手套·壹型　1 次/)
  assert.match(teams,/跟练 11/)
  assert.deepEqual(ids,[11,16])
})
test('私人练度仅引导本人在站内操作，不查询身份或回显用户输入',async()=>{
  const prompt=await ask('/练度 123456',()=>{throw Error()})
  assert.match(prompt,/#profile/)
  assert.doesNotMatch(prompt,/123456/)
})
