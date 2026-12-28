import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { copyJson, localeText, utcTime } from '@sharpichka/sdk';
import { parseActivityManifest, activityAvailable } from '@sharpichka/sdk/activities';
import { defineConsoleScript, LOWCODE_HOOKS } from '@sharpichka/sdk/console';
import { createPanelSdk } from '@sharpichka/sdk/panels';
import { createBotClient } from '@sharpichka/sdk/bot';
import { createGamePreview, parseGamePreviewConfig } from '@sharpichka/sdk/tricks';

const manifest = JSON.parse(await readFile(new URL('../examples/sharpy.activity.json', import.meta.url), 'utf8'));
const clone = value => JSON.parse(JSON.stringify(value));
const network = { images: [], media: [], http: [] };
const scope = 'playlists:public:count:read';
const makePanel = (options = {}) => {
  const sent = [], errors = [], presses = [], contexts = [];
  const port = { onmessage: null, postMessage(value) { sent.push(value); } };
  const sdk = createPanelSdk(port, { permissions: [scope], network, onInit: value => contexts.push(value),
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
  const parsed = parseActivityManifest(manifest);
  assert.deepEqual(parsed, manifest);
  assert.equal(activityAvailable(parsed, true, Date.parse('2026-12-28T00:00:00Z')), true);
  assert.equal(activityAvailable(parsed, false, Date.parse('2026-12-28T00:00:00Z')), false);
  assert.equal(activityAvailable(parsed, true, Date.parse(manifest.availability.endsAt)), false);
});
test('activity entrypoints cannot use URL, escapes, encoding, traversal or unreviewed kinds', () => {
  for (const entrypoint of ['https://example.test/a.js', '../a.js', 'src/../a.js', '/a.js', 'a.js?x=1',
    'a.js#x', 'src\\evil.js', 'src/%2e%2e/a.js', 'a.tsx', 'a/b/c/d/e/f/g/h/i.js']) {
    assert.equal(parseActivityManifest({ ...manifest, entrypoint }), null, entrypoint);
  }
  for (const id of ['sbr', 'all', 'Bad ID', 'a\n']) assert.equal(parseActivityManifest({ ...manifest, id }), null);
});
test('activity rejects bad view sets, schema drift and invalid schedule', () => {
  for (const patch of [{ views: ['game'] }, { views: ['overview', 'overview'] }, { sdkVersion: '2' },
    { immersiveViews: ['unknown'] }, { launchCommand: 'npm start' }, { requiresAccount: 'false' },
    { availability: { kind: 'seasonal', startsAt: '2027-02-29T00:00:00Z', endsAt: '2027-03-01T00:00:00Z' } }]) {
    assert.equal(parseActivityManifest({ ...manifest, ...patch }), null);
  }
});
test('Console script receives caller-defined actual capabilities only', () => {
  let printed;
  const fn = defineConsoleScript(context => context.bot?.log(context.event?.name ?? 'manual'));
  fn({ params: {}, bot: { log: value => { printed = value; } } });
  assert.equal(printed, 'manual');
  assert.equal(fn({ params: {} }), undefined);
  assert.deepEqual(LOWCODE_HOOKS, ['onChatMessage','onTrackRequested','onTrackStart','onTrackEnd','onDonation','onRewardRedeemed','onPointsRedeem']);
});
test('Panel handshake: pre-init cannot emit; duplicate init invalidates', async () => {
  const { sdk, sent, errors, init, port } = makePanel();
  assert.throws(() => sdk.render({ type: 'text', text: 'hi' }));
  await assert.rejects(sdk.scope(scope));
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
  sdk.dispose();
});
test('Panel scope uses fixed protocol, denies undeclared scope, matches response', async () => {
  const { sdk, init, sent, receive } = makePanel(); init();
  await assert.rejects(sdk.scope('blog:drafts:count:read'));
  const pending = sdk.scope(scope);
  assert.deepEqual(sent[0], {kind:'scope',id:'sdk-1',scope});
  receive({kind:'response',id:'unrelated',ok:true,result:{scope,data:{count:99}}});
  receive({kind:'response',id:'sdk-1',ok:true,result:{scope,data:{count:7}}});
  assert.deepEqual(await pending,{count:7});
  sdk.dispose();
});
test('Panel rejects wrong scope response, extra data and missing review grants', async () => {
  const { sdk, init, receive } = makePanel(); init();
  let pending = sdk.scope(scope);
  receive({kind:'response',id:'sdk-1',ok:true,result:{scope:'blog:drafts:count:read',data:{count:2}}});
  await assert.rejects(pending,/invalid_panel_response/);
  pending = sdk.scope(scope);
  receive({kind:'response',id:'sdk-2',ok:true,result:{scope,data:{count:2,secret:'bad'}}});
  await assert.rejects(pending,/invalid_panel_response/);
  sdk.dispose();
});
test('Panel network exact destination and method; no undeclared requests', async () => {
  const url = 'https://example.test/api';
  const { sdk, sent, receive, init } = makePanel({network:{images:[],media:[],http:[{url,methods:['GET']}]}}); init();
  await assert.rejects(sdk.http(url+'?x=1')); await assert.rejects(sdk.http(url,'POST','{}'));
  const result = sdk.http(url);
  assert.deepEqual(sent.at(-1),{kind:'request',id:'sdk-3',request:{kind:'http',url,method:'GET'}});
  receive({kind:'response',id:'sdk-3',ok:true,result:{mime:'text/plain',text:'ok'}});
  assert.deepEqual(await result,{mime:'text/plain',text:'ok'});
  sdk.dispose();
});
test('Panel with sensitive scope cannot call network even if declared', async () => {
  const { sdk, init, sent } = makePanel({permissions:['blog:drafts:count:read'],network:{images:[],media:[],http:[{url:'https://example.test/',methods:['GET']}]}}); init();
  await assert.rejects(sdk.http('https://example.test/'),/panel_network_denied/);
  assert.equal(sent.length,0); sdk.dispose();
});
test('Panel limits concurrency; dispose rejects all pending and ignores late replies', async () => {
  const { sdk, init, sent, port } = makePanel(); init();
  const p = Array.from({length:4},()=>sdk.scope(scope));
  const settled=Promise.allSettled(p);
  await assert.rejects(sdk.scope(scope));
  sdk.dispose(); assert.equal(port.onmessage,null);
  assert.equal(sent.length,4); assert((await settled).every(x=>x.status==='rejected'));
});
const credential = 'sharpybot_' + '0'.repeat(64);
const reply = value => Response.json(value);
test('Bot uses only dedicated fixed connector and exact assignment contract', async () => {
  const requests=[];
  const client=createBotClient({botId:'demo-bot',credential,fetch:async(url,init)=>{
    requests.push({url,init});
    return reply({botId:'demo-bot',pollAfterMs:30000,channels:[{channel:'sample',config:{commandPrefix:'!',minRepetitions:5}}]});
  }});
  assert.equal((await client.assignments()).channels[0].channel,'sample');
  assert.equal(requests[0].url,'https://api.sharpichka.ru/api/marketplace/connector/assignments');
  assert.equal(requests[0].init.headers.authorization,'Bearer '+credential);
  assert.equal(requests[0].init.redirect,'error'); assert.equal(requests[0].init.credentials,'omit');
  assert.equal(JSON.stringify(client).includes(credential),false);
});
test('Bot rejects different identity, bad assignment, reserved connector identity', async () => {
  assert.throws(()=>createBotClient({botId:'sharpy-sniffer',credential}));
  assert.throws(()=>createBotClient({botId:'demo-bot',credential:'bad'}));
  const client=createBotClient({botId:'demo-bot',credential,fetch:async()=>reply({botId:'other-bot',pollAfterMs:30000,channels:[]})});
  await assert.rejects(client.assignments(),/invalid_bot_assignments/);
});
test('Bot event and presence only exact validated requests and checked acknowledgements', async () => {
  const requests=[];
  const client=createBotClient({botId:'demo-bot',credential,fetch:async(url,init)=>{
    requests.push([url,JSON.parse(init.body)]);
    return reply(url.endsWith('/presence')?{ok:true,channels:1}:{ok:true});
  }});
  await assert.rejects(client.event({kind:'command'})); await assert.rejects(client.event({kind:'exec',channel:'sample'}));
  await assert.rejects(client.presence(['sample','sample']));
  await client.event({kind:'heartbeat',channel:'sample'});
  assert.equal(await client.presence(['sample']),1);
  assert.equal(requests.length,2);
  assert.deepEqual(requests[0][1],{kind:'heartbeat',channel:'sample'});
  assert.deepEqual(requests[1][1],{channels:['sample']});
});
test('Bot provider errors do not leak credentials or trigger retry', async () => {
  let count=0; const client=createBotClient({botId:'demo-bot',credential,fetch:async()=>{ count++; throw new Error(credential); }});
  await assert.rejects(client.assignments(),/^Error: bot_connector_failed$/); assert.equal(count,1);
});
test('Tricks config rejects remote hosts and invalid token/port', () => {
  const cfg={version:1,port:12345,token:'0'.repeat(64)};
  assert.deepEqual(parseGamePreviewConfig(cfg),cfg);
  assert.equal(parseGamePreviewConfig({...cfg,host:'remote.test'}),null);
  assert.equal(parseGamePreviewConfig({...cfg,port:0}),null);
});
test('Tricks sends only existing diagnostic event envelope to loopback', async () => {
  const cfg={version:1,port:12345,token:'0'.repeat(64)};
  const calls=[]; let now=0;
  const client=createGamePreview(cfg,{now:()=>now,fetch:async(url,init)=>{calls.push([url,JSON.parse(init.body),init.redirect]);return new Response(null,{status:204});}});
  assert.equal(await client.emit('game.started'),true);
  assert.equal(await client.emit('game.ended'),false);
  now=1000; assert.equal(await client.emit('game.achievement'),true);
  assert.deepEqual(calls[0],['http://127.0.0.1:12345/sdk/v1/events',{version:1,sequence:1,event:'game.started',auth:{token:cfg.token}},'error']);
  await assert.rejects(client.emit('game.exec')); now=180000; assert.equal(await client.emit('game.ended'),false);
  client.dispose(); assert.equal(await client.emit('game.ended'),false);
});
test('Tricks failure consumes sequence/interval, no automatic retry', async () => {
  const seq=[]; let now=0;
  const client=createGamePreview({version:1,port:12345,token:'0'.repeat(64)}, {now:()=>now,fetch:async(_url,init)=>{seq.push(JSON.parse(init.body).sequence);throw new Error('offline');}});
  assert.equal(await client.emit('game.started'),false);
  assert.equal(await client.emit('game.ended'),false);
  now=1000; assert.equal(await client.emit('game.ended'),false); assert.deepEqual(seq,[1,2]);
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
    const client=createGamePreview({version:1,port,token});
    assert.equal(await client.emit('game.started'),true);
    assert.equal(seen.length,1);
    assert.equal(seen[0].url,'/sdk/v1/events');
    assert.equal(seen[0].headers.host,'127.0.0.1:'+port);
    assert.equal(seen[0].headers.origin,undefined);
    assert.equal(seen[0].headers['content-type'],'application/json');
    assert.equal(Number(seen[0].headers['content-length']),seen[0].size);
    assert.deepEqual(seen[0].body,{version:1,sequence:1,event:'game.started',auth:{token}});
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
