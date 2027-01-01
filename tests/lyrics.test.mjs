import test from 'node:test';
import assert from 'node:assert/strict';
import { createLyricsResolver, createLrcLibProvider, createBoiduProvider, matchesLyricsRecording, bestLyricsRepresentation } from '../dist/lyrics.js';

const query = { title: 'Synthetic Song', artist: 'Fixture Artist', album: 'Fixture Album', durationSeconds: 123 };
const fakeRecord = (provider, sync='plain', changes={}) => ({
  provider, providerTrackId:'42', recording:query, instrumental:false,
  representations:[{format:sync==='plain'?'plain':'lrc',sync,text:sync==='plain'?'fixture line':'[00:01.00] fixture line'}],
  credits:[{label:provider}], cache:{kind:'memory',maxAgeMs:10000}, ...changes,
});
const provider = (id, result, authorize=()=>true) => ({id, authorize, lookup:async()=>result});
const found = record => ({status:'found',record});
test('Auto prefers an exact synchronized recording over plain and explicit source does not fall back', async()=>{
  const resolver=createLyricsResolver({providers:[
    provider('local', found(fakeRecord('local'))),
    provider('lrclib', found(fakeRecord('lrclib','line'))),
  ]});
  const auto=await resolver.resolve(query);
  assert.equal(auto.record.provider,'lrclib');
  assert.equal((await resolver.resolve(query,'local')).record.provider,'local');
  assert.equal((await resolver.resolve(query,'kugou')).status,'unavailable');
});
test('matching never confuses different recordings, artists or timed unknown durations',async()=>{
  assert.equal(matchesLyricsRecording(query,{...query,title:'Synthetic Song live'}),false);
  assert.equal(matchesLyricsRecording(query,{...query,artist:'Unrelated'}),false);
  assert.equal(matchesLyricsRecording(query,{...query,durationSeconds:140}),false);
  const resolver=createLyricsResolver({providers:[provider('lrclib',found(fakeRecord('lrclib','line',{recording:{title:query.title,artist:query.artist}})))]});
  assert.equal((await resolver.resolve(query)).status,'not-found');
});
test('cache revalidates authorization and non-cacheable licensed text is not cached',async()=>{
  let allow=true,calls=0;
  const p={id:'musixmatch',authorize:()=>allow,lookup:async()=>{calls++;return found(fakeRecord('musixmatch','plain',{cache:{kind:'none'}}));}};
  const resolver=createLyricsResolver({providers:[p]});
  await resolver.resolve(query); await resolver.resolve(query);
  assert.equal(calls,2);
  allow=false;
  assert.equal((await resolver.resolve(query)).status,'not-authorized');
  assert.equal(calls,2);
  let approved=true,total=0;
  const r=createLyricsResolver({providers:[{id:'lrclib',authorize:()=>approved,lookup:async()=>{total++;return found(fakeRecord('lrclib'));}}]});
  await r.resolve(query); await r.resolve(query); assert.equal(total,1);
  approved=false; assert.equal((await r.resolve(query)).status,'not-authorized');
});
test('LRCLIB uses only documented fixed origin and retains explicit enhanced LRC and word Lyricsfile',async()=>{
  let now=100000, calls=0;
  const body={id:123,trackName:query.title,artistName:query.artist,albumName:query.album,duration:123,instrumental:false,hasWordSync:true,plainLyrics:'fixture line',syncedLyrics:'[00:01.00]<00:01.00>fixture',lyricsfile:'lines:\n  - words: []'};
  const p=createLrcLibProvider({client:'Sharpy test 1.0 (https://example.invalid)',now:()=>now,authorize:()=>true,
    request:async(url,init)=>{
      calls++; assert.equal(url.origin,'https://lrclib.net'); assert.equal(init.redirect,'error');
      assert.equal(init.headers['Lrclib-Client'],'Sharpy test 1.0 (https://example.invalid)');
      assert.equal(init.credentials,'omit');
      if(url.pathname==='/api/v2/search') return Response.json([{...body,hasPlainLyrics:true,hasSyncedLyrics:true}]);
      if(url.pathname==='/api/get/123') return Response.json(body);
      assert.equal(url.pathname,'/api/get'); assert.equal(url.searchParams.get('track_name'),query.title);
      return Response.json(body);
    }});
  const signal=new AbortController().signal;
  const result=await p.lookup(query,signal);
  assert.equal(result.status,'found');
  assert.equal(bestLyricsRepresentation(result.record).sync,'word');
  assert.equal(result.record.representations.some(x=>x.format==='lyricsfile'&&x.sync==='word'),true);
  assert.equal((await p.lookup(query,signal)).status,'rate-limited'); assert.equal(calls,1);
  now+=1000;
  const list=await p.search('fixture',signal);
  assert.equal(list.length,1); assert.equal(Object.hasOwn(list[0],'lyricsfile'),false);
  now+=1000;
  assert.equal((await p.getSelection(list[0],signal)).status,'found');
});
test('LRCLIB respects Retry-After and returns no text for denied lookup',async()=>{
  let now=0,calls=0,allowed=false;
  const p=createLrcLibProvider({client:'Fixture 1.0 (https://example.invalid)',now:()=>now,authorize:()=>allowed,
    request:async()=>{calls++;return new Response('slow',{status:429,headers:{'Retry-After':'10'}});}});
  const signal=new AbortController().signal;
  assert.equal((await p.lookup(query,signal)).status,'not-authorized'); assert.equal(calls,0);
  allowed=true;
  assert.deepEqual(await p.lookup(query,signal),{status:'rate-limited',retryAfterMs:10000});
  now=5000; assert.deepEqual(await p.lookup(query,signal),{status:'rate-limited',retryAfterMs:5000}); assert.equal(calls,1);
});
test('time limits bound a stalled provider and cancellation stops fallback',async()=>{
  const never={id:'lrclib',authorize:()=>true,lookup:()=>new Promise(()=>{})};
  const r=createLyricsResolver({providers:[never,provider('local',found(fakeRecord('local')))],timeoutMs:100});
  assert.equal((await r.resolve(query)).record.provider,'local');
  const controller=new AbortController();
  const pending=r.resolve(query,'auto',controller.signal); controller.abort();
  assert.equal((await pending).status,'unavailable');
});

