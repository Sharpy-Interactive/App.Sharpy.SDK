import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import worker, { ActivityWorkerViewSession, parseActivityWorkerRuntime, parseActivityHostMessage, parseActivityWorkerMessage } from '@sharpichka/sdk/activity-worker';
import activities, { isActivityAvailable } from '@sharpichka/sdk/activities';
const init = {kind:'init',context:{activityId:'demo',view:'overview'}};
const press = id => ({kind:'event',id,action:'press'});
const flush = () => Promise.resolve();
const transport = () => { const sent=[];const port={onmessage:null,postMessage:data=>sent.push(data)};return {port,sent,receive:data=>port.onmessage?.({data})}; };

test('portable package marker and generic eligibility have no platform reservation', () => {
  assert.equal(activities.worker,undefined);
  assert.deepEqual(worker.runtime,{kind:'hosted-worker-v1'});
  assert.equal(parseActivityWorkerRuntime(worker.runtime),worker.runtime);
  assert(Object.isFrozen(worker.runtime));
  for (const value of [null,{kind:'native'},{kind:'hosted-worker-v1',extra:true}]) assert.equal(parseActivityWorkerRuntime(value),null);
  const manifest={scopes:['activity:launch:account'],availability:{kind:'seasonal',startsAt:'2026-01-01T00:00:00Z',endsAt:'2026-02-01T00:00:00Z'}};
  assert.equal(isActivityAvailable(manifest,true,Date.parse(manifest.availability.startsAt)),true);
  assert.equal(isActivityAvailable(manifest,false,Date.parse(manifest.availability.startsAt)),false);
  assert.equal(isActivityAvailable(manifest,true,Date.parse(manifest.availability.endsAt)),false);
});
test('exact host protocol carries only activity and view IDs or button presses', () => {
  assert.deepEqual(parseActivityHostMessage(init),init);
  assert.deepEqual(parseActivityHostMessage(press('test')),press('test'));
  for(const value of [
    {...init,context:{...init.context,ownerId:'private'}},
    {...init,context:{...init.context,locale:'ru'}},
    {...init,context:{activityId:'demo',view:'../bad'}},
    {kind:'dispose'}, {kind:'init',context:{activityId:'demo'}},
    {kind:'event',id:'bad\n',action:'press'}, {kind:'event',id:'ok',action:'other'},
  ]) assert.equal(parseActivityHostMessage(value),null);
});
test('only bounded declarative text/heading/stack/row/button renders pass', () => {
  const view=worker.view().addHeading('Heading').addNode(worker.view('row').addText('Text').addButton('go','Go')).build();
  assert.deepEqual(parseActivityWorkerMessage({kind:'render',view}),{kind:'render',view});
  for(const value of [
    {kind:'request',id:'x',request:{kind:'http',url:'https://example.com/',method:'GET'}},
    {kind:'scope',id:'x',scope:'profile:public:read'},
    {kind:'render',view:{type:'image',url:'https://example.com/image.png',alt:'x'}},
    {kind:'render',view:{type:'media',url:'https://example.com/file.mp4',label:'x'}},
    {kind:'render',view:{type:'text',text:'x',html:'<script />'}},
    {kind:'render',view:{type:'stack',children:[{type:'button',id:'x',label:'A'},{type:'button',id:'x',label:'B'}]}},
    {kind:'render',view:{type:'text',text:'x'.repeat(1001)}},
    {kind:'render',view:{type:'stack',children:Array(1)}},
    {kind:'render',view:{type:'stack',children:Array.from({length:17},()=>({type:'text',text:'x'}))}},
  ]) assert.equal(parseActivityWorkerMessage(value),null);
  assert.throws(()=>worker.view().addButton('x','A').addButton('x','B').build(),/invalid_activity_view/);
});
test('worker lifecycle, rendered button gates and no entitlement/network methods', async () => {
  const {port,sent,receive}=transport();
  const presses=[];let context;
  const app=worker.createApp(port,{onInit(ctx,self){context=ctx;self.render(worker.view().addButton('go','Go').addButton('disabled','No',true));},
    onPress(id,self){presses.push(id);self.render(worker.view().addText('Done'));}});
  assert.throws(()=>app.render(worker.view()),/not_initialized/);
  receive(init);await flush();
  assert.deepEqual(context,init.context);assert(Object.isFrozen(context));
  assert.equal(sent.length,1);
  receive(press('disabled'));receive(press('unknown'));receive(press('go'));await flush();receive(press('go'));
  assert.deepEqual(presses,['go']);assert.equal(sent.length,2);
  assert.equal('requestHttp' in app,false);assert.equal('getData' in app,false);assert.equal('unlock' in app,false);
  app.close();assert.equal(port.onmessage,null);assert.equal(app.getContext(),null);
  assert.throws(()=>app.render(worker.view()),/not_initialized/);
});
test('duplicate/malformed init and early events fail closed; port reuse blocked', async () => {
  for(const invalid of [init,{kind:'init',context:{...init.context,userId:'secret'}},{kind:'scope',id:'x'}]){
    const {port,receive}=transport();let errors=0;
    worker.createApp(port,{onInit(){},onError(){errors++;}});
    assert.throws(()=>worker.createApp(port,{onInit(){}}),/transport_in_use/);
    receive(init);await flush();receive(invalid);
    assert.equal(errors,1);assert.equal(port.onmessage,null);
  }
  const {port,receive}=transport();worker.createApp(port,{onInit(){}});receive(press('go'));assert.equal(port.onmessage,null);
});
test('pending callback cannot accumulate events; close prevents late render', async () => {
  const {port,sent,receive}=transport();let release;let runs=0;
  const gate=new Promise(resolve=>{release=resolve;});
  const app=worker.createApp(port,{onInit(_,self){self.render(worker.view().addButton('go','Go'));},
    async onPress(_,self){runs++;await gate;self.render(worker.view().addText('late'));}});
  receive(init);await flush();receive(press('go'));receive(press('go'));receive(press('go'));
  assert.equal(runs,1);app.close();release();await flush();await flush();
  assert.equal(sent.length,1);assert.equal(port.onmessage,null);
});


