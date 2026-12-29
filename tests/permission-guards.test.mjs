import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpy, PermissionDeniedError } from '@sharpichka/sdk';
import { permissions, permissionRules } from '@sharpichka/sdk/permissions';

const makePolicy = (disabled = '') => permissions.create({
  roles: ['editor', 'reader', 'suspended'],
  grants: { 'doc.write': ['editor'], 'doc.read': ['reader'] },
}, disabled);
const member = { editor: true, reader: true };
function decorate(target, name, decorator) {
  const descriptor = Object.getOwnPropertyDescriptor(target, name);
  decorator(target, name, descriptor);
  Object.defineProperty(target, name, descriptor);
}
function denied(reason, action = 'doc.write') {
  return error => error instanceof PermissionDeniedError && error.code === 'permission_denied' &&
    error.reason === reason && error.action === action &&
    error.message === 'permission_denied';
}

test('methods retain receiver and result, deny before side-effects, and never inspect arguments as facts', async () => {
  const contexts = new WeakMap();
  const guards = permissions.createGuards(makePolicy(), receiver => contexts.get(receiver));
  class Doc {
    count = 0;
    update(value) { this.count++; return value; }
    async updateLater(value) { this.count++; return value; }
  }
  decorate(Doc.prototype, 'update', guards.method('doc.write'));
  decorate(Doc.prototype, 'updateLater', guards.method('doc.write'));
  const doc = new Doc();
  assert.throws(() => doc.update({ editor: true }), denied('missing_context'));
  assert.equal(doc.count, 0);
  contexts.set(doc, member);
  const object = {};
  assert.equal(doc.update(object), object);
  assert.equal(await doc.updateLater(object), object);
  assert.equal(doc.count, 2);
  contexts.set(doc, {});
  assert.throws(() => doc.update(object), denied('missing_grant'));
  await assert.rejects(async () => doc.updateLater(object), denied('missing_grant'));
  assert.equal(doc.count, 2);
  assert.throws(() => doc.update.call({}), denied('invalid_receiver'));
  const detached = doc.update;
  assert.throws(() => detached(object), denied('invalid_receiver'));
  assert.throws(() => Doc.prototype.update(object), denied('invalid_receiver'));
});

test('class defaults narrow guards across inheritance and static receivers, including late decorators', () => {
  const contexts = new WeakMap();
  const guards = permissions.createGuards(makePolicy(), receiver => contexts.get(receiver));
  class Base {
    update() { return this; }
    static update() { return this; }
  }
  class Child extends Base {}
  decorate(Base.prototype, 'update', guards.method('doc.write'));
  decorate(Base, 'update', guards.method('doc.write'));
  guards.class('doc.read')(Base);
  guards.class('doc.write', permissionRules.not('suspended'))(Child);
  const child = new Child();
  contexts.set(child, { editor: true });
  assert.throws(() => child.update(), denied('missing_grant', 'doc.read'));
  contexts.set(child, { ...member, suspended: true });
  assert.throws(() => child.update(), denied('condition_failed'));
  contexts.set(child, member);
  assert.equal(child.update(), child);
  contexts.set(Child, member);
  assert.equal(Child.update(), Child);
  contexts.set(Child, { ...member, suspended: true });
  assert.throws(() => Child.update(), denied('condition_failed'));
  const base = new Base();
  contexts.set(base, { ...member, suspended: true });
  assert.equal(base.update(), base);
});

test('guarded accessor protects private field reads and writes independently', () => {
  let facts = member;
  const guards = sharpy.permissions.createGuards(makePolicy(), () => facts);
  class Doc {
    #secret = 42;
    get secret() { return this.#secret; }
    set secret(value) { this.#secret = value; }
  }
  decorate(Doc.prototype, 'secret', guards.accessor('doc.write'));
  const doc = new Doc();
  assert.equal(doc.secret, 42);
  facts = {};
  assert.throws(() => doc.secret, denied('missing_grant'));
  assert.throws(() => { doc.secret = 7; }, denied('missing_grant'));
  facts = member;
  assert.equal(doc.secret, 42);
  doc.secret = 9;
  assert.equal(doc.secret, 9);
  assert.throws(() => guards.accessor('doc.write')({}, 'raw', undefined), /requires_accessor/);
  assert.throws(() => guards.method('doc.write')({}, 'raw', { value: 1 }), /requires_method/);
});

test('context validation fails closed, without reading accessors or inherited claims', () => {
  let facts = member;
  const guards = permissions.createGuards(makePolicy(), () => facts);
  let read = false;
  const getterFacts = Object.defineProperty({}, 'editor', { get() { read = true; return true; } });
  for (const invalid of [false, 0, 'true', [], Promise.resolve(member), new Map(), { editor: 1 },
    { editor: true, suspended: 'no' }, Object.create(member), getterFacts, { [Symbol()]: true }]) {
    facts = invalid;
    assert.throws(() => guards.require({}, 'doc.write'), denied('invalid_context'));
  }
  assert.equal(read, false);
  facts = null;
  assert.throws(() => guards.require({}, 'doc.write'), denied('missing_context'));
  facts = Object.assign(Object.create(null), member);
  guards.require({}, 'doc.write');
  const failure = permissions.createGuards(makePolicy(), () => { throw new Error('confidential'); });
  assert.throws(() => failure.require({}, 'doc.write'), denied('context_error'));
  assert.throws(() => guards.require(null, 'doc.write'), denied('invalid_receiver'));
});

test('policy denial and immutable rule composition cannot be overridden by declaration mutation', () => {
  let facts = member;
  const guards = permissions.createGuards(makePolicy(), () => facts);
  const rule = { not: 'suspended' };
  const compound = permissionRules.all('editor', rule);
  assert.equal(Object.isFrozen(compound.all), true);
  assert.equal(Object.isFrozen(compound.all[1]), true);
  class Doc { update() { return 1; } }
  decorate(Doc.prototype, 'update', guards.method('doc.write', rule));
  rule.not = 'reader';
  assert.equal(new Doc().update(), 1);
  facts = { ...member, suspended: true };
  assert.throws(() => new Doc().update(), denied('condition_failed'));
  const disabled = permissions.createGuards(makePolicy('doc.write'), () => member);
  assert.throws(() => disabled.require({}, 'doc.write'), denied('disabled'));
  assert.throws(() => guards.require({}, 'unknown'), denied('unknown_action', 'unknown'));
  assert.throws(() => guards.require({}, 'doc.write', { not: 'unknown' }), denied('condition_failed'));
  const cycle = {};
  cycle.not = cycle;
  assert.throws(() => guards.method('doc.write', cycle), /invalid_permission_rule/);
  assert.throws(() => permissionRules.any(), /invalid_permission_rule/);
  assert.throws(() => permissionRules.all({ all: Array(200).fill('editor') }), /invalid_permission_rule/);
});

test('isolated guard factories have no mutable public registry or cross-factory class defaults', () => {
  const a = permissions.createGuards(makePolicy(), () => ({ editor: true }));
  const b = permissions.createGuards(makePolicy(), () => ({ editor: true }));
  class Doc { a() { return 1; } b() { return 2; } }
  decorate(Doc.prototype, 'a', a.method('doc.write'));
  decorate(Doc.prototype, 'b', b.method('doc.write'));
  a.class('doc.read')(Doc);
  assert.throws(() => new Doc().a(), denied('missing_grant', 'doc.read'));
  assert.equal(new Doc().b(), 2);
  assert.ok(Object.isFrozen(a));
  assert.equal(a.classRequirements, undefined);
});
