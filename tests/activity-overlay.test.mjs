import test from 'node:test';
import assert from 'node:assert/strict';
import overlay, { isActivityAnchorId, parseActivityEffectCommand, parseActivityGesture, quantizeActivityGesturePoint } from '@sharpichka/sdk/activity-overlay';
const effect = {kind:'effect',id:'pulse-1',anchorId:'queue.header',effect:'pulse',durationMs:500,intensity:2};
const activate = {kind:'gesture',anchorId:'queue.header',action:'activate',sequence:1};
const drag = {kind:'gesture',anchorId:'queue.header',action:'drag',sequence:2,stepX:0,stepY:15};

test('semantic anchors are bounded exact names, not selectors or element paths', () => {
  for(const name of ['queue','queue.header','player.cover','component.slot.thing.a', 'a'.repeat(64)]) assert(isActivityAnchorId(name));
  for(const name of ['#queue','queue > header','queue[aria-label]','../queue','queue.','queue..header','Queue.header','a.b.c.d.e','queue.header\n','a'.repeat(65),null,{}]) assert(!isActivityAnchorId(name));
  assert(Object.isFrozen(overlay)); assert(Object.isFrozen(overlay.effects)); assert(Object.isFrozen(overlay.gestures));
  assert.deepEqual(overlay.effects,['pulse','glow']); assert.deepEqual(overlay.gestures,['activate','drag']); assert.equal(overlay.gridSize,16);
});
test('effect validation enforces exact bounded scalar vocabulary and fresh result', () => {
  assert.deepEqual(overlay.parseEffect(effect),effect); assert.notEqual(overlay.parseEffect(effect),effect);
  for(const durationMs of [100,3000]) for(const intensity of [1,2,3]) assert(parseActivityEffectCommand({...effect,effect:'glow',durationMs,intensity}));
  for(const raw of [null, {...effect,id:'foo\n'},{...effect,id:'a'.repeat(65)}, {...effect,anchorId:'#target'}, {...effect,durationMs:99}, {...effect,durationMs:3001}, {...effect,durationMs:1.5}, {...effect,durationMs:Infinity}, {...effect,intensity:0}, {...effect,intensity:4}, {...effect,effect:'flash'}, {...effect,selector:'#password'}, {...effect,html:'<img>'}, {...effect,css:'position:fixed'}, {...effect,url:'https://example.test'}, {...effect,token:'secret'}, {...effect,rawPointer:{x:1,y:2}}]) assert.equal(parseActivityEffectCommand(raw),null);
  let accessed=0; const getter={...effect};Object.defineProperty(getter,'id',{get(){accessed++;return 'go';},enumerable:true});
  assert.equal(parseActivityEffectCommand(getter),null);assert.equal(accessed,0);
  assert.equal(parseActivityEffectCommand(Object.assign(Object.create({id:'inherited'}),effect)),null);
  assert.equal(parseActivityEffectCommand(JSON.parse('{"__proto__":{}}')),null);
});
test('gesture validation preserves only advisory activate or quantized drag, no raw events or identity', () => {
  assert.deepEqual(overlay.parseGesture(activate),activate);assert.deepEqual(parseActivityGesture(drag),drag);
  for(const input of [{...activate,sequence:0},{...activate,sequence:Infinity},{...activate,sequence:1.5},{...activate,sequence:Number.MAX_SAFE_INTEGER+1},{...activate,action:'other'},{...activate,stepX:1},{...activate,ownerId:'account'}, {...drag,stepX:16},{...drag,stepY:-1},{...drag,stepX:0.1},{...drag,clientX:1},{...drag,pointerId:1},{...drag,rect:{}},{...drag,isTrusted:true}]) assert.equal(parseActivityGesture(input),null);
  const malformed={...drag};delete malformed.stepY;assert.equal(parseActivityGesture(malformed),null);
  assert.deepEqual(parseActivityGesture({...drag,stepX:-0}),drag);
});
test('pure normalized coordinates quantize to 16x16 inclusive edge, reject out-of-range values', () => {
  assert.deepEqual(quantizeActivityGesturePoint(0,0),{stepX:0,stepY:0});
  assert.deepEqual(overlay.quantizePoint(0.5,1),{stepX:8,stepY:15});
  for(let i=0;i<16;i++) assert.deepEqual(overlay.quantizePoint(i/16,i/16),{stepX:i,stepY:i});
  for(const input of [-0.01,1.01,NaN,Infinity,-Infinity,'0',null]) assert.equal(overlay.quantizePoint(input,0),null);
  assert.equal(overlay.quantizePoint(0,1.01),null);
  assert.deepEqual(overlay.quantizePoint(-0,0),{stepX:0,stepY:0});
});
test('overlay wire is not a worker command or privilege, independently admitted by host', async () => {
  const {parseActivityWorkerMessage,parseActivityHostMessage}=await import('@sharpichka/sdk/activity-worker');
  assert.equal(parseActivityWorkerMessage(effect),null);assert.equal(parseActivityHostMessage(activate),null);assert.equal(parseActivityHostMessage(drag),null);
  for(const method of ['connect','send','requestHttp','register','observe','resolve','grant','unlock']) assert.equal(method in overlay,false);
});
