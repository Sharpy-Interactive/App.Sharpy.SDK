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
test('local catalog is read-only; scoped host writes fail closed and validate before adapter calls', async () => {
  const catalog = achievements.catalog([definition]);
  assert.equal('connectHost' in catalog, false);
  const scopes = ['achievements:progress:write:self', 'achievements:unlock'];
  const self = {kind:'self'};
  const host = achievements.connectHost({effectiveScopes:()=>scopes});
  await assert.rejects(host.unlock('first-run',self,{receipt:'host:event:1'},'event:1'), AchievementCapabilityError);
  await assert.rejects(host.increment('first-run',self,1,'event:1'), AchievementCapabilityError);
  let calls = 0;
  const bounded = achievements.connectHost({effectiveScopes:()=>scopes, increment: async () => { calls++; return locked; }});
  for (const invalid of [-1,0,Infinity,Number.MAX_SAFE_INTEGER+1]) await assert.rejects(bounded.increment('first-run',self,invalid,'event:1'), /invalid/);
  await assert.rejects(bounded.increment('first-run',self,1,''), /operation_id/);
  assert.equal(calls,0);
});
test('scoped host owns idempotency and grants; threshold does not automatically unlock', async () => {
  let state = locked; const operations = new Set(); const self={kind:'self'};
  const host = achievements.connectHost({
    effectiveScopes:()=>['achievements:progress:write:self','achievements:unlock'],
    increment: async (id,subject,amount,key) => {
      assert.equal(id,'first-run'); assert.deepEqual(subject,self);
      if (!operations.has(key)) { operations.add(key); state={...state,progress:Math.min(3,state.progress+amount)}; }
      return state;
    },
    setProgress: async (_,subject,value,key) => { assert.deepEqual(subject,self); assert.equal(key,'set:1'); state={...state,progress:value}; return state; },
    unlock: async (_,subject,evidence,key) => { assert.deepEqual(subject,self); assert.deepEqual(evidence,{receipt:'server:run'}); assert.equal(key,'unlock:1'); state={...state,unlocked:true,unlockedAt:'2026-01-01T00:00:00Z'};return state; },
  });
  assert.equal((await host.increment('first-run',self,1,'inc:1')).progress,1);
  assert.equal((await host.increment('first-run',self,1,'inc:1')).progress,1);
  assert.equal((await host.setProgress('first-run',self,3,'set:1')).unlocked,false);
  assert.equal((await host.unlock('first-run',self,{receipt:'server:run'},'unlock:1')).unlocked,true);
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

test('scoped definition operations require exact grants and validated own-namespace arguments; no edit or archive', async () => {
  const calls = [];
  let scopes = ['achievements:definitions:read:activity', 'achievements:definitions:create:activity'];
  const version = (definition, revision) => ({ definition, revision });
  const host = achievements.connectHost({
    effectiveScopes: () => scopes,
    getDefinition: async id => { calls.push(['read',id]); return version(definition,0); },
    listDefinitions: async (limit,cursor) => { calls.push(['list',limit,cursor]); return { items:[version(definition,0)],nextCursor:null }; },
    createDefinition: async (definition,key) => { calls.push(['create',definition.id,key]); return version(definition,0); },
  });
  assert.equal((await host.getDefinition('first-run')).definition.id,'first-run');
  assert.equal((await host.listDefinitions(20)).items.length,1);
  assert.equal((await host.createDefinition(definition,'create:1')).revision,0);
  assert.deepEqual(calls, [['read','first-run'], ['list',20,null], ['create','first-run','create:1']]);
  assert.equal('updateDefinition' in host,false);
  assert.equal('archiveDefinition' in host,false);
  await assert.rejects(host.getDefinition('other:namespace'), /invalid_achievement_id/);
  await assert.rejects(host.createDefinition(definition,''), /operation_id/);
  await assert.rejects(host.listDefinitions(101), /invalid_achievement_limit/);
  scopes=['achievements:definitions:read:activity'];
  await assert.rejects(host.createDefinition(definition,'new'), AchievementCapabilityError);
  // New reviewed metadata revision is read from the same stable ID, never edited by SDK calls.
  const newer = achievements.connectHost({effectiveScopes:()=>scopes,getDefinition:async()=>version({...definition,title:'Updated reviewed title'},1)});
  assert.equal((await newer.getDefinition('first-run')).definition.title,'Updated reviewed title');
  assert.equal(calls.length,3);
});

test('scope-bound progress never exposes arbitrary user IDs, validates grant receipts and rechecks live grants', async () => {
  let scopes = ['achievements:progress:read:self'];
  const calls = [];
  const self = { kind:'self' }, authorized = { kind:'authorized', reference:'host:opaque-access' };
  const receipt = { receipt:'host:server-event-1' };
  const unlocked = { progress:3,unlocked:true,unlockedAt:'2026-01-01T00:00:00Z' };
  const host = achievements.connectHost({
    effectiveScopes: () => scopes,
    getState: async (id,subject) => { calls.push(['read',id,subject]); return locked; },
    setProgress: async (id,subject,value,key) => { calls.push(['set',id,subject,value,key]); return {...locked,progress:value}; },
    increment: async (id,subject,value,key) => { calls.push(['inc',id,subject,value,key]); return {...locked,progress:value}; },
    unlock: async (id,subject,evidence,key) => { calls.push(['unlock',id,subject,evidence,key]); return unlocked; },
    grant: async (id,subject,evidence,key) => { calls.push(['grant',id,subject,evidence,key]); return unlocked; },
    revoke: async (id,subject,evidence,key) => { calls.push(['revoke',id,subject,evidence,key]); return locked; },
  });
  assert.deepEqual(await host.getState('first-run'),locked);
  await assert.rejects(host.getState('first-run',authorized), AchievementCapabilityError);
  await assert.rejects(host.getState('first-run',{kind:'self',userId:'private'}),/invalid_achievement_subject/);
  await assert.rejects(host.setProgress('first-run',self,2,'event:1'),AchievementCapabilityError);
  await assert.rejects(host.unlock('first-run',self,receipt,'unlock:1'),AchievementCapabilityError);
  scopes=['achievements:progress:write:self','achievements:progress:read:authorized','achievements:unlock','achievements:grant','achievements:revoke'];
  await assert.rejects(host.getState('first-run',self),AchievementCapabilityError);
  assert.deepEqual(await host.getState('first-run',authorized),locked);
  assert.equal((await host.setProgress('first-run',self,3,'event:1')).unlocked,false);
  await assert.rejects(host.increment('first-run',authorized,1,'event:2'),AchievementCapabilityError);
  await assert.rejects(host.grant('first-run',authorized,receipt,'grant:1'),AchievementCapabilityError);
  await assert.rejects(host.unlock('first-run',self,{receipt:'',rawUserId:'private'},'unlock:1'),/invalid_achievement_evidence/);
  assert.equal((await host.unlock('first-run',self,receipt,'unlock:1')).unlocked,true);
  scopes.push('achievements:progress:write:authorized');
  assert.equal((await host.grant('first-run',authorized,receipt,'grant:1')).unlocked,true);
  assert.equal((await host.revoke('first-run',authorized,receipt,'revoke:1')).unlocked,false);
  scopes=[];
  await assert.rejects(host.unlock('first-run',self,receipt,'unlock:2'),AchievementCapabilityError);
  assert.equal(calls.length,6);
});

test('scoped adapter rejects malformed/foreign host responses and missing methods', async () => {
  const scopes = ['achievements:definitions:read:activity','achievements:progress:read:self','achievements:unlock'];
  const host = achievements.connectHost({
    effectiveScopes:()=>scopes,
    getDefinition:async()=>({definition:{...definition,id:'other'},revision:0}),
    getState:async()=>({...locked,accountId:'private'}),
    unlock:async()=>locked,
  });
  await assert.rejects(host.getDefinition('first-run'),/invalid_achievement_definition_id/);
  await assert.rejects(host.getState('first-run'),/invalid_achievement_state/);
  await assert.rejects(host.listDefinitions(),AchievementCapabilityError);
  await assert.rejects(host.unlock('first-run',{kind:'self'},{receipt:'host:1'},'unlock:1'),/invalid_achievement_award_result/);
  const malformed=achievements.connectHost({effectiveScopes:()=>['achievements:definitions:read:activity','fake'],getDefinition:async()=>({definition,revision:0})});
  await assert.rejects(malformed.getDefinition('first-run'),AchievementCapabilityError);
});
