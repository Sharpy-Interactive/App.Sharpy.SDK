import permissions from '@sharpichka/sdk/permissions';
import queueSdk, { type QueueBackend } from '@sharpichka/sdk/queue';
import playerSdk, { type PlayerBackend } from '@sharpichka/sdk/player';

const policy = permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const sameResource = permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const roles = sameResource
  ? permissions.bindRoles('team', ['author', 'suspended'], { author: true, suspended: false })
  : {};
export const decision = policy.explain('publish', roles, { not: 'team.suspended' });

export function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  return {
    queue: queueSdk.create(resolveQueue),
    player: playerSdk.create(resolvePlayer),
  };
}
