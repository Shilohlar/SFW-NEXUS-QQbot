import assert from 'node:assert/strict'
import { listen } from './bot.js'
import { groupGate } from './group.js'
import { card, closeCards } from './card.js'

const cases = [['/帮助','终末地'],['/干员 大潘','大潘'],['/武器 宏愿','宏愿'],['/活动','版本|活动'],['/版本日历','版本日历'],['/卡池','卡池|版本'],['/基质 寒夜幽影 聚合工业 突击流星','3 把'],['/反查 攻击提升 敏捷提升 迸发','寒夜幽影'],['/精锻 险关装甲','耗材'],['/查轴','已收录'],['/一图流','已收录'],['/公告','国服公告'],['/专武 洁尔佩塔','使命必达'],['/关键等级 洁尔佩塔','冷却'],['/技能 诀 意 连携 专3','应龙四式'],['/潜能 洁尔佩塔 3','潜能 3']]
let output
const mock = { on:(_,fn)=>{ mock.handle=fn }, sendText:(_,s)=>{ output=s } }
let now=0
listen(mock,groupGate({appId:'local',openid:'local',clock:()=>now+=1100}),{pictures:false})
for (const [content,expected] of cases) {
  output=null
  await mock.handle({}, { kind:'group', groupOpenid:'local',messageId:content,content,replyTarget:{scope:'group',targetId:'local',msgId:content} })
  assert(output && new RegExp(expected).test(output),content)
  console.log('PASS',content.split(' ')[0])
}
if (process.env.QQBOT_IMAGES==='1') {
  try {
    const buf=await card(['SFW NEXUS','终末地 · 干员图鉴','测试群图片渲染'])
    assert(buf.length>5000)
    console.log('PASS PNG',buf.length)
  } finally { await closeCards() }
}
