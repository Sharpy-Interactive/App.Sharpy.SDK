import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sharpy } from '@sharpichka/sdk';
import { copyJson, localeText, utcTime } from '../dist/core.js';
import { sharpy as activitySdk, Activity } from '@sharpichka/sdk/activities';
import { sharpy as consoleSdk } from '@sharpichka/sdk/console';
import { sharpy as panelSdk, PanelApp } from '@sharpichka/sdk/panels';
import { sharpy as botSdk } from '@sharpichka/sdk/bot';
import { sharpy as tricksSdk } from '@sharpichka/sdk/tricks';
import { sharpy as nodeSdk } from '@sharpichka/sdk/node';

const manifest = JSON.parse(await readFile(new URL('../examples/sharpy.activity.json', import.meta.url), 'utf8'));
const clone = value => JSON.parse(JSON.stringify(value));
const network = { images: [], media: [], http: [] };
const scope = 'playlists:public:count:read';
const makePanel = (options = {}) => {
  const sent = [], errors = [], presses = [], contexts = [];
  const port = { onmessage: null, postMessage(value) { sent.push(value); } };
  const sdk = panelSdk.panels.connect(port, { permissions: [scope], network, onInit: value => contexts.push(value),
    onPress: id => presses.push(id), onError: error => errors.push(error.message), ...options });
  const receive = data => port.onmessage?.({ data });
  const init = () => receive({ kind: 'init', context: { layoutMode: 'grid' } });
  return { sdk, sent, errors, presses, contexts, receive, init, port };
};
test('plain JSON copy rejects prototype fields, accessors and cycles', () => {
  assert.throws(() => copyJson(JSON.parse('{"__proto__":{}}')));
  let accessed = false;
  assert.throws(() => copyJson({ get danger() { accessed = true; return 1; } }));
  assert.equal(accessed, false);
  const cyclic = {}; cyclic.me = cyclic;
  assert.throws(() => copyJson(cyclic));
  assert.throws(() => copyJson('🚀'.repeat(10), 20));
  assert.deepEqual(copyJson({ x: [1, null, false] }), { x: [1, null, false] });
});
test('UTC validator rejects overflow days and non-UTC dates', () => {
  assert.equal(utcTime('2026-02-29T00:00:00Z'), false);
  assert.equal(utcTime('2026-12-28T25:00:00Z'), false);
  assert.equal(utcTime('2026-12-28T00:00:00+00:00'), false);
  assert.equal(utcTime('2026-12-28T00:00:00Z'), true);
});
test('locale data exact, four values required, no empty values', () => {
  assert.equal(localeText({ ru: 'а', en: 'b' }, 100), null);
  assert.equal(localeText({ ru: 'а', en: 'b', be: ' ', uk: 'd' }, 100), null);
});
test('manifest sample validates; eligibility follows UTC window and account', () => {
  const parsed = activitySdk.activities.tryOpenManifest(manifest);
  assert.deepEqual(parsed.toJSON(), manifest);
  assert.equal(parsed.isAvailable(true, Date.parse('2026-12-28T00:00:00Z')), true);
  assert.equal(parsed.isAvailable(false, Date.parse('2026-12-28T00:00:00Z')), false);
  assert.equal(parsed.isAvailable(true, Date.parse(manifest.availability.endsAt)), false);
});
test('activity entrypoints cannot use URL, escapes, encoding, traversal or unreviewed kinds', () => {
  for (const entrypoint of ['https://example.test/a.js', '../a.js', 'src/../a.js', '/a.js', 'a.js?x=1',
    'a.js#x', 'src\\evil.js', 'src/%2e%2e/a.js', 'a.tsx', 'a/b/c/d/e/f/g/h/i.js']) {
    assert.equal(activitySdk.activities.tryOpenManifest({ ...manifest, entrypoint }), null, entrypoint);
  }
  for (const id of ['Bad ID', 'a\n']) assert.equal(activitySdk.activities.tryOpenManifest({ ...manifest, id }), null);
});
test('activity rejects bad view sets, schema drift and invalid schedule', () => {
  for (const patch of [{ views: ['game'] }, { views: ['overview', 'overview'] }, { sdkVersion: '2' },
    { immersiveViews: ['unknown'] }, { launchCommand: 'npm start' }, { requiresAccount: 'false' },
    { availability: { kind: 'seasonal', startsAt: '2027-02-29T00:00:00Z', endsAt: '2027-03-01T00:00:00Z' } }]) {
    assert.equal(activitySdk.activities.tryOpenManifest({ ...manifest, ...patch }), null);
  }
});
test('Console script receives caller-defined actual capabilities only', () => {
  let printed;
  const fn = consoleSdk.runtime.newScript(context => context.bot?.log(context.event?.name ?? 'manual'));
  fn.run({ params: {}, bot: { log: value => { printed = value; } } });
  assert.equal(printed, 'manual');
  assert.equal(fn.run({ params: {} }), undefined);
  assert.deepEqual(consoleSdk.runtime.getHookNames(), ['onChatMessage','onTrackRequested','onTrackStart','onTrackEnd','onDonation','onRewardRedeemed','onPointsRedeem']);
});
test('Panel handshake: pre-init cannot emit; duplicate init invalidates', async () => {
  const { sdk, sent, errors, init, port } = makePanel();
  assert.throws(() => sdk.render({ type: 'text', text: 'hi' }));
  await assert.rejects(sdk.getData(scope));
  assert.deepEqual(sent, []);
  init(); init();
  assert.equal(port.onmessage, null);
  assert.deepEqual(errors, ['invalid_panel_init']);
});
test('Panel context does not expose ungranted identity or unknown fields', () => {
  const { receive, contexts, errors } = makePanel();
  receive({ kind: 'init', context: { layoutMode: 'list', profile: { login: 'test' } } });
  assert.equal(contexts.length, 0);
  assert.deepEqual(errors, ['invalid_panel_context']);
});
test('Panel view validates nodes, button IDs, disabled and stale presses', () => {
  const { sdk, init, sent, receive, presses } = makePanel(); init();
  sdk.render({type:'stack',children:[{type:'button',id:'ok',label:'OK'},{type:'button',id:'disabled',label:'No',disabled:true}]});
  assert.equal(sent[0].kind, 'render');
  receive({kind:'event',id:'ok',action:'press'});
  receive({kind:'event',id:'disabled',action:'press'});
  receive({kind:'event',id:'unknown',action:'press'});
  assert.deepEqual(presses, ['ok']);
  sdk.render({type:'text',text:'next'});
  receive({kind:'event',id:'ok',action:'press'});
  assert.deepEqual(presses, ['ok']);
  assert.throws(() => sdk.render({type:'image',url:'https://example.test/x',alt:'x'}));
  assert.throws(() => sdk.render({type:'html',html:'<script>'}));
  assert.throws(() => sdk.render({type:'row',children:[{type:'button',id:'a',label:'a'},{type:'button',id:'a',label:'b'}]}));
  sdk.close();
});
test('Panel scope uses fixed protocol, denies undeclared scope, matches response', async () => {
  const { sdk, init, sent, receive } = makePanel(); init();
  await assert.rejects(sdk.getData('blog:drafts:count:read'));
  const pending = sdk.getData(scope);
  assert.deepEqual(sent[0], {kind:'scope',id:'sdk-1',scope});
  receive({kind:'response',id:'unrelated',ok:true,result:{scope,data:{count:99}}});
  receive({kind:'response',id:'sdk-1',ok:true,result:{scope,data:{count:7}}});
  assert.deepEqual(await pending,{count:7});
  sdk.close();
});
test('Panel rejects wrong scope response, extra data and missing review grants', async () => {
  const { sdk, init, receive } = makePanel(); init();
  let pending = sdk.getData(scope);
  receive({kind:'response',id:'sdk-1',ok:true,result:{scope:'blog:drafts:count:read',data:{count:2}}});
  await assert.rejects(pending,/invalid_panel_response/);
  pending = sdk.getData(scope);
  receive({kind:'response',id:'sdk-2',ok:true,result:{scope,data:{count:2,secret:'bad'}}});
  await assert.rejects(pending,/invalid_panel_response/);
  sdk.close();
});
test('Panel network exact destination and method; no undeclared requests', async () => {
  const url = 'https://example.test/api';
  const { sdk, sent, receive, init } = makePanel({network:{images:[],media:[],http:[{url,methods:['GET']}]}}); init();
  await assert.rejects(sdk.requestHttp(url+'?x=1')); await assert.rejects(sdk.requestHttp(url,'POST','{}'));
  const result = sdk.requestHttp(url);
  assert.deepEqual(sent.at(-1),{kind:'request',id:'sdk-3',request:{kind:'http',url,method:'GET'}});
  receive({kind:'response',id:'sdk-3',ok:true,result:{mime:'text/plain',text:'ok'}});
  assert.deepEqual(await result,{mime:'text/plain',text:'ok'});
  sdk.close();
});
test('Panel with sensitive scope cannot call network even if declared', async () => {
  const { sdk, init, sent } = makePanel({permissions:['blog:drafts:count:read'],network:{images:[],media:[],http:[{url:'https://example.test/',methods:['GET']}]}}); init();
  await assert.rejects(sdk.requestHttp('https://example.test/'),/panel_network_denied/);
  assert.equal(sent.length,0); sdk.close();
});
test('Panel limits concurrency; dispose rejects all pending and ignores late replies', async () => {
  const { sdk, init, sent, port } = makePanel(); init();
  const p = Array.from({length:4},()=>sdk.getData(scope));
  const settled=Promise.allSettled(p);
  await assert.rejects(sdk.getData(scope));
  sdk.close(); assert.equal(port.onmessage,null);
  assert.equal(sent.length,4); assert((await settled).every(x=>x.status==='rejected'));
});
const credential = 'sharpybot_' + '0'.repeat(64);
const reply = value => Response.json(value);
test('Bot uses only dedicated fixed connector and exact assignment contract', async () => {
  const requests=[];
  const client=botSdk.bot.connect({botId:'demo-bot',credential,fetch:async(url,init)=>{
    requests.push({url,init});
    return reply({botId:'demo-bot',pollAfterMs:30000,channels:[{channel:'sample',config:{commandPrefix:'!',minRepetitions:5}}]});
  }});
  assert.equal((await client.getAssignments()).channels[0].channel,'sample');
  assert.equal(requests[0].url,'https://api.sharpichka.ru/api/marketplace/connector/assignments');
  assert.equal(requests[0].init.headers.authorization,'Bearer '+credential);
  assert.equal(requests[0].init.redirect,'error'); assert.equal(requests[0].init.credentials,'omit');
  assert.equal(JSON.stringify(client).includes(credential),false);
});
test('Bot rejects different identity, bad assignment, reserved connector identity', async () => {
  assert.throws(()=>botSdk.bot.connect({botId:'sharpy-sniffer',credential}));
  assert.throws(()=>botSdk.bot.connect({botId:'demo-bot',credential:'bad'}));
  const client=botSdk.bot.connect({botId:'demo-bot',credential,fetch:async()=>reply({botId:'other-bot',pollAfterMs:30000,channels:[]})});
  await assert.rejects(client.getAssignments(),/invalid_bot_assignments/);
});
test('Bot event and presence only exact validated requests and checked acknowledgements', async () => {
  const requests=[];
  const client=botSdk.bot.connect({botId:'demo-bot',credential,fetch:async(url,init)=>{
    requests.push([url,JSON.parse(init.body)]);
    return reply(url.endsWith('/presence')?{ok:true,channels:1}:{ok:true});
  }});
  await assert.rejects(client.reportEvent({kind:'command'})); await assert.rejects(client.reportEvent({kind:'exec',channel:'sample'}));
  await assert.rejects(client.updatePresence(['sample','sample']));
  await client.reportEvent({kind:'heartbeat',channel:'sample'});
  assert.equal(await client.updatePresence(['sample']),1);
  assert.equal(requests.length,2);
  assert.deepEqual(requests[0][1],{kind:'heartbeat',channel:'sample'});
  assert.deepEqual(requests[1][1],{channels:['sample']});
});
test('Bot provider errors do not leak credentials or trigger retry', async () => {
  let count=0; const client=botSdk.bot.connect({botId:'demo-bot',credential,fetch:async()=>{ count++; throw new Error(credential); }});
  await assert.rejects(client.getAssignments(),/^Error: bot_connector_failed$/); assert.equal(count,1);
});
test('Tricks config rejects remote hosts and invalid token/port', () => {
  const cfg={version:1,port:12345,token:'0'.repeat(64)};
  const preview = tricksSdk.tricks.connect(cfg);
  assert.deepEqual(preview.getSupportedEvents(), ['game.started','game.ended','game.achievement']);
  assert.throws(() => tricksSdk.tricks.connect({...cfg,host:'remote.test'}), /invalid_game_preview_config/);
  assert.throws(() => tricksSdk.tricks.connect({...cfg,port:0}), /invalid_game_preview_config/);
  preview.close();
});
test('Tricks sends only existing diagnostic event envelope to loopback', async () => {
  const cfg={version:1,port:12345,token:'0'.repeat(64)};
  const calls=[]; let now=0;
  const client=tricksSdk.tricks.connect(cfg,{now:()=>now,fetch:async(url,init)=>{calls.push([url,JSON.parse(init.body),init.redirect]);return new Response(null,{status:204});}});
  assert.equal(await client.reportEvent('game.started'),true);
  assert.equal(await client.reportEvent('game.ended'),false);
  now=1000; assert.equal(await client.reportEvent('game.achievement'),true);
  assert.deepEqual(calls[0],['http://127.0.0.1:12345/sdk/v1/events',{version:1,sequence:1,event:'game.started',auth:{token:cfg.token}},'error']);
  await assert.rejects(client.reportEvent('game.exec')); now=180000; assert.equal(await client.reportEvent('game.ended'),false);
  client.close(); assert.equal(await client.reportEvent('game.ended'),false);
});
test('Tricks failure consumes sequence/interval, no automatic retry', async () => {
  const seq=[]; let now=0;
  const client=tricksSdk.tricks.connect({version:1,port:12345,token:'0'.repeat(64)}, {now:()=>now,fetch:async(_url,init)=>{seq.push(JSON.parse(init.body).sequence);throw new Error('offline');}});
  assert.equal(await client.reportEvent('game.started'),false);
  assert.equal(await client.reportEvent('game.ended'),false);
  now=1000; assert.equal(await client.reportEvent('game.ended'),false); assert.deepEqual(seq,[1,2]);
});
test('Tricks actual Node HTTP transport sends the bounded envelope without browser Origin', async () => {
  const {createServer}=await import('node:http');
  const seen=[];
  const server=createServer((req,res)=>{
    let body='';
    req.on('data',chunk=>{body+=chunk;});
    req.on('end',()=>{
      seen.push({url:req.url,headers:req.headers,body:JSON.parse(body),size:Buffer.byteLength(body)});
      res.writeHead(204,{'Content-Length':'0','Connection':'close'});res.end();
    });
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  try {
    const {port}=server.address();
    const token='0'.repeat(64);
    const client=tricksSdk.tricks.connect({version:1,port,token});
    assert.equal(await client.reportEvent('game.started'),true);
    assert.equal(seen.length,1);
    assert.equal(seen[0].url,'/sdk/v1/events');
    assert.equal(seen[0].headers.host,'127.0.0.1:'+port);
    assert.equal(seen[0].headers.origin,undefined);
    assert.equal(seen[0].headers['content-type'],'application/json');
    assert.equal(Number(seen[0].headers['content-length']),seen[0].size);
    assert.deepEqual(seen[0].body,{version:1,sequence:1,event:'game.started',auth:{token}});
  } finally { await new Promise(resolve=>server.close(resolve)); }
});

test('lowercase browser and Node namespaces expose only appropriate services, no legacy factories', async () => {
  const root=await import('@sharpichka/sdk');
  assert.equal(root.sharpy.activities, activitySdk.activities);
  assert.equal(root.sharpy.runtime, consoleSdk.runtime);
  assert.equal(root.sharpy.panels, panelSdk.panels);
  assert.deepEqual(Object.keys(root.sharpy).sort(), ['achievements','activities','panels','permissions','player','queue','runtime','state','version']);
  assert.deepEqual(Object.keys(nodeSdk).sort(), ['achievements','bot','permissions','player','queue','state','tricks']);
  assert.equal(nodeSdk.bot,botSdk.bot); assert.equal(nodeSdk.tricks,tricksSdk.tricks);
  for (const [module, name] of [
    [root,'Sharpy'], [root,'copyJson'],[root,'createBotClient'],[root,'createGamePreview'],
    [await import('@sharpichka/sdk/activities'),'Activities'],
    [await import('@sharpichka/sdk/activities'),'parseActivityManifest'],
    [await import('@sharpichka/sdk/console'),'Console'], [await import('@sharpichka/sdk/console'),'defineConsoleScript'],
    [await import('@sharpichka/sdk/panels'),'Panels'], [await import('@sharpichka/sdk/panels'),'createPanelSdk'],
    [await import('@sharpichka/sdk/bot'),'SharpyBot'], [await import('@sharpichka/sdk/bot'),'createBotClient'],
    [await import('@sharpichka/sdk/tricks'),'SharpyTricks'], [await import('@sharpichka/sdk/tricks'),'createGamePreview'],
  ]) assert.equal(Object.hasOwn(module,name), false);
});
test('fluent activity builder serializes the exact same wire shape; no mutating source', () => {
  const builder=sharpy.activities.newActivity(manifest.id)
    .setName(manifest.name).setDescription(manifest.description)
    .setEntrypoint(manifest.entrypoint).setViews(manifest.views)
    .setImmersiveViews(manifest.immersiveViews).setScopes(manifest.scopes)
    .setSeasonal(manifest.availability.startsAt,manifest.availability.endsAt);
  const activity=builder.build();
  assert(activity instanceof Activity);
  assert.deepEqual(JSON.parse(JSON.stringify(activity)),manifest);
  assert.equal(activity.getName('ru'),manifest.name.ru);
  const json=activity.toJSON(); json.views[0]='changed';json.availability.endsAt='changed';
  assert.deepEqual(activity.toJSON(),manifest);
  builder.setPermanent(); assert.deepEqual(builder.build().getAvailability(),{kind:'permanent'});
  assert.equal(activity.getAvailability().kind,'seasonal');
  for (const id of ['sbr', 'all']) {
    assert.equal(sharpy.activities.newActivity(id).setName(manifest.name)
      .setDescription(manifest.description).setEntrypoint(manifest.entrypoint).build().getId(), id);
  }
});
test('Panel fluent builder renders identical protocol using callback-provided app', () => {
  let appFromInit;
  const {sdk,receive,init,sent}=makePanel({onInit(context,app){
    appFromInit=app;
    assert.equal(app.getContext(),context);
    assert.equal(app.render(sharpy.panels.newStack().addHeading('Welcome').addNode(
      sharpy.panels.newRow().addText('Tap').addButton('start','Start')
    )),app);
  }});
  assert.equal(sdk.getContext(),null);init();
  assert(appFromInit instanceof PanelApp);assert.equal(appFromInit,sdk);
  assert.deepEqual(sent[0],{kind:'render',view:{type:'stack',children:[
    {type:'heading',text:'Welcome'},{type:'row',children:[
      {type:'text',text:'Tap'},{type:'button',id:'start',label:'Start'}
    ]}
  ]}});
  sdk.close();assert.equal(sdk.getContext(),null);
});
test('server-only class private fields cannot be serialized or enumerated', async () => {
  const bot=botSdk.bot.connect({botId:'demo-bot',credential,fetch:async()=>reply({ok:true})});
  assert.deepEqual(Object.keys(bot),[]);assert.equal(JSON.stringify(bot),'{}');
  assert.equal(bot.getId(),'demo-bot');
  const games=tricksSdk.tricks.connect({version:1,port:12345,token:'0'.repeat(64)}, {fetch:async()=>new Response(null,{status:204})});
  assert.deepEqual(Object.keys(games),[]);assert.equal(JSON.stringify(games),'{}');
  assert.equal(await games.reportStarted(),true);games.close();
});
test('Console API has the 26 exact scoped bindings, hook listeners and no legacy namespaces', () => {
  const bindings=consoleSdk.runtime.getSandboxBindings();
  const declaration=consoleSdk.runtime.getSandboxDeclarations();
  const bySource=new Map(bindings.map(item=>[item.source,item.path]));
  assert.equal(bySource.size,26);
  assert.deepEqual(bySource.get('queue'),['queue']);
  assert.deepEqual(bySource.get('kv'),['storage','local']);
  assert.deepEqual(bySource.get('event'),['runtime','event']);
  assert.deepEqual(bySource.get('message'),['runtime','message']);
  assert.deepEqual(bySource.get('sleep'),['runtime','sleep']);
  for (const forbidden of ['serviceActor','getService','registerService','services','window','constructor','fetch','process','api','wait']) {
    assert.equal(bySource.has(forbidden), false);
  }
  for(const path of bySource.values()) assert(declaration.includes('readonly '+path.at(-1)+':'));
  assert.match(declaration,/declare const sharpy: \{/);
  assert.match(declaration,/readonly storage: \{\s+readonly local: Kv;/);
  assert.match(declaration,/readonly runtime: \{/);
  assert.match(declaration,/readonly points: Points;/);
  for(const hook of consoleSdk.runtime.getHookNames()) assert(declaration.includes('readonly '+hook+': HookListener<"'+hook+'">'));
  assert.match(declaration,/addListener\(callback: HookCallback<K>\): void;/);
  assert.match(declaration,/removeListener\(callback: HookCallback<K>\): void;/);
  assert.match(declaration,/hasListener\(callback: HookCallback<K>\): boolean;/);
  const ambientValues=[...declaration.matchAll(/^declare (?:const|let|var|function) ([A-Za-z_$][\w$]*)/gm)].map(match=>match[1]);
  assert.deepEqual(ambientValues,['sharpy']);
  assert(!/readonly \w+: typeof /m.test(declaration));
  bindings[0].path.push('forbidden'); bindings.length=0;
  assert.equal(consoleSdk.runtime.getSandboxBindings().length,26);
  assert.deepEqual(consoleSdk.runtime.getSandboxBindings()[0].path,['track']);
});
test('capability manifest validates actual panel scopes, network and heights without issuing grants', () => {
  const data={permissions:[scope],runtime:{network:{images:[],media:[],http:[{url:'https://example.test/',methods:['GET']}]},panelHeights:{list:360,grid:560}}};
  assert.deepEqual(sharpy.panels.validateCapabilities(data),{...data,sensitiveRationales:[]});
  assert.equal(sharpy.panels.validateCapabilities({...data,permissions:['users:email:read']}),null);
  assert.equal(sharpy.panels.validateCapabilities({...data,runtime:{...data.runtime,panelHeights:{list:100,grid:560}}}),null);
  assert.equal(sharpy.panels.validateCapabilities({...data,permissions:[scope,scope]}),null);
  assert.equal(sharpy.panels.validateCapabilities({...data,grant:'approved'}),null);
});
test('sensitive manifest requires exact explanation; network forbidden; validated manifest is defensive copy', () => {
  const sensitiveScope='blog:drafts:count:read';
  const base={permissions:[sensitiveScope],runtime:{network:{images:[],media:[],http:[]},panelHeights:{list:360,grid:360}}};
  assert.equal(sharpy.panels.validateCapabilities(base),null);
  const explained={...base,sensitiveRationales:[{scope:sensitiveScope,reason:'Count drafts',where:'Owner panel'}]};
  const parsed=sharpy.panels.validateCapabilities(explained);
  assert.deepEqual(parsed,explained); parsed.runtime.panelHeights.list=400;
  assert.equal(explained.runtime.panelHeights.list,360);
  assert.equal(sharpy.panels.validateCapabilities({...explained,runtime:{...base.runtime,network:{images:['https://example.test/'],media:[],http:[]}}}),null);
  assert.equal(sharpy.panels.validateCapabilities({...explained,sensitiveRationales:[{scope:sensitiveScope,reason:' ',where:'Owner panel'}]}),null);
});

test('activities network allowlist is optional, exact and copied', () => {
  const absent = activitySdk.activities.openManifest(manifest);
  assert.deepEqual(absent.toJSON(), manifest);
  assert.deepEqual(absent.getNetwork(), {images:[],media:[],http:[]});
  const empty = {images:[],media:[],http:[]};
  assert.deepEqual(activitySdk.activities.openManifest({...manifest,network:empty}).toJSON().network, empty);
  const allow = {images:['https://example.com/image.png'],media:['https://example.com/file.mp4'],http:[{url:'https://example.com/api',methods:['GET','POST']}]};
  const activity = activitySdk.activities.openManifest({...manifest,network:allow});
  allow.images.length = 0;
  const clone = activity.getNetwork();
  clone.http[0].methods.length = 0;
  assert.equal(activity.toJSON().network.images.length,1);
  assert.deepEqual(activity.getNetwork().http[0].methods,['GET','POST']);
  for (const network of [undefined,null,{}, {images:[],media:[],http:[],extra:true},
    {...empty,images:['http://example.com/a']},{...empty,media:['https://u:p@example.com/a']},
    {...empty,http:[{url:'https://example.com/api#hash',methods:['GET']}]},
    {...empty,http:[{url:'https://example.com/api',methods:['DELETE']}]},
    {...empty,images:Array.from({length:21},(_,i)=>'https://example.com/'+i)},
    {...empty,images:Array(1)}, {...empty,http:[{url:'https://example.com/api',methods:Array(1)}]},
  ]) assert.equal(activitySdk.activities.tryOpenManifest({...manifest,network}),null);
  const builder = activitySdk.activities.newActivity('demo-net').setName(manifest.name).setDescription(manifest.description)
    .setEntrypoint(manifest.entrypoint).setNetwork(empty);
  assert.deepEqual(builder.build().getNetwork(),empty);
  assert.equal(Object.hasOwn(builder.clearNetwork().build().toJSON(),'network'),false);
});

test('Panel all-public achievement definitions paginate; profile-selected progress is distinct and bounded', async () => {
  const definitionScope='achievements:definitions:read:all', progressScope='achievements:progress:read:profile';
  const { sdk, init, sent, receive }=makePanel({permissions:[definitionScope,progressScope]}); init();
  await assert.rejects(sdk.getData('achievements:progress:read:self'),/panel_scope_denied/);
  await assert.rejects(sdk.getData(progressScope,{cursor:'cursor'}),/invalid/);
  for(const cursor of ['', '../private', 'x'.repeat(129)]) await assert.rejects(sdk.getData(definitionScope,{cursor}),/invalid/);
  const defs=sdk.getData(definitionScope,{cursor:'achievement-1'});
  assert.deepEqual(sent[0],{kind:'scope',id:'sdk-1',scope:definitionScope,cursor:'achievement-1'});
  const data={items:[{id:'achievement-2',title:'Second',description:'Public metadata'}],nextCursor:'achievement-2'};
  receive({kind:'response',id:'sdk-1',ok:true,result:{scope:definitionScope,data}});
  assert.deepEqual(await defs,data);
  const progress=sdk.getData(progressScope);
  assert.deepEqual(sent[1],{kind:'scope',id:'sdk-2',scope:progressScope});
  const visible={items:[{id:'achievement-2',unlockedAt:'2026-01-01T00:00:00.000Z'}]};
  receive({kind:'response',id:'sdk-2',ok:true,result:{scope:progressScope,data:visible}});
  assert.deepEqual(await progress,visible);
  for(const bad of [{...data,accountId:'private'},{...data,items:[{...data.items[0],secret:true}]},{...data,items:[data.items[0],data.items[0]]},{...data,nextCursor:'../../private'}]){
    const pending=sdk.getData(definitionScope); const id=sent.at(-1).id;
    receive({kind:'response',id,ok:true,result:{scope:definitionScope,data:bad}}); await assert.rejects(pending,/invalid_panel_response/);
  }
  const pending=sdk.getData(progressScope);
  receive({kind:'response',id:sent.at(-1).id,ok:true,result:{scope:progressScope,data:{items:[{id:'achievement-2',unlockedAt:'yesterday'}]}}});
  await assert.rejects(pending,/invalid_panel_response/); sdk.close();
});
