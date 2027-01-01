import assert from 'node:assert/strict';
import test from 'node:test';
import recap, { parseRecapProjection, recapSeason } from '@sharpichka/sdk/recap';
import activities, { RECAP_SCOPES, SENSITIVE_ACTIVITY_SCOPES, effectiveActivityScopes } from '@sharpichka/sdk/activities';
import { activityConfig } from './activity-config-fixture.mjs';

const season = recapSeason(2027);
const read = recap.scopes.getCurrentSeason;
const playlist = recap.scopes.createTopTracksPlaylist;
const share = recap.scopes.prepareShareCard;
function sample(overrides = {}) {
  return {
    status: 'ready', year: 2027,
    periodStart: season.periodStart, periodEnd: season.periodEnd,
    coverage: 'complete', totalPlays: 24, listenedMs: 720_000,
    months: season.months.map(month => ({month, coverage:'complete', plays:2, listenedMs:60_000})),
    topTracks:[{title:'Fixture A',artist:'Fixture Artist',plays:10}],
    topArtists:[{name:'Fixture Artist',plays:10}],
    genre:null, discovery:null,
    canCreatePlaylist:true, canShareCard:true,
    ...overrides,
  };
}

test('each recap scope is sensitive, account-only and requires reviewed justification', () => {
  const guest = 'activity:launch:guest', account = 'activity:launch:account';
  assert.deepEqual(RECAP_SCOPES, [read, playlist, share]);
  for (const scope of RECAP_SCOPES) {
    assert.ok(SENSITIVE_ACTIVITY_SCOPES.includes(scope));
    assert.deepEqual(effectiveActivityScopes([guest, scope], 'guest'), []);
    assert.deepEqual(effectiveActivityScopes([guest, account, scope], 'guest'), [guest]);
    assert.deepEqual(effectiveActivityScopes([guest, account, scope], 'account'), [account, scope]);
    const config = activityConfig({id:'recap-fixture',scopes:[account, scope], availability:{kind:'permanent'}});
    assert.throws(() => activities.define(config));
    const reviewed = activities.define({...config, scopeJustifications:{[scope]:'Explicit approved annual recap operation.'}});
    assert.deepEqual(reviewed.getScopes(), [account, scope]);
  }
  assert.deepEqual(effectiveActivityScopes([account, 'music:recap:all:read'], 'account'), []);
});

test('exact season, immutable projection and positive actual recorded time', () => {
  assert.equal(season.startsAt, '2027-11-01T00:00:00.000Z');
  assert.equal(season.endsAt, '2027-12-01T00:00:00.000Z');
  assert.equal(season.periodStart, '2026-11-01T00:00:00.000Z');
  assert.equal(season.months[11], '2027-10');
  const value = parseRecapProjection(sample(), 2027);
  assert.equal(value.status, 'ready');
  assert.equal(value.listenedMs, 720_000);
  assert.ok(Object.isFrozen(value) && Object.isFrozen(value.months) && Object.isFrozen(value.months[0]));
  assert.deepEqual(parseRecapProjection({status:'unavailable'}, 2027), {status:'unavailable'});
  assert.equal(parseRecapProjection(sample(), 2028), null);
  assert.throws(() => recapSeason(2026), /invalid_recap_year/);
});

test('partial unknown months cannot masquerade as zero-history or full coverage', () => {
  const months = season.months.map((month, i) => i < 2
    ? {month, coverage:'unavailable', plays:null, listenedMs:null}
    : {month, coverage:'partial', plays:0, listenedMs:500});
  const value = sample({coverage:'partial',months,totalPlays:0,listenedMs:5_000,
    topTracks:[],topArtists:[],canCreatePlaylist:false});
  assert.equal(parseRecapProjection(value, 2027).months[0].plays, null);
  assert.equal(parseRecapProjection(value, 2027).listenedMs, 5_000);
  assert.equal(parseRecapProjection({...value,coverage:'complete'}, 2027), null);
  assert.equal(parseRecapProjection({...value,months:months.map(m=>({...m,coverage:'unavailable',plays:null,listenedMs:null}))},2027), null);
  assert.equal(parseRecapProjection({...value,months:months.map(m=>({...m,plays:0}))},2027), null);
  const unknownTime = sample({listenedMs:null,months:sample().months.map(m=>({...m,listenedMs:null}))});
  assert.equal(parseRecapProjection(unknownTime, 2027).listenedMs, null);
});

