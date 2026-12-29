import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpy } from '@sharpichka/sdk';
import { sharpy as nodeSdk } from '@sharpichka/sdk/node';
import { createPermissions, bindRoles, matchesScope } from '@sharpichka/sdk/permissions';

const definition = () => ({
  roles: ['team.author', 'team.reviewer', 'team.suspended'],
  grants: { publish: ['team.author'], review: ['team.reviewer'] },
});

test('both entry points expose the generic API without host configuration', () => {
  assert.equal(sharpy.permissions, nodeSdk.permissions);
  assert.equal(sharpy.permissions.create, createPermissions);
  assert.equal(sharpy.permissions.can, undefined);
});

test('scope checks require nonempty, matching own identity dimensions', () => {
  const scope = { project: 'p', actor: 'a' };
  assert.equal(matchesScope(scope, { ...scope }), true);
  assert.equal(matchesScope(scope, { ...scope, actor: 'b' }), false);
  assert.equal(matchesScope(scope, Object.create(scope)), false);
  assert.equal(matchesScope({}, {}), false);
  assert.equal(matchesScope({ actor: ' ' }, { actor: ' ' }), false);
});

test('binding ignores inherited, undeclared and nonboolean claims', () => {
  const claims = Object.assign(Object.create({ reviewer: true }), {
    author: true,
    extra: true,
    suspended: 1,
  });
  const roles = bindRoles('team', ['author', 'reviewer', 'suspended'], claims);
  assert.deepEqual(roles, { 'team.author': true });
  assert.equal(Object.isFrozen(roles), true);
});

test('definitions, list results and separate instances cannot mutate a policy', () => {
  const config = definition();
  const policy = createPermissions(config);
  const restricted = createPermissions(config, 'publish:team.author,review');
  config.grants.publish.push('team.reviewer');
  policy.list()[0].roles.push('team.reviewer');
  assert.equal(policy.can('publish', { 'team.reviewer': true }), false);
  assert.equal(policy.can('publish', { 'team.author': true }), true);
  assert.equal(restricted.can('publish', { 'team.author': true }), false);
  assert.equal(restricted.explain('review', { 'team.reviewer': true }).reason, 'disabled');
  assert.equal(policy.explain('toString', {}).reason, 'unknown_action');
});

test('compound rules can narrow access and reject malformed input even under negation', () => {
  const policy = createPermissions(definition());
  const roles = { 'team.author': true };
  const rule = { all: [{ any: ['team.author', 'team.reviewer'] }, { not: 'team.suspended' }] };
  assert.equal(policy.can('publish', roles, rule), true);
  assert.equal(policy.can('publish', { ...roles, 'team.suspended': true }, rule), false);
  assert.equal(policy.can('review', roles, rule), false);
  const cycle = {};
  cycle.not = cycle;
  for (const invalid of [
    cycle,
    { not: 'unknown' },
    { any: ['team.author', 'unknown'] },
    { all: [] },
    { not: { any: [] } },
    { all: Array(130).fill('team.author') },
  ]) {
    assert.equal(policy.explain('publish', roles, invalid).reason, 'condition_failed');
  }
});

test('unknown grants and configuration mistakes fail at initialization', () => {
  assert.throws(
    () => createPermissions({ roles: ['a'], grants: { read: ['b'] } }),
    /invalid_permission_grant/,
  );
  assert.throws(
    () => createPermissions(definition(), 'publish:team.reviewer'),
    /unknown_permission_override/,
  );
});
