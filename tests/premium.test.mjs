import test from 'node:test';
import assert from 'node:assert/strict';
import premium from '@sharpichka/sdk/premium';

test('premium module returns only the authoritative boolean, without caching', async () => {
  const calls = [];
  let active = true;
  const client = premium.bind({ isActive: () => { calls.push('status'); return active; } }, scope => {
    calls.push(scope);
    return true;
  });
  assert.equal(premium.scopes.isActive, 'premium:own:read');
  assert.equal(await client.isActive(), true);
  active = false;
  assert.equal(await client.isActive(), false);
  assert.deepEqual(calls, ['premium:own:read', 'status', 'premium:own:read', 'premium:own:read', 'status', 'premium:own:read']);
  assert.deepEqual(Object.keys(client), ['isActive']);
  assert.ok(Object.isFrozen(client));
  assert.ok(Object.isFrozen(premium.scopes));
});

test('missing binding and absent or invalid grants fail closed before lookup', async () => {
  let calls = 0;
  const handler = { isActive: () => { calls++; return true; } };
  await assert.rejects(premium.bind({}, () => true).isActive(), /social_operation_not_bound/);
  for (const grant of [false, undefined, 'true', 1]) {
    await assert.rejects(premium.bind(handler, () => grant).isActive(), /social_access_denied/);
  }
  await assert.rejects(premium.bind(handler, async () => { throw new Error('internal'); }).isActive(), /social_access_denied/);
  assert.throws(() => premium.bind(handler), /invalid_social_bindings/);
  assert.equal(calls, 0);
});

test('account-switch or revocation while lookup awaits discards even valid response', async () => {
  let granted = true;
  let finish;
  let started;
  const pending = new Promise(resolve => { finish = resolve; });
  const began = new Promise(resolve => { started = resolve; });
  const client = premium.bind({ isActive: () => { started(); return pending; } }, () => granted);
  const result = client.isActive();
  await began;
  granted = false;
  finish(true);
  await assert.rejects(result, /social_access_denied/);
  await assert.rejects(client.isActive(), /social_access_denied/);
});

test('caller cannot select any account or pass extraneous input', async () => {
  let calls = 0;
  const client = premium.bind({ isActive: () => { calls++; return true; } }, () => true);
  await assert.rejects(client.isActive('other-account'), /invalid_social_data/);
  await assert.rejects(client.isActive({ userId: 'target' }), /invalid_social_data/);
  await assert.rejects(client.isActive(undefined), /invalid_social_data/);
  assert.equal(calls, 0);
});

test('malformed provider output and billing details never become status', async () => {
  for (const result of [null, 'true', 1, [], { active: true, price: 99 }, { plan: 'premium' }]) {
    await assert.rejects(premium.bind({ isActive: () => result }, () => true).isActive(), /invalid_social_data/);
  }
  await assert.rejects(premium.bind({ isActive: () => { throw new Error('private-billing-detail'); } }, () => true).isActive(), error => {
    assert.equal(error.message, 'social_operation_failed');
    return true;
  });
});

test('bindings are exact, data-only own methods; caller cannot expand capability', async () => {
  assert.throws(() => premium.bind({ isActive: () => true, setActive: () => true }, () => true), /invalid_social_bindings/);
  const inherited = Object.create({ isActive: () => true });
  assert.throws(() => premium.bind(inherited, () => true), /invalid_social_bindings/);
  let getterCalls = 0;
  const getter = Object.defineProperty({}, 'isActive', { enumerable: true, get() { getterCalls++; return () => true; } });
  assert.throws(() => premium.bind(getter, () => true), /invalid_social_bindings/);
  assert.equal(getterCalls, 0);
  const bindings = { isActive: () => true };
  const client = premium.bind(bindings, () => true);
  bindings.isActive = () => false;
  assert.equal(await client.isActive(), true);
});
