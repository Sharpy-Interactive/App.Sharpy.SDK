import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  ACTIVITY_RECAP_SCOPE,parseActivityRecapRequest,parseActivityRecapReply,
  parseActivityRecapResult,respondToActivityRecapRequest,
} from '@sharpichka/sdk/activity-worker';
import {recapSeason} from '@sharpichka/sdk/recap';

const november=Date.UTC(2027,10,12);
const init={kind:'init',context:{activityId:'sharpy-recap',view:'overview'}};
const request={kind:'request',id:'r-1',request:{kind:'recap',operation:'getCurrentSeason'}};
const sample=()=>{
  const season=recapSeason(2027);
  return {status:'ready',year:season.year,periodStart:season.periodStart,periodEnd:season.periodEnd,coverage:'partial',
    totalPlays:1,listenedMs:30000,months:season.months.map((month,i)=>i===11
      ? {month,coverage:'partial',plays:1,listenedMs:30000}
      : {month,coverage:'unavailable',plays:null,listenedMs:null}),
    topTracks:[{title:'Fixture',artist:'Artist',plays:1}],topArtists:[{name:'Artist',plays:1}],
    genre:null,discovery:null,canCreatePlaylist:false,canShareCard:false};
};
const transport=()=>{
  const sent=[],port={onmessage:null,postMessage:data=>sent.push(data)};
  return {sent,port,receive:data=>port.onmessage?.({data})};
};
test('strict read-only wire never accepts account, year, arbitrary operation or raw identifiers',()=>{
  assert.deepEqual(parseActivityRecapRequest(request),request);
  for(const extra of [{accountId:'other'},{year:2027},{scope:ACTIVITY_RECAP_SCOPE},{operation:'createTopTracksPlaylist'},
    {operation:'prepareShareCard'},{url:'https://example.test'}])
    assert.equal(parseActivityRecapRequest({...request,request:{...request.request,...extra}}),null);
  assert.equal(parseActivityRecapRequest({...request,id:'a-1'}),null);
  assert.equal(parseActivityRecapRequest({...request,id:'r-13'}),null);
  assert.equal(parseActivityRecapReply({kind:'response',id:'r-1',ok:false,error:'private token'}),null);
  assert.equal(parseActivityRecapResult({...sample(),ownerId:'private'},november),null);
  assert.equal(parseActivityRecapResult({...sample(),canShareCard:true},november),null);
  assert.equal(parseActivityRecapResult({...sample(),canCreatePlaylist:true},november),null);
  assert.equal(parseActivityRecapResult(sample(),Date.UTC(2027,11,1)),null);
  assert.equal(parseActivityRecapResult(sample(),Date.UTC(2028,10,1)),null);
});
test('trusted host dispatcher denies scope before read, after async revocation, and at rollover',async()=>{
  let readCount=0;let scopes=[];
  const read=()=>{readCount++;return sample();};
  assert.equal((await respondToActivityRecapRequest(request,s=>{scopes.push(s);return false;},read,()=>november)).error,'recap_capability_unavailable');
  assert.equal(readCount,0);assert.deepEqual(scopes,[ACTIVITY_RECAP_SCOPE]);
  assert.equal(await respondToActivityRecapRequest({...request,request:{...request.request,accountId:'other'}},()=>true,read,()=>november),null);
  assert.equal(readCount,0);
  let grants=0;
  const stale=await respondToActivityRecapRequest(request,()=>++grants===1,read,()=>november);
  assert.equal(stale.error,'recap_capability_unavailable');assert.equal(readCount,1);
  const valid=await respondToActivityRecapRequest(request,()=>true,read,()=>november);
  assert.equal(valid.ok,true);assert.deepEqual(valid.result,sample());assert(Object.isFrozen(valid.result));
  let clock=0;
  const rolled=await respondToActivityRecapRequest(request,()=>true,read,()=>clock++?Date.UTC(2027,11,1):november);
  assert.equal(rolled.error,'recap_read_unavailable');
  const outside=await respondToActivityRecapRequest(request,()=>true,read,()=>Date.UTC(2027,9,1));
  assert.deepEqual(outside.result,{status:'unavailable'});
  assert.equal(readCount,3);
});
test('worker reads exact current season only, returns immutable DTO and no optional calls',async t=>{
  t.mock.method(Date,'now',()=>november);
  const {port,sent,receive}=transport();
  const app=worker.createApp(port,{onInit(){}});
  await assert.rejects(app.recap.getCurrentSeason(),/not_initialized/);
  receive(init);
  assert.equal(app.recap.createTopTracksPlaylist,undefined);
  assert.equal(app.recap.prepareShareCard,undefined);
  await assert.rejects(app.recap.getCurrentSeason({year:2027}),/invalid_recap_request/);
  assert.equal(sent.length,0);
  const pending=app.recap.getCurrentSeason();
  assert.deepEqual(sent[0],request);
  await assert.rejects(app.recap.getCurrentSeason(),/recap_request_limit/);
  receive({kind:'response',id:'r-1',ok:true,result:sample()});
  const value=await pending;assert.deepEqual(value,sample());assert(Object.isFrozen(value.months));
  const denied=app.recap.getCurrentSeason();
  receive({kind:'response',id:'r-2',ok:false,error:'recap_capability_unavailable'});
  await assert.rejects(denied,/recap_capability_unavailable/);
  const unsettled=app.recap.getCurrentSeason();
  app.close();await assert.rejects(unsettled,/activity_session_closed/);
});
test('crossed request id, stale capability reply and malformed result fail closed',async t=>{
  t.mock.method(Date,'now',()=>november);
  for(const bad of [
    {kind:'response',id:'r-2',ok:true,result:sample()},
    {kind:'response',id:'r-1',ok:true,result:{...sample(),topTracks:[{...sample().topTracks[0],mediaId:'secret'}]}},
    {kind:'response',id:'r-1',ok:false,error:'achievement_capability_unavailable'},
  ]){
    const {port,receive}=transport();const errors=[];
    const app=worker.createApp(port,{onInit(){},onError:e=>errors.push(e)});
    receive(init);const result=app.recap.getCurrentSeason();receive(bad);
    await assert.rejects(result);assert.equal(port.onmessage,null);assert.equal(errors.length,1);
  }
});
test('no request outside November or after session/season rollover',async t=>{
  let now=Date.UTC(2027,9,1);t.mock.method(Date,'now',()=>now);
  const {port,sent,receive}=transport();const app=worker.createApp(port,{onInit(){}});
  receive(init);assert.deepEqual(await app.recap.getCurrentSeason(),{status:'unavailable'});assert.equal(sent.length,0);
  now=november;const pending=app.recap.getCurrentSeason();now=Date.UTC(2027,11,1);
  receive({kind:'response',id:'r-1',ok:true,result:sample()});
  await assert.rejects(pending,/invalid_recap_reply/);assert.equal(port.onmessage,null);
});
