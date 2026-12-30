import test from 'node:test';
import assert from 'node:assert/strict';
import { selectOperations } from '@sharpichka/sdk/services';

test('a service receives only selected operations and saved references expire', () => {
  const controller = new AbortController();
  const host = { count: 3, read(n) { return this.count + n; }, remove() {} };
  const view = selectOperations(host, ['read'], controller.signal);
  assert.deepEqual(Reflect.ownKeys(view), ['read']);
  assert.ok(Object.isFrozen(view));
  assert.equal(Object.getPrototypeOf(view), null);
  const read = view.read;
  assert.equal(read(2), 5);
  controller.abort();
  assert.throws(() => read(2), {name:'AbortError'});
});

test('rejects inherited, ambiguous and non-callable operations without invoking getters', () => {
  const host = { get secret() { assert.fail(); }, n: 1, read() {} };
  const {signal} = new AbortController();
  for (const names of [['secret'], ['n'], ['constructor'], ['toString'], ['read','read'], ['missing']]) {
    assert.throws(() => selectOperations(host, names, signal), /invalid_operation/);
  }
  assert.deepEqual(Object.keys(selectOperations(host, [], signal)), []);
});
