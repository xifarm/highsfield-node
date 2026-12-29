const test = require('node:test')
const assert = require('node:assert/strict')
const {Highsfield,HighsfieldError} = require('./')
const input = {model:'example',prompt:'moon'}
const paid = {...input,requestId:crypto.randomUUID(),maxCredits:10,pricingRevision:'rev1'}
function mock(data={},status=200,code=0) {
  const calls=[]
  const api=new Highsfield({apiKey:'test',fetch:async(url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer test')
    assert.ok(url.startsWith('https://highsfield.com/api/v1/'))
    calls.push({url,...options})
    return Response.json({code,data},{status,headers:{'retry-after':'12'}})
  }})
  return {api,calls}
}
test('reads',async()=>{
  const {api,calls}=mock([1])
  assert.deepEqual(await api.models(),[1])
  await api.credits()
  await api.task('a/b')
  assert.deepEqual(calls.map(c=>c.url.split('/v1/')[1]),['models','credits','tasks/a%2Fb'])
  assert.ok(calls.every(c=>c.method==='GET'))
})
for(const kind of ['images','videos']){
  test(kind+' quote cannot charge',async()=>{
    const {api,calls}=mock()
    await api[kind].quote({...paid,dry_run:false,toJSON:()=>paid})
    assert.deepEqual(JSON.parse(calls[0].body),{...input,dry_run:true})
    assert.ok(calls[0].url.endsWith('/'+kind))
  })
  test(kind+' explicit submission and replay',async()=>{
    const {api,calls}=mock({tasks:[{id:'x'}]},202)
    await assert.rejects(api[kind].create(input))
    await assert.rejects(api[kind].create({...paid,maxCredits:-1}))
    await assert.rejects(api[kind].create({...paid,prompt:'汉'.repeat(12000)}))
    assert.equal(calls.length,0)
    assert.equal((await api[kind].create(paid)).tasks[0].id,'x')
    await api[kind].create(paid)
    assert.deepEqual(JSON.parse(calls[0].body),{...paid,dry_run:false})
    assert.equal(calls[0].body,calls[1].body)
  })
}
test('upload',async()=>{
  const {api,calls}=mock()
  await api.upload(new Blob(['sample']),'a.png')
  assert.equal(calls[0].body.get('file').name,'a.png')
  await assert.rejects(api.upload(new Blob([new Uint8Array(10485761)])))
})
test('polling limits and completion',async()=>{
  const {api,calls}=mock({files:['ok']})
  await assert.rejects(api.poll('x',{interval:2000}).next())
  await assert.rejects(api.poll('x',{signal:AbortSignal.abort()}).next())
  for await(const task of api.poll('x')) assert.deepEqual(task.files,['ok'])
  assert.equal(calls.length,1)
})
for(const status of [200,409,429,503]) test('no auto retry '+status,async()=>{
  const {api,calls}=mock({},status,-1)
  await assert.rejects(api.images.create(paid),e=>e instanceof HighsfieldError && e.status===status && e.retryAfter==='12')
  assert.equal(calls.length,1)
})
