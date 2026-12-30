import test from 'node:test';
import assert from 'node:assert/strict';
import panels from '../dist/panels.js';
import { runtimeScopeResponse } from '../dist/panel-wire.js';
const emptyNetwork = {images:[],media:[],http:[]};
const achievement = {id:'frontier_gold',title:'Gold',description:'Finish',ownerPercent:1.2};
const card = {id:'card-demo',title:'Card',issuer:'demo',rarity:'rare',rating:'sfw'};
const projections = {
  'premium:own:read': {active:false},
  'achievements:public:read': {items:[achievement]},
  'cards:showcase:read': {items:[card]},
  'cards:showcase:own:read': {items:[card],visible:false},
  'sbr:leaderboard:read': {result:{rank:1,elapsedMs:1240,medal:'gold'}},
  'sbr:history:read': {runs:[{runNumber:1,status:'completed',elapsedMs:1240,medal:'gold'}]},
  'profile:statistics:read': {metrics:[{id:'public-playlists',value:1}]},
  'profile:statistics:own:read': {metrics:[{id:'history',value:3}]}
};
test('real portable panel scopes roundtrip only minimal exact projections',()=>{
  for(const [scope,data] of Object.entries(projections)){
    assert(panels.getScopes().includes(scope));
    assert.deepEqual(runtimeScopeResponse({scope,data},scope),data);
    assert.equal(runtimeScopeResponse({scope,data:{...data,privateId:'secret'}},scope),null);
  }
  assert.equal(runtimeScopeResponse({scope:'achievements:public:read',data:{items:[{...achievement,iconUrl:'https://example.test/'}]}},'achievements:public:read'),null);
  assert.equal(runtimeScopeResponse({scope:'cards:showcase:read',data:{items:[card,card]}},'cards:showcase:read'),null);
  assert.equal(runtimeScopeResponse({scope:'cards:showcase:read',data:{items:[{...card,id:'one\n'}]}},'cards:showcase:read'),null);
  const items=[];
  Object.defineProperty(items,0,{enumerable:true,get(){assert.fail('getter invoked')}});
  assert.equal(runtimeScopeResponse({scope:'cards:showcase:read',data:{items}},'cards:showcase:read'),null);
  assert.equal(runtimeScopeResponse({scope:'profile:statistics:read',data:{metrics:[{id:'history',value:3}]}},'profile:statistics:read'),null);
  assert.equal(runtimeScopeResponse({scope:'profile:statistics:own:read',data:{metrics:[{id:'public-playlists',value:3}]}},'profile:statistics:own:read'),null);
  assert.equal(runtimeScopeResponse({scope:'sbr:leaderboard:read',data:{result:{rank:11,elapsedMs:1,medal:'gold'}}},'sbr:leaderboard:read'),null);
});
test('grant-aware worker context is a verified subset, never escalates optional scopes',async()=>{
  const publicScope='profile:statistics:read', own='profile:statistics:own:read';
  const sent=[];
  const port={onmessage:null,postMessage(message){sent.push(message)}};
  let context;
  const app=panels.connect(port,{network:emptyNetwork,permissions:[publicScope,own],onInit(value){context=value}});
  port.onmessage({data:{kind:'init',context:{layoutMode:'grid',grantedScopes:[publicScope]}}});
  assert.deepEqual(context.grantedScopes,[publicScope]);
  assert.equal(app.hasDeclaredScope(own),true);
  assert.equal(app.hasGrantedScope(own),false);
  await assert.rejects(app.getData(own),/panel_scope_denied/);
  const read=app.getData(publicScope);
  assert.equal(sent.at(-1).scope,publicScope);
  port.onmessage({data:{kind:'response',id:sent.at(-1).id,ok:true,result:{scope:publicScope,data:projections[publicScope]}}});
  assert.deepEqual(await read,projections[publicScope]);
  app.close();
  const invalid={onmessage:null,postMessage(){}};
  let error;
  panels.connect(invalid,{network:emptyNetwork,permissions:[publicScope],onInit(){assert.fail()},onError(value){error=value}});
  invalid.onmessage({data:{kind:'init',context:{layoutMode:'list',grantedScopes:[own]}}});
  assert.equal(error.message,'invalid_panel_context');
});
test('owner projections are sensitive and cannot be paired with external networking',()=>{
  const scope='sbr:history:read';
  const base={permissions:[scope],runtime:{network:emptyNetwork,panelHeights:{list:200,grid:720}}};
  assert.equal(panels.validateCapabilities(base),null);
  const explained={...base,sensitiveRationales:[{scope,reason:'Own history',where:'History view'}]};
  assert(panels.validateCapabilities(explained));
  assert.equal(panels.validateCapabilities({...explained,runtime:{...base.runtime,network:{...emptyNetwork,images:['https://example.com/image.png']}}}),null);
});

test('Premium declaration requires rationale, disallows networking and never authorizes or selects another account',async()=>{
 const scope='premium:own:read';
 const base={permissions:[scope],runtime:{network:emptyNetwork,panelHeights:{list:200,grid:720}}};
 const explained={...base,sensitiveRationales:[{scope,reason:'Own Premium status',where:'Owner panel'}]};
 assert.equal(panels.validateCapabilities(base),null);
 assert(panels.validateCapabilities(explained));
 assert.equal(panels.validateCapabilities({...explained,runtime:{...base.runtime,network:{...emptyNetwork,http:['https://example.com/']}}}),null);
 for(const data of [{active:1},{active:true,userId:'me'},{active:true,expiresAt:'2027-01-01'},{}]) assert.equal(runtimeScopeResponse({scope,data},scope),null);
 const sent=[];
 const port={onmessage:null,postMessage(message){sent.push(message)}};
 const app=panels.connect(port,{network:emptyNetwork,permissions:[scope],onInit(){}});
 port.onmessage({data:{kind:'init',context:{layoutMode:'grid',grantedScopes:[]}}});
 await assert.rejects(app.getData(scope),/panel_scope_denied/);
 assert.equal(sent.some(m=>m.kind==='scope'),false);
 app.close();
});
