import test from 'node:test';
import assert from 'node:assert/strict';
import activities, { ACTIVITY_ENTRYPOINT } from '@sharpichka/sdk/activities';
import en from '../examples/locales/en.json' with { type: 'json' };
import ru from '../examples/locales/ru.json' with { type: 'json' };
import uk from '../examples/locales/uk.json' with { type: 'json' };
import be from '../examples/locales/be.json' with { type: 'json' };
import { activityConfig, translations, manifest } from './activity-config-fixture.mjs';

test('real locale files produce canonical wire and fixed entrypoint without inline translations',()=>{
  const config=activityConfig({locales:{en,ru,uk,be}});
  const activity=activities.define(config);
  assert.deepEqual(activity.toJSON(),manifest);
  assert.equal(activity.getEntrypoint(),ACTIVITY_ENTRYPOINT);
  assert.deepEqual(activities.openManifest(JSON.parse(JSON.stringify(activity))).toJSON(),manifest);
  for(const key of ['entrypoint','schemaVersion','sdkVersion','name','description','requiresAccount']){
    assert.throws(()=>activities.define({...config,[key]:'bad'}),/invalid_activity_definition/);
  }
  // Old reviewed JSON metadata remains readable. Author config cannot emit it.
  assert.equal(activities.openManifest({...manifest,entrypoint:'dist/previous.js'}).getEntrypoint(),'dist/previous.js');
});
test('date brand, ordering, UTC serialization, defensive snapshot and half-open boundary',()=>{
  const startsAt=new Date('2026-12-01T04:30:00+04:30');
  const endsAt=new Date('2027-01-15T00:00:00Z');
  const activity=activities.define(activityConfig({availability:{kind:'seasonal',startsAt,endsAt}}));
  assert.deepEqual(activity.getAvailability(),manifest.availability);
  const a=startsAt.getTime(),b=endsAt.getTime();
  startsAt.setTime(0);endsAt.setTime(1);
  assert.equal(activity.isAvailable(true,a-1),false);
  assert.equal(activity.isAvailable(true,a),true);
  assert.equal(activity.isAvailable(true,b-1),true);
  assert.equal(activity.isAvailable(true,b),false);
  const legitimate=new Date('2026-12-01T00:00:00Z');
  const decorated=new Date(); decorated.toISOString=()=>{throw Error('must not run');};
  for(const date of [null,undefined,'2026-12-01T00:00:00Z',1,new Date(NaN),new Date('+010000-01-01T00:00:00.000Z'),
    Object.create(Date.prototype),new Proxy(legitimate,{}),new class extends Date{}(),decorated]){
    assert.throws(()=>activities.define(activityConfig({availability:{kind:'seasonal',startsAt:date,endsAt:legitimate}})));
  }
  for(const start of [legitimate,new Date('2028-01-01')])assert.throws(()=>activities.define(activityConfig({
    availability:{kind:'seasonal',startsAt:start,endsAt:legitimate}})),/invalid_activity_manifest/);
  assert.throws(()=>activities.define(activityConfig({availability:{kind:'permanent',startsAt:legitimate}})),/invalid_activity_date/);
});
test('all four exact locale markers, plain resource fields and matching definitions required',()=>{
  const config=activityConfig(),locales=config.locales;
  for(const invalid of [{...locales,fr:locales.en},{en,ru,uk},{...locales,ru:en},
    {...locales,ru:{...ru,locale:'en'}},{...locales,en:{...en,unknown:true}},
    {...locales,en:{...en,name:'\u202e'}},{...locales,en:{...en,name:123}},
    {...locales,en:{...en,achievements:{x:{title:'X',description:'D'}}}},
    {...locales,get en(){throw Error('must not run');}}]){
    assert.throws(()=>activities.define({...config,locales:invalid}),/invalid_activity_/);
  }
  const id='first-run';
  const configWithAchievements=activityConfig({
    scopes:['activity:launch:account','achievements:definitions:create:activity'],
    scopeJustifications:{'achievements:definitions:create:activity':'Review these definitions'},
    achievements:[{id,progress:{kind:'counter',target:3},icon:'assets/first.webp'}],
    locales:translations({[id]:{title:'First run',description:'Finish three times'}})
  });
  const result=activities.define(configWithAchievements);
  const localized=result.getAchievements()[0];
  assert.deepEqual(localized.title,{en:'First run',ru:'First run',uk:'First run',be:'First run'});
  configWithAchievements.locales.en.achievements[id].title='Tampered';
  configWithAchievements.achievements[0].progress.target=99;
  assert.equal(result.getAchievements()[0].title.en,'First run');
  assert.equal(result.getAchievements()[0].progress.target,3);
  const distinct=translations({[id]:{title:'First run',description:'Complete'}});
  for(const resources of [{...distinct,en:{...distinct.en,achievements:{}}},
    {...distinct,en:{...distinct.en,achievements:{[id]:{title:'First run',description:'Complete'},other:{title:'Extra',description:'Extra'}}}},
    {...distinct,ru:{locale:'ru',name:'Name',description:'Description'}},
    {...distinct,en:{...distinct.en,achievements:{[id]:{title:'First run',description:'Complete',icon:'bad'}}}}]){
    assert.throws(()=>activities.define({...configWithAchievements,locales:resources}),/invalid_activity_achievement_locales/);
  }
  assert.throws(()=>activities.define({...configWithAchievements,scopes:['activity:launch:account']}),/invalid_activity_manifest/);
  assert.throws(()=>activities.define({...configWithAchievements,achievements:[{...configWithAchievements.achievements[0],title:'inline'}]}),/invalid_activity_achievements/);
});
