import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { groupGate, createPairing } from '../group.js'
import { listen } from '../bot.js'
import { essence, publicTable, refinement, battles } from '../tools.js'

const message = (id,content='/帮助',messageId='m') => ({
  kind:'group',groupOpenid:id,messageId,content,replyTarget:{scope:'group',targetId:id,msgId:messageId}
})
test('首次配对需要有效口令，重启仍只允许一个群，去重并忽略机器人和私聊', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'qqbot-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const opts={dir,appId:'test',clock:()=>1000000}
  const gate=groupGate(opts)
  assert(!gate(message('a')))
  assert(!gate(message('a','/接入 '+createPairing(dir,'test',0))))
  const code=createPairing(dir,'test',999999)
  assert.equal(gate(message('a','/接入 '+code)),'paired')
  assert(!gate(message('b','/接入 '+code)))
  assert.throws(()=>createPairing(dir,'test'))
  assert(!groupGate({...opts,appId:'changed'})(message('a')))
  const calls=[]
  const bot={on:(_,f)=>{bot.receive=f},sendText:(t,s)=>calls.push([t.targetId,s])}
  listen(bot,groupGate(opts),{pictures:false})
  for(const m of [message('b'),{...message('a'),kind:'c2c'},{...message('a'),author:{isBot:true}},
    {...message('a'),replyTarget:message('b').replyTarget},message('a'),message('a')])await bot.receive({},m)
  assert.equal(calls.length,1)
  assert.equal(calls[0][0],'a')
  assert.match(calls[0][1],/基质/)
})
test('仅精确群 OpenID 可用，限制短时流量',()=>{
  const gate=groupGate({openid:'test',appId:'app',clock:()=>100})
  assert.equal(Array.from({length:12},(_,i)=>gate(message('test','/帮助',String(i)))).filter(Boolean).length,10)
})
test('共刷必须使用同一锁定词条和三个基础属性，反查支持任意顺序',()=>{
  const data={sites:[{name:'甲区',pools:[['甲','乙','丙','丁'],['增','减'],['强','弱']]}],
    gems:{a:{attrs:['甲','增','强']},b:{attrs:['乙','减','强']},c:{attrs:['丙','减','弱']}},
    U:{a:{name:'剑'},b:{name:'枪'},c:{name:'弓'}}}
  const [,list]=essence(data,'剑 枪 弓',false)
  assert.equal(list.length,2)
  assert(list.every(row=>row.includes('2 把')))
  assert.equal(essence(data,'强 甲 增',true)[1].length,1)
  assert.throws(()=>publicTable('const DATA=process.exit()','DATA'))
})
test('精锻检查同部位且数值足够，查轴只显示过审作品',()=>{
  const gear=(name,type,n)=>({name,type,slots:[{name:'智识',key:'x',unit:'',v:[n,n+1]}]})
  const [,rows]=refinement([gear('甲','护甲',5),gear('乙','护甲',4),gear('丙','护手',7)],'甲')
  assert.doesNotMatch(rows[0],/乙|丙/)
  const work={id:1,title:'示例',category:'好轴',status:'approved',kind:'battle'}
  assert.equal(battles([work,{...work,status:'pending'},{...work,kind:'base'}],'示例')[1].length,1)
})
