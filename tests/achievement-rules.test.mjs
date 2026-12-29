import { activityConfig, translations } from './activity-config-fixture.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import achievements from '@sharpichka/sdk/achievements';
import activities from '@sharpichka/sdk/activities';

const definition = (id, target = 1) => achievements.newAchievement(id)
  .title('Run').description('Finish a run').counter(target).build();

test('reviewed JSON definitions bind exact TS conditions without serializing or running them', () => {
  let calls = 0;
  const resources=translations({'eligible-winner':{title:'Run',description:'Finish a run'},'three-runs':{title:'Run',description:'Finish a run'}});
  const manifest = activities.define(activityConfig({id:'race',locales:resources,
    scopes:['activity:launch:account','achievements:definitions:create:activity'],
    scopeJustifications:{'achievements:definitions:create:activity':'Review the race definitions'},
    achievements:[{id:'eligible-winner',progress:{kind:'counter',target:1}},{id:'three-runs',progress:{kind:'counter',target:3}}]})).toJSON();
  const metadata = activities.openManifest(JSON.parse(JSON.stringify(manifest))).toJSON().achievements;
  const rules = {
    'eligible-winner': evidence => {
      calls++;
      if (evidence.disqualified || !evidence.finished) return false;
      return evidence.place === 1;
    },
    'three-runs': evidence => Math.min(evidence.runs, 3),
  };
  const catalog = achievements.createRuleCatalog(metadata, rules);
  rules['eligible-winner'] = () => true;
  const definitions = catalog.listDefinitions();
  assert.equal(calls, 0);
  assert.deepEqual(definitions, metadata);
  assert(Object.isFrozen(definitions)); assert(Object.isFrozen(definitions[0]));
  const evidence = {finished:true,disqualified:false,place:1,runs:2};
  assert.deepEqual(catalog.evaluate(evidence), [
    {id:'eligible-winner',progress:1,completed:true,unlocked:true},
    {id:'three-runs',progress:2,completed:false,unlocked:false},
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(catalog.evaluateOne('eligible-winner',{...evidence,disqualified:true}),
    {id:'eligible-winner',progress:0,completed:false,unlocked:false});
  assert.equal(calls, 2);
  assert(Object.isFrozen(catalog.evaluateOne('three-runs',evidence)));
  assert(!('grant' in catalog)); assert(!('unlock' in catalog));
});

test('missing, extra, duplicate or wrong callback shape and invalid progress values reject', () => {
  for (const progress of [()=>NaN,()=>Infinity,()=>-1,()=>2,()=>.5,()=>undefined]) {
    const catalog = achievements.createRuleCatalog([definition('x')],{x:progress});
    assert.throws(()=>catalog.evaluate({}),/invalid_achievement_progress/);
    assert.throws(()=>catalog.evaluateOne('unknown',{}),/unknown_achievement_id/);
  }
  for(const entries of [[],new Array(101).fill(definition('x'))]){
    assert.throws(()=>achievements.createRuleCatalog(entries,{x:()=>0}),/invalid_activity_achievement_catalog/);
  }
  assert.throws(()=>achievements.createRuleCatalog([definition('x'),definition('x')],{x:()=>0}),/duplicate_achievement_id/);
  for(const rules of [{},{x:0},{x:()=>0,receipt:()=>0},Object.create({x:()=>0}),{get x(){throw Error('must not run')}}]){
    assert.throws(()=>achievements.createRuleCatalog([definition('x')],rules),/invalid_achievement_rules/);
  }
  assert.throws(()=>achievements.createRuleCatalog([{...definition('x'),icon:'generic-slug'}],{x:()=>0}),/invalid_activity_achievement_icon/);
  for(const progress of [()=>null,()=>Promise.resolve(1),()=>({progress:0}),()=>({progress:0,unlocked:'true'}),()=>({progress:0,unlocked:true,receipt:'forged'}),()=>({get progress(){throw Error('must not run')},unlocked:true})]){
    const catalog = achievements.createRuleCatalog([definition('x')],{x:progress});
    assert.throws(()=>catalog.evaluate({}),/invalid_achievement_condition_result/);
  }
  const thrown = Error('condition failed');
  const catalog = achievements.createRuleCatalog([definition('x')],{x:()=>{throw thrown}});
  assert.throws(()=>catalog.evaluate({}),e=>e===thrown);
});

test('verified finish can propose unlock independently of counter completion', () => {
  const catalog = achievements.createRuleCatalog([definition('medal',3)], {
    medal: evidence => ({progress:evidence.medal,unlocked:evidence.finished}),
  });
  assert.deepEqual(catalog.evaluateOne('medal',{medal:0,finished:true}),{id:'medal',progress:0,completed:false,unlocked:true});
  assert.deepEqual(catalog.evaluateOne('medal',{medal:1,finished:true}),{id:'medal',progress:1,completed:false,unlocked:true});
  assert.deepEqual(catalog.evaluateOne('medal',{medal:3,finished:false}),{id:'medal',progress:3,completed:true,unlocked:false});
  assert.throws(()=>catalog.evaluateOne('medal',{medal:-1,finished:true}),/invalid_achievement_progress/);
  assert.throws(()=>catalog.evaluateOne('medal',{medal:4,finished:true}),/invalid_achievement_progress/);
});