test('host view session rejects malformed or early messages, duplicate init and private context', () => {
  const context = {...init.context};
  const first = worker.createViewSession(context);
  context.view = 'forged';
  assert.deepEqual(first.getInitMessage(),init);
  assert(Object.isFrozen(first));
  assert.throws(() => first.getInitMessage(), /duplicate_activity_init/);
  assert(first.isClosed());
  assert.throws(() => first.getInitMessage(), /activity_session_closed/);
  assert.throws(() => new ActivityWorkerViewSession({...context, userId:'private'}), /invalid_activity_context/);
  const early = worker.createViewSession(init.context);
  assert.equal(early.receive({kind:'render',view:{type:'text',text:'Hi'}}),null);
  assert(early.isClosed());
  for(const payload of [{kind:'scope',id:'x'}, {kind:'render',view:{type:'image',url:'https://example.com/image.png',alt:'x'}},
    {kind:'render',view:{type:'button',id:'ok',label:'OK'},extra:true}]) {
    const host=worker.createViewSession(init.context);host.getInitMessage();
    assert.equal(host.receive(payload),null);assert(host.isClosed());
    assert.equal(host.press('ok'),null);
  }
});


test('host view routing rejects stale, disabled and forged buttons and updates from defensive copies', () => {
  const host=worker.createViewSession(init.context);assert.equal(host.press('yes'),null);
  host.getInitMessage();
  const original=worker.view().addButton('yes','Yes').addButton('no','No',true).build();
  const accepted=host.receive({kind:'render',view:original});
  assert.deepEqual(accepted,original);
  original.children[0].id='changed';accepted.children[0].id='changed-again';
  assert.deepEqual(host.press('yes'),press('yes'));
  for(const id of ['no','changed','changed-again','forged'])assert.equal(host.press(id),null);
  host.receive({kind:'render',view:{type:'heading',text:'Done'}});
  assert.equal(host.press('yes'),null);
  host.close();host.close();assert(host.isClosed());
  assert.equal(host.receive({kind:'render',view:original}),null);
});

