import test from 'node:test'
import assert from 'node:assert/strict'
import { query } from '../query.js'
import { reply } from '../bot.js'

const skill={name:'测试技能',text:'基础形态',metrics:['连携冷却（秒）','倍率','恢复技力'],
  levels:Array.from({length:12},(_,i)=>[i<8?'20':'18',i+'%',i>=9?'24':'20'])}
const data={
  catalog:{chars:{a:{name:'诀',skills:['普攻','战技','连携技','终结技']},b:{name:'测试干员'}},weapons:{w:{name:'测试武器'}}},
  atlas:{a:{skills:Array(4).fill(skill),signatureWeapon:'w',potentials:[1,2,3,4,5].map(n=>({name:'能力'+n,text:'效果'+n})),
    forms:[{name:'阵诀·智'},{name:'阵诀·意',overrides:[skill,{...skill,text:'意志形态'},skill]}]},
    w:{attrs:['甲','乙','丙'],attack:400}},
  schedule:{official:{stale:true,notices:[{title:'测试公告',url:'https://endfield.hypergryph.com/news/88',published:1}]}}
}
const battle={id:1,title:'测试战斗轴',kind:'battle',potentialBand:'mid',status:'approved',
  payload:{team:[{char:'a',weapon:'w',potential:0}],actions:[{}]}}
const guide={id:2,kind:'guide',title:'测试一图流',status:'approved',payload:{}}
const feed=[battle,guide,{...guide,id:3,status:'pending'},{...guide,id:4,retracted:true},{...guide,id:5,kind:'base'}]
const source=(key,id)=>key==='feed'?feed:key==='work'?feed.find(x=>x.id===id):data[key]
const ask=async text=>(await query(text,source)).join('\n')

test('别名、形态和等级选择，潜能效果只展示到所选档位',async()=>{
  assert.match(await ask('/技能 决 意 连携 专3'),/意志形态[\s\S]*11%/)
  assert.match(await ask('/技能 诀 智 连携技 9'),/基础形态[\s\S]*8%/)
  assert.match(await ask('/技能 诀 连携 专4'),/示例/)
  assert.match(await ask('/关键等级 诀'),/Lv\.9 20→18[\s\S]*专1 20→24/)
  assert.match(await ask('/专武 诀'),/测试武器/)
  assert.match(await ask('/潜能 诀 3'),/效果1[\s\S]*效果3/)
  assert.doesNotMatch(await ask('/潜能 诀 3'),/效果4/)
  assert.match(await ask('/潜能 诀 0'),/暂无潜能/)
  assert.match(await ask('/潜能 诀 9'),/示例/)
  assert.match(await ask('/干员 测员'),/测试干员/)
})
test('公告支持模糊搜索和缓存提示',async()=>{
  assert.match(await ask('／公告 测告'),/缓存[\s\S]*news\/88/)
})
test('跟练显示实际武器与零潜，未通过、撤回及其他板块不可查询',async()=>{
  assert.match(await ask('/查轴 中潜'),/#1 /)
  assert.match(await ask('/跟练 #1'),/诀 0潜 测试武器[\s\S]*#work\/1\/train/)
  assert.match(await ask('/一图流 2'),/guide-image\?id=2/)
  assert.doesNotMatch(await ask('/一图流'),/#(1|3|4|5) /)
  for (const n of [3,4,5]) assert.doesNotMatch(await ask('/跟练 '+n),/https:/)
  assert.match(await ask('/一图流 1'),/未找到/)
  assert.match(await ask('/跟练 https://example.org'),/用法/)
  const stale=await query('/一图流 2',key=>key==='feed'?feed:{...guide,status:'rejected'})
  assert.doesNotMatch(stale.join(''),/guide-image/)
})
test('原图来自固定的本站接口，跟练优先保留可点链接，图片发送失败改发文字',async()=>{
  const calls=[]
  const bot={sendImage:(_,s)=>calls.push(s.url),sendText:(_,s)=>calls.push(s)}
  const run=content=>reply(bot,{content,replyTarget:{}},{pictures:true,ask:msg=>query(msg,source)})
  await run('/一图流 2')
  await run('/跟练 1')
  bot.sendImage=()=>{throw Error('unavailable')}
  await run('/一图流 2')
  assert.equal(calls[0],'https://sfwnexus.com/api/guide-image?id=2')
  assert.match(calls[1],/work\/1\/train/)
  assert.match(calls[2],/work\/2/)
})
