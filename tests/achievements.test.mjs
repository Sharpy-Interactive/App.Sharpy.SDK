import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharpy } from '../dist/index.js';
import { achievements, AchievementCapabilityError } from '../dist/achievements.js';
import { sharpy as nodeSdk } from '../dist/node.js';
const definition = { id: 'first-run', title: { en: 'First run', ru: 'Первый забег' }, description: 'Finish', progress: { kind: 'counter', target: 3 } };
const locked = { progress: 0, unlocked: false, unlockedAt: null };
test('root and subpath share generic namespace; immutable fluent and data definitions', () => {
  assert.equal(sharpy.achievements, achievements);
  assert.equal(nodeSdk.achievements, achievements);
  const a = achievements.newAchievement('first-run').title(definition.title).description('Finish').counter(3).build();
  assert.deepEqual(a, definition);
  assert(Object.isFrozen(a) && Object.isFrozen(a.title) && Object.isFrozen(a.progress));
  const catalog = achievements.catalog([a]);
  assert(Object.isFrozen(catalog.list()));
  assert.equal(achievements.localize(a.title, 'be'), 'First run');
});
test('catalog rejects duplicates, invalid IDs, text, target and metadata', () => {
  assert.throws(() => achievements.catalog([definition, definition]), /duplicate/);
  for (const invalid of [{...definition,id:'bad id'}, {...definition,title:{ru:'Только'}}, {...definition,icon:'https://example.com'}, {...definition,progress:{kind:'counter',target:0.5}}, {...definition,progress:{kind:'threshold',target:Infinity}}]) assert.throws(() => achievements.define(invalid));
  assert.throws(() => achievements.newAchievement('missing').build(), /incomplete/);
});
test('read mode exposes no write capabilities or default grants', async () => {
  const catalog = achievements.catalog([definition]);
  let calls = 0;
  const read = catalog.read({getState: async () => { calls++; return locked; }, unlock: async () => { throw Error('unexpected'); }});
  assert.equal('unlock' in read, false);
  assert.equal('increment' in read, false);
  assert.equal(await read.getProgress('first-run'), 0);
  assert.equal(await read.isUnlocked('first-run'), false);
  await assert.rejects(read.getAchievement('unknown'), /unknown/);
  assert.equal(calls, 2);
  const denied = catalog.read({getState: async () => { throw Error('access denied'); }});
  await assert.rejects(denied.getProgress('first-run'), /access denied/);
});
test('host mutations fail closed unless explicitly provided, validate before call', async () => {
  const catalog = achievements.catalog([definition]);
  const host = catalog.connectHost({getState: async () => locked});
  await assert.rejects(host.unlock('first-run','event:1'), AchievementCapabilityError);
  await assert.rejects(host.increment('first-run',1,'event:1'), AchievementCapabilityError);
  let calls = 0;
  const bounded = catalog.connectHost({getState: async () => locked, increment: async () => { calls++; return locked; }});
  for (const invalid of [-1,0,1.2,Infinity,4]) await assert.rejects(bounded.increment('first-run',invalid,'event:1'), /invalid/);
  await assert.rejects(bounded.increment('first-run',1,''), /operation_id/);
  assert.equal(calls,0);
});
test('host owns idempotency and grants; threshold does not automatically unlock', async () => {
  const catalog = achievements.catalog([definition]);
  let state = locked; const operations = new Set();
  const host = catalog.connectHost({
    getState: async () => state,
    increment: async (id,amount,key) => {
      assert.equal(id,'first-run');
      if (!operations.has(key)) { operations.add(key); state={...state,progress:Math.min(3,state.progress+amount)}; }
      return state;
    },
    setProgress: async (_,value,key) => { assert.equal(key,'set:1'); state={...state,progress:value}; return state; },
    unlock: async (_,key) => { assert.equal(key,'unlock:1'); state={...state,unlocked:true,unlockedAt:'2026-01-01T00:00:00Z'};return state; },
  });
  assert.equal((await host.increment('first-run',1,'inc:1')).progress,1);
  assert.equal((await host.increment('first-run',1,'inc:1')).progress,1);
  assert.equal((await host.setProgress('first-run',3,'set:1')).unlocked,false);
  assert.equal((await host.unlock('first-run','unlock:1')).unlocked,true);
});
test('rejects malformed or out-of-range authoritative state', async () => {
  const catalog = achievements.catalog([definition]);
  for (const invalid of [{...locked,progress:4},{...locked,unlocked:true},{...locked,unlockedAt:'2026-01-01T00:00:00Z'}, {...locked,progress:NaN}]) {
    const reader=catalog.read({getState:async()=>invalid});
    await assert.rejects(reader.getAchievement('first-run'),/invalid/);
  }
  const threshold=achievements.catalog([achievements.newAchievement('distance').title('Distance').description('Travel').threshold(3.5).build()]);
  assert.equal(await threshold.read({getState:async()=>({...locked,progress:1.75})}).getProgress('distance'),1.75);
});