test('host and standalone activity complete the unchanged v1 protocol through a real worker thread', async t => {
  const source = `import { parentPort } from 'node:worker_threads';
import worker from '${import.meta.resolve('@sharpichka/sdk/activity-worker')}';
const transport={onmessage:null,postMessage:data=>parentPort.postMessage(data)};
parentPort.on('message', data=>transport.onmessage?.({data}));
worker.createApp(transport,{onInit(context,app){app.render(worker.view().addHeading(context.view).addButton('go','Go'));},onPress(id,app){app.render(worker.view().addText(id));}});`;
  const thread = new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)),{type:'module'});
  t.after(() => thread.terminate());
  const host = worker.createViewSession({activityId:'standalone',view:'game'});
  const next = () => new Promise((resolve,reject) => {
    const onError = error => {thread.off('message',onMessage);reject(error);};
    const onMessage = value => {thread.off('error',onError);resolve(host.receive(value));};
    thread.once('error',onError);thread.once('message',onMessage);
  });
  const initial=next();thread.postMessage(host.getInitMessage());
  assert.deepEqual(await initial,{type:'stack',children:[{type:'heading',text:'game'},{type:'button',id:'go',label:'Go'}]});
  const update=next();thread.postMessage(host.press('go'));
  assert.deepEqual(await update,{type:'stack',children:[{type:'text',text:'go'}]});
  assert.equal(host.press('go'),null);
});

test('images default to denied, require an exact dedicated allowlist and never grant network transport', () => {
  const url='https://cdn.example.org/picture.png';
  const image={type:'image',url,alt:'Picture'};
  const render={kind:'render',view:image};
  const policy={images:[url]};
  assert.equal(parseActivityWorkerMessage(render),null);
  for(const forged of [
    {images:[url],media:[],http:[]},
    {images:[url,url]},
    {images:['http://cdn.example.org/picture.png']},
    {images:['https://127.0.0.1/picture.png']},
    {images:['https://sharpichka.ru/picture.png']},
  ]) {
    assert.equal(parseActivityWorkerMessage(render,forged),null);
    assert.throws(()=>worker.createViewSession(init.context,forged),/invalid_activity_image_policy/);
  }
  assert.deepEqual(parseActivityWorkerMessage(render,policy),render);
  const host=worker.createViewSession(init.context,policy);
  policy.images.push('https://cdn.example.org/other.png');
  assert.deepEqual(host.getInitMessage(),init);
  assert.deepEqual(host.receive(render),image);
  assert.equal(host.receive({kind:'render',view:{...image,url:'https://cdn.example.org/other.png'}}),null);
  assert(host.isClosed());
  assert.equal(parseActivityWorkerMessage({kind:'render',view:{type:'media',url,label:'x'}},{images:[url]}),null);
  assert.equal(parseActivityWorkerMessage({kind:'request',id:'x',request:{kind:'image',url,method:'GET'}},{images:[url]}),null);
  assert.throws(()=>worker.view().addImage(url,'Picture'),/invalid_activity_view/);
  assert.deepEqual(worker.view('stack',{images:[url]}).addImage(url,'Picture').build(),{type:'stack',children:[image]});
});

test('worker-side image syntax must be declared separately; bytes and lease never cross the wire', async()=>{
  const url='https://cdn.example.org/picture.png';
  const declared={images:[url]}, {port,sent,receive}=transport();
  const app=worker.createApp(port,{imagePolicy:declared,onInit(_,self){self.render(worker.view('stack',declared).addImage(url,'Illustration'));}});
  receive(init);await flush();
  assert.deepEqual(sent,[{kind:'render',view:{type:'stack',children:[{type:'image',url,alt:'Illustration'}]}}]);
  assert.equal('requestImage' in app,false);assert.equal('requestHttp' in app,false);
  assert.throws(()=>app.render({type:'image',url:url+'?x=1',alt:'x'}),/invalid_activity_view/);
});

