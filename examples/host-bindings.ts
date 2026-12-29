import { sharpy } from '@sharpichka/sdk';
import type { QueueBackend, PlayerBackend } from '@sharpichka/sdk';

const policy = sharpy.permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const sameResource = sharpy.permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const roles = sameResource
  ? sharpy.permissions.bindRoles('team', ['author', 'suspended'], { author: true, suspended: false })
  : {};
export const decision = policy.explain('publish', roles, { not: 'team.suspended' });

export function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  return {
    queue: sharpy.queue.create(resolveQueue),
    player: sharpy.player.create(resolvePlayer),
  };
}
