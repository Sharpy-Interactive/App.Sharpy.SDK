import test from 'node:test';
import assert from 'node:assert/strict';
import services from '@sharpichka/sdk/services';
import { MenuDispatcher } from '@sharpichka/sdk/bot';

test('same definition supports isolated slots and locales', async () => {
  const definition = services.define('desk', ({host,translate,onDispose}) => {
    host.push(translate({en:'Desk',ru:'Пульт',be:'Пульт',uk:'Пульт'}));
    onDispose(() => { host.push('closed'); });
  });
  const a=[], b=[];
  const one=definition.mount(a,'ru'), two=definition.mount(b,'en');
  await Promise.all([one.ready,two.ready]);
  await one.dispose();
  assert.deepEqual(a,['Пульт','closed']);
  assert.deepEqual(b,['Desk']);
  assert.equal(two.signal.aborted,false);
  await two.dispose();
});
test('dispose before start prevents setup',async()=>{
  const instance=services.define('early',()=>assert.fail()).mount({},'en');
  await instance.dispose();
  await instance.ready;
  assert(instance.signal.aborted);
});
test('abort during setup waits for late resources and unwinds once in reverse order',async()=>{
  const calls=[];
  const gate=Promise.withResolvers();
  const instance=services.define('late',async({onDispose,signal})=>{
    onDispose(()=>{ calls.push(1); });
    await gate.promise;
    assert(signal.aborted);
    return ()=>{ calls.push(2); };
  }).mount({},'en');
  await Promise.resolve();
  const stop=instance.dispose();
  assert.equal(stop,instance.dispose());
  gate.resolve();
  await stop;
  await instance.ready;
  assert.deepEqual(calls,[2,1]);
});
test('failed setup still releases resources even if another cleanup fails',async()=>{
  let released=false;
  const instance=services.define('error',({onDispose})=>{
    onDispose(()=>{released=true;});
    onDispose(()=>{throw Error('cleanup');});
    throw Error('start');
  }).mount({},'en');
  await assert.rejects(instance.ready,/service_start_failed/);
  await assert.rejects(instance.dispose(),/service_cleanup_failed/);
  assert(released);
});
test('menu dispatch preserves actor, token and receiver and never retries a failed command',async()=>{
  const actor={id:'fixture'};
  const port={calls:0,async handle(...args){
    this.calls++;
    assert.deepEqual(args,[actor,'menu','','once']);
    throw Error('denied');
  }};
  await assert.rejects(new MenuDispatcher(port).dispatch({actor,command:'menu',token:'once'}),/denied/);
  assert.equal(port.calls,1);
});
