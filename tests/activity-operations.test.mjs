import test from 'node:test';
import assert from 'node:assert/strict';
import operations from '@sharpichka/sdk/activity-operations';

test('trusted operation allowlists bind exact namespace, preserve sync/async results and errors', async () => {
  const denied = new Error('host_denied');
  const source = {status: () => ({ready:true}), async complete(input) { return input*2; }, deny: () => { throw denied; }};
  const client = operations.bind('demo-activity',source);
  source.status=()=>({ready:false});source.extra=()=>1;
  assert(Object.isFrozen(client));assert.equal(client.getNamespace(),'demo-activity');
  assert.deepEqual(await client.invoke('status',undefined),{ready:true});
  assert.equal(await client.invoke('complete',6),12);
  await assert.rejects(client.invoke('deny',undefined),error=>error===denied);
  await assert.rejects(client.invoke('extra',undefined),/not_bound/);
});
test('no dynamic traversal, inherited/forged bindings, accessors or malformed namespaces', async () => {
  let accessed=0; const getter=Object.defineProperty({},'status',{get(){accessed++;return ()=>1;},enumerable:true});
  const tooMany=Object.fromEntries(Array.from({length:129},(_,i)=>['op'+i,()=>0]));
  for(const value of [null,{},[],getter,Object.create({status:()=>1}),{status:null},{'a.b':()=>1},{'status\n':()=>1}, {'constructor':()=>1}, {'prototype':()=>1}, tooMany, {[Symbol('x')]:()=>1}]) assert.throws(()=>operations.bind('demo',value),/invalid_activity_operation_bindings/);
  assert.equal(accessed,0);
  for(const namespace of ['../other','A','demo\n','constructor',null])assert.throws(()=>operations.bind(namespace,{status:()=>1}),/invalid_activity_operation_namespace/);
  const client=operations.bind('demo',{status:()=>1});
  for(const name of ['status\n','constructor','prototype','__proto__','toString','status.call','another.status',{},null])await assert.rejects(client.invoke(name,undefined),/not_bound/);
});
test('namespace binding is local; trusted handler rechecks authority each call and never retries', async () => {
  let authorized=true,calls=0;
  const first=operations.bind('demo',{status:()=>{calls++;if(!authorized)throw Error('revoked');return 'first';}});
  const other=operations.bind('other',{status:()=> 'other'});
  assert.equal(await first.invoke('status',undefined),'first');authorized=false;
  await assert.rejects(first.invoke('status',undefined),/revoked/);assert.equal(calls,2);
  assert.equal(await other.invoke('status',undefined),'other');
  for(const method of ['register','request','setNamespace','send','grant'])assert.equal(method in first,false);
});
