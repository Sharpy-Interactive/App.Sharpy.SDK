import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sharpy, effectiveActivityScopes, parseActivityScopes, parseActivityScopeJustifications, SENSITIVE_ACTIVITY_SCOPES } from '@sharpichka/sdk/activities';
const manifest = JSON.parse(readFileSync(new URL('../examples/sharpy.activity.json', import.meta.url), 'utf8'));
const guest = 'activity:launch:guest', account = 'activity:launch:account', read = 'achievements:definitions:read:activity', own = 'achievements:progress:read:self', write = 'achievements:progress:write:self';
const dual = [guest, account, read, own, write];
const justifications = { [write]: 'Record a completed run only after server validation.' };

test('dual-mode manifests declare account scopes but guest never receives them', () => {
  const activity = sharpy.activities.openManifest({ ...manifest, scopes: dual, scopeJustifications: justifications });
  assert.deepEqual(activity.getEffectiveScopes('guest'), [guest, read]);
  assert.deepEqual(activity.getEffectiveScopes('account'), [account, read, own, write]);
  assert.deepEqual(effectiveActivityScopes([account, own], 'guest'), []);
  assert.deepEqual(effectiveActivityScopes([guest, read], 'account'), []);
  assert.deepEqual(effectiveActivityScopes([guest, own], 'guest'), []);
  assert.deepEqual(effectiveActivityScopes([guest, account, write, 'private'], 'guest'), []);
  assert(activity.isAvailable(false, Date.parse(manifest.availability.startsAt)));
  assert(activity.isAvailable(true, Date.parse(manifest.availability.startsAt)));
  const copy = activity.toJSON(); copy.scopes.push('private'); copy.scopeJustifications[write] = 'changed';
  assert.deepEqual(activity.getScopes(), dual);
  assert.deepEqual(activity.getScopeJustifications(), justifications);
});

test('rejects invalid declarations and enforces exact bounded sensitive rationales', () => {
  for (const scopes of [undefined, [], [read], [guest, own], [guest, write], [account, account],
    [account, 'achievements:definitions:read:all'], [account, 'achievements:definitions:update'], [account, 'achievements:definitions:archive'], [account, 'achievements:grant:all'], [account, undefined], [account, , read]]) {
    assert.equal(parseActivityScopes(scopes), null);
    assert.equal(sharpy.activities.tryOpenManifest({ ...manifest, scopes }), null);
  }
  for (const scope of SENSITIVE_ACTIVITY_SCOPES) {
    const scoped = { ...manifest, scopes: [account, scope] };
    assert.equal(sharpy.activities.tryOpenManifest(scoped), null);
    for (const bad of [{}, { [scope]:' ' }, { [scope]:' reason ' }, { [scope]:'x'.repeat(501) }, { [scope]:'abc\nxyz' }, { [scope]:'bad\u202e' },
      { [scope]: 'valid', [read]:'extra' }]) {
      assert.equal(sharpy.activities.tryOpenManifest({ ...scoped, scopeJustifications: bad }), null);
    }
    assert.deepEqual(sharpy.activities.openManifest({ ...scoped, scopeJustifications: { [scope]:'reason' } }).getScopeJustifications(), { [scope]:'reason' });
  }
  assert.equal(parseActivityScopeJustifications({}, [account]), null);
  assert.equal(sharpy.activities.tryOpenManifest({ ...manifest, scopeJustifications: undefined }), null);
});

test('new builder emits v2; immutable historical v1 cannot enter the new-package parser', () => {
  const builder = sharpy.activities.newActivity('example').setName(manifest.name).setDescription(manifest.description)
    .setEntrypoint(manifest.entrypoint);
  assert.deepEqual(builder.build().getScopes(), [account]);
  assert.equal(builder.build().toJSON().schemaVersion, 2);
  assert.equal('requiresAccount' in builder.build().toJSON(), false);
  assert.throws(() => builder.setScopes([account, write]).build(), /invalid_activity_manifest/);
  assert.deepEqual(builder.setScopeJustifications(justifications).build().getScopeJustifications(), justifications);
  const old = { ...manifest, schemaVersion: 1, requiresAccount: true }; delete old.scopes;
  assert.equal(sharpy.activities.tryOpenManifest(old), null);
  assert.deepEqual(sharpy.activities.readReviewedLegacyManifest(old), old);
  assert.equal(sharpy.activities.readReviewedLegacyManifest({ ...old, scopes: dual }), null);
  assert.equal(sharpy.activities.readReviewedLegacyManifest(manifest), null);
  assert.equal(sharpy.activities.tryOpenManifest({ ...manifest, requiresAccount: false }), null);
});

test('reviewed manifest definitions are bounded, unique, activity-scoped, inert and defensively copied', () => {
  const create = 'achievements:definitions:create:activity';
  const def = { id:'first-run', title:{en:'First run',ru:'Первый забег'}, description:'A verified run',
    progress:{kind:'counter',target:1}, icon:'assets/first-run.webp' };
  const scoped = { ...manifest, scopes:[account,create], scopeJustifications:{[create]:'Register reviewed activity achievements.'}, achievements:[def] };
  const activity = sharpy.activities.openManifest(scoped);
  assert.deepEqual(activity.getAchievements(), [def]);
  const json=activity.toJSON(); json.achievements[0].title.en='changed'; json.achievements[0].progress.target=999;
  assert.equal(activity.getAchievements()[0].title.en,'First run');
  assert.equal(activity.getAchievements()[0].progress.target,1);
  assert.equal(sharpy.activities.tryOpenManifest({...manifest,achievements:[def]}),null);
  for (const achievements of [undefined, [], [def,def], Array.from({length:101},(_,i)=>({...def,id:'badge-'+i})),
    [{...def,icon:'https://example.com/image.png'}], [{...def,icon:'../image.png'}], [{...def,icon:'assets/image.svg'}],
    [{...def,icon:'%2e%2e/image.png'}], [{...def,icon:'badge'}],[{...def,icon:'a/b/c/d/e/f/g/h/i.png'}],
    [{...def,progress:{kind:'counter',target:0.1}}], [{...def,title:{ru:'Только'}}],[{...def,accountId:'private'}]]) {
    assert.equal(sharpy.activities.tryOpenManifest({...scoped,achievements}),null);
  }
  const builder=sharpy.activities.newActivity('first-run').setName(manifest.name).setDescription(manifest.description)
    .setEntrypoint(manifest.entrypoint).setScopes([account,create]).setScopeJustifications(scoped.scopeJustifications)
    .setAchievements([def]);
  assert.deepEqual(builder.build().getAchievements(),[def]);
  assert.equal('achievements' in builder.clearAchievements().build().toJSON(),false);
});
