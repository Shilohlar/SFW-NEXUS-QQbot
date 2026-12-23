import { test } from 'node:test'
import assert from 'node:assert/strict'
import { query } from '../query.js'
import { reply } from '../bot.js'

const hour = 3600000
const now = Date.UTC(2026, 0, 31, 16)
const version = { id:'v', name:'测试版本', start:now-hour*30, end:now+hour*120 }
const event = { title:'限时挑战', version:'v', type:'活动', start:now-hour, end:now, exchangeEnd:now+hour }
const mock = (events=[event]) => () => ({versions:[version], events, updated:now, stale:true})
const check = async (text, source, t=now) => (await query(text,source,t)).join('\n')

test('识别群聊指令，忽略无关消息', async () => {
  assert.equal(await query('你好'),null)
  assert.equal(await query('/绑定'),null)
  assert.match(await check('<@!123> /帮助'),/版本日历/)
})
test('北京时间跨月，挑战截止后仅兑换，到点下架', async () => {
  assert.match(await check('/活动',mock()), /仅可兑换 · 02\/01 01:00/)
  assert.match(await check('/即将结束',mock()), /缓存数据/)
  assert.match(await check('/活动',mock(),now+hour), /暂无符合/)
  assert.match(await check('/日历',mock(),now+hour), /已结束/)
  assert.match(await check('/日历',mock(),version.end), /尚未更新/)
})
test('跨版本、卡池和延期',async()=>{
  const pool = {...event,title:'群星',type:'角色寻访',up:'测试干员',version:'old',end:now+hour*52,exchangeEnd:null}
  assert.match(await check('/卡池',mock([event,pool])),/测试干员/)
  assert.doesNotMatch(await check('/卡池',mock([event,pool])),/限时挑战/)
  assert.doesNotMatch(await check('/即将结束',mock([pool])),/群星/)
  assert.match(await check('/活动 测试干员',mock([pool])),/群星/)
})
test('分页、未知日期、时间点事件',async()=>{
  const events = Array.from({length:7},(_,i)=>({...event,title:'任务'+i}))
  assert.match(await check('/日历 第2页',mock(events)),/任务6/)
  assert.match(await check('/版本日历',mock([{...event,start:null}])),/待公布/)
  assert.doesNotMatch(await check('/活动',mock([{...event,point:true}])),/限时挑战/)
})
test('用公开图鉴查询干员和武器',async()=>{
  const data = {catalog:{chars:{a:{name:'甲',skills:['一'],type:'剑',stars:6}},weapons:{b:{name:'乙',type:'剑',labels:['力量']}}},atlas:{a:{job:'近卫'},b:{attack:500}}}
  assert.match(await check('/干员 甲',key=>data[key]), /近卫/)
  assert.match(await check('/武器 乙',key=>data[key]), /500/)
})
test('图片失败时发文字，数据源错误不外泄细节',async()=>{
  const texts=[]
  const msg={content:'/帮助',replyTarget:{scope:'group'}}
  const bot={sendText:async (target,s)=>{assert.equal(target,msg.replyTarget);texts.push(s)}}
  await reply(bot,msg,{pictures:true,render:async()=>{throw Error('browser')}})
  assert.match(texts[0],/帮助/)
  await reply(bot,msg,{ask:async()=>{throw Error('private')}})
  assert.match(texts[1],/不可用/)
  assert.doesNotMatch(texts[1],/private/)
})