test('achievement protocol accepts only bounded current-activity reads, exact replies and no subjects', async () => {
  const {parseActivityAchievementRequest,parseActivityAchievementResult} = await import('@sharpichka/sdk/activity-worker');
  const get = {kind:'request',id:'a-1',request:{kind:'achievement',operation:'getDefinition',achievementId:'first'}};
  assert.deepEqual(parseActivityAchievementRequest(get),get);
  const def = {definition:{id:'first',title:'First',description:'Win',progress:{kind:'counter',target:3}},revision:1};
  assert.deepEqual(parseActivityAchievementResult(get.request,def),def);
  for(const request of [
    {...get.request,activityId:'foreign'}, {...get.request,subject:{kind:'authorized',reference:'other'}},
    {...get.request,lease:'secret'}, {...get.request,operation:'unlock'},
    {kind:'achievement',operation:'listDefinitions',limit:4,cursor:null},
    {kind:'achievement',operation:'listDefinitions',limit:3,cursor:'../foreign'},
    {kind:'http',url:'https://example.org/'},
  ]) assert.equal(parseActivityAchievementRequest({...get,request}),null);
  for(const raw of [{...def,extra:'private'}, {...def,definition:{...def.definition,id:'other'}},
    {...def,definition:{...def.definition,icon:'https://example.org/logo.png'}},
    {...def,revision:-1}]) assert.equal(parseActivityAchievementResult(get.request,raw),null);
  assert.equal(parseActivityAchievementResult({kind:'achievement',operation:'getState',achievementId:'first'},
    {progress:0,unlocked:false,unlockedAt:null,ownerId:'private'}),null);
  assert.equal(parseActivityAchievementResult({kind:'achievement',operation:'listDefinitions',limit:3,cursor:'first'},
    {items:[def],nextCursor:'first'}),null);
});

test('standalone worker uses normal SDK methods through the real worker thread response wire', async t => {
  const source = `import { parentPort } from 'node:worker_threads';
import worker from '${import.meta.resolve('@sharpichka/sdk/activity-worker')}';
const transport = {onmessage:null,postMessage:data=>parentPort.postMessage(data)};
parentPort.on('message', data=>transport.onmessage?.({data}));
worker.createApp(transport,{async onInit(_,app){
 const page = await app.achievements.listDefinitions();
 const definition = await app.achievements.getDefinition(page.items[0].definition.id);
 const state = await app.achievements.getState(definition.definition.id);
 app.render(worker.view().addText(definition.definition.title+': '+state.progress));
}});`;
  const thread = new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)),{type:'module'});
  t.after(()=>thread.terminate());
  function next() {return new Promise((resolve,reject)=>{
    const failed=error=>{thread.off('message',received);reject(error);};
    const received=value=>{thread.off('error',failed);resolve(value);};
    thread.once('message',received);thread.once('error',failed);
  });}
  let awaited = next();thread.postMessage(init);
  const requests = [];
  const def = {definition:{id:'first',title:'First',description:'Win',progress:{kind:'counter',target:3}},revision:1};
  for(const expected of [
    [{kind:'achievement',operation:'listDefinitions',limit:3,cursor:null},{items:[def],nextCursor:null}],
    [{kind:'achievement',operation:'getDefinition',achievementId:'first'},def],
    [{kind:'achievement',operation:'getState',achievementId:'first'},{progress:2,unlocked:false,unlockedAt:null}],
  ]) {
    const message = await awaited;
    requests.push(message);
    assert.deepEqual(message.request,expected[0]);
    assert.deepEqual(Object.keys(message).sort(),['id','kind','request']);
    awaited=next();thread.postMessage({kind:'response',id:message.id,ok:true,result:expected[1]});
  }
  assert.equal(new Set(requests.map(request=>request.id)).size,3);
  assert.deepEqual(await awaited,{kind:'render',view:{type:'stack',children:[{type:'text',text:'First: 2'}]}});
});

test('denial rejects without fake progress; malformed reply fails closed, pending closes with app', async () => {
  const {port,sent,receive}=transport();
  const app = worker.createApp(port,{onInit(){}});
  receive(init);await flush();
  assert.equal(typeof app.achievements.unlock,'undefined');
  assert.equal(typeof app.achievements.setProgress,'undefined');
  const denied=app.achievements.getState('first');
  receive({kind:'response',id:sent.at(-1).id,ok:false,error:'achievement_capability_unavailable'});
  await assert.rejects(denied,/achievement_capability_unavailable/);
  const unsettled=app.achievements.getState('first');
  receive({kind:'response',id:sent.at(-1).id,ok:true,result:{progress:0,unlocked:false,unlockedAt:null,ownerId:'private'}});
  await assert.rejects(unsettled,/invalid_achievement_reply/);
  assert.equal(app.getContext(),null);
  const f=transport(),other=worker.createApp(f.port,{onInit(){}});
  f.receive(init);await flush();
  const requests=Array.from({length:4},()=>other.achievements.getState('first').catch(error=>error.message));
  await assert.rejects(other.achievements.getState('first'),/achievement_request_limit/);
  other.close();
  assert.deepEqual(await Promise.all(requests),Array(4).fill('activity_session_closed'));
});