test('projection rejects private identifiers, additive fields, bad rankings and malformed JSON', () => {
  const value = sample();
  for (const wrong of [
    {...value,accountId:'private'}, {...value,history:[]},
    {...value,totalPlays:100},{...value,listenedMs:1},
    {...value,periodEnd:'2027-12-01T00:00:00.000Z'}, {...value,months:[...value.months].reverse()},
    {...value,topTracks:[{title:'a',artist:'b',plays:1,mediaId:'private'}]},
    {...value,topTracks:[{title:'a\u202Eb',artist:'b',plays:1}]},
    {...value,topTracks:Array(6).fill(value.topTracks[0])},
    {...value,topArtists:[{name:'a',plays:999}]},
    {...value,discovery:{title:'a',artist:'b',plays:0}},
    {status:'unavailable',owner:'private'},
  ]) assert.equal(parseRecapProjection(wrong, 2027), null);
  let getterCalls = 0;
  const getter = Object.defineProperty({},'status',{enumerable:true,get(){getterCalls++;return 'ready';}});
  assert.equal(parseRecapProjection(getter, 2027), null);
  assert.equal(getterCalls, 0);
});

test('read-only binding suppresses optional affordances and never dispatches missing operations', async () => {
  const grants = new Set([read]);
  const calls = [];
  const client = recap.bind({
    getCurrentSeason: () => {calls.push('read'); return sample();},
    createTopTracksPlaylist: () => {calls.push('playlist'); return {ok:true};},
    prepareShareCard: () => {calls.push('share'); return {ok:true};},
  }, scope => grants.has(scope), 2027);
  const result = await client.getCurrentSeason();
  assert.equal(result.canCreatePlaylist, false);
  assert.equal(result.canShareCard, false);
  await assert.rejects(client.createTopTracksPlaylist(), /social_access_denied/);
  await assert.rejects(client.prepareShareCard(), /social_access_denied/);
  assert.deepEqual(calls, ['read']);
  grants.add(playlist);
  assert.equal((await client.getCurrentSeason()).canCreatePlaylist, true);
  assert.equal((await client.getCurrentSeason()).canShareCard, false);
  assert.deepEqual(await client.createTopTracksPlaylist(), {ok:true});
  grants.delete(read);
  await assert.rejects(client.createTopTracksPlaylist(), /social_access_denied/);
  grants.add(read); grants.add(share);
  assert.deepEqual(await client.prepareShareCard(), {ok:true});
  const missing = recap.bind({getCurrentSeason:()=>sample()},()=>true,2027);
  assert.equal((await missing.getCurrentSeason()).canCreatePlaylist,false);
  await assert.rejects(missing.createTopTracksPlaylist(), /social_operation_not_bound/);
});

test('no account selector, date filter, URL, playlist ID or extra args accepted', async () => {
  let calls = 0;
  const client = recap.bind({getCurrentSeason:()=>{calls++;return sample();},
    createTopTracksPlaylist:()=>{calls++;return {ok:true};},
    prepareShareCard:()=>{calls++;return {ok:true};}},()=>true,2027);
  await assert.rejects(client.getCurrentSeason('target-account'), /invalid_social_data/);
  await assert.rejects(client.getCurrentSeason({year:2028}), /invalid_social_data/);
  await assert.rejects(client.createTopTracksPlaylist('other-playlist'), /invalid_social_data/);
  await assert.rejects(client.prepareShareCard('https://example.org/upload'), /invalid_social_data/);
  assert.equal(calls,0);
  assert.throws(()=>recap.bind({getCurrentSeason:()=>sample(), readRawHistory:()=>[]},()=>true,2027),/invalid_social_bindings/);
});

test('revocation during asynchronous read or action discards response', async () => {
  let granted = true, resolve, started;
  const pending = new Promise(r=>{resolve=r;});
  const began = new Promise(r=>{started=r;});
  const client = recap.bind({getCurrentSeason:()=>{started();return pending;}},()=>granted,2027);
  const result = client.getCurrentSeason();
  await began;
  granted = false;
  resolve(sample());
  await assert.rejects(result,/social_access_denied/);
  let readGranted=true, optionalGranted=true;
  const second=recap.bind({
    getCurrentSeason:()=>sample(),
    createTopTracksPlaylist:async()=>{readGranted=false;return {ok:true};},
    prepareShareCard:async()=>{optionalGranted=false;return {ok:true};},
  },scope=>scope===read?readGranted:optionalGranted,2027);
  await assert.rejects(second.createTopTracksPlaylist(),/social_access_denied/);
  readGranted=true;
  await assert.rejects(second.prepareShareCard(),/social_access_denied/);
});

test('wrong/stale projection and extra action output fail closed', async () => {
  for (const raw of [{status:'ready'},sample({year:2028}),sample({accountId:'other'})]) {
    await assert.rejects(recap.bind({getCurrentSeason:()=>raw},()=>true,2027).getCurrentSeason(), /invalid_social_data/);
  }
  await assert.rejects(recap.bind({prepareShareCard:()=>({ok:true,privateId:'x'})},()=>true,2027).prepareShareCard(),/invalid_social_data/);
  await assert.rejects(recap.bind({createTopTracksPlaylist:()=>{throw Error('private error');}},()=>true,2027).createTopTracksPlaylist(),/social_operation_failed/);
});