test('Boidu uses cache-only documented endpoint, metadata query and explicit word timing', async () => {
  let now=0, calls=0;
  let responseMode='HIT';
  const timed='<tt xmlns="http://www.w3.org/ns/ttml"><body><div><p begin="00:00:01.000" end="00:00:02.000"><span begin="00:00:01.000" end="00:00:01.250">fixture</span></p></div></body></tt>';
  const p=createBoiduProvider({now:()=>now,authorize:()=>true,request:async(url,init)=>{
    calls++;
    assert.equal(url.origin,'https://api.betterlyrics.org');
    assert.equal(url.pathname,'/getLyrics');
    assert.deepEqual([...url.searchParams], [['s',query.title],['a',query.artist],['al',query.album],['d','123']]);
    assert.equal(init.credentials,'omit');assert.deepEqual(init.headers,{Accept:'application/json'});
    if(responseMode==='401') return Response.json({}, {status:401});
    if(responseMode==='429') return new Response('wait',{status:429,headers:{'Retry-After':'5'}});
    return Response.json({ttml:timed},{headers:{'X-Cache-Status':responseMode}});
  }});
  const signal=new AbortController().signal;
  assert.equal((await p.lookup({title:query.title,artist:query.artist},signal)).status,'not-found'); assert.equal(calls,0);
  const r=createLyricsResolver({providers:[p]});
  const result=await r.resolve(query);
  assert.equal(result.status,'found');
  assert.equal(result.record.providerTrackId,null);
  assert.equal(result.record.matchBasis,'cache-query');
  assert.equal(bestLyricsRepresentation(result.record).sync,'word');
  now+=1000;responseMode='MISS';
  assert.equal((await p.lookup(query,signal)).status,'unavailable');
  now+=1000;responseMode='401';
  assert.equal((await p.lookup(query,signal)).status,'unavailable');
  now+=1000;responseMode='429';
  assert.deepEqual(await p.lookup(query,signal),{status:'rate-limited',retryAfterMs:5000});
  assert.equal(calls,4);
});
