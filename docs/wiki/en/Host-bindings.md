# Permissions, queue and player host bindings

[← Documentation home](Home.md) · [Русский](../ru/Host-bindings.md)


New in package 0.2.0. These modules are pure mechanisms, not remote APIs. Importing the package never connects to a channel or independently grants any platform permission.

### Permission policy

```ts
import { sharpy } from '@sharpichka/sdk';

const evidence = { author: true, suspended: false }; // trusted server snapshot
const sameResource = sharpy.permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const policy = sharpy.permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = sameResource
  ? sharpy.permissions.bindRoles('team', ['author', 'suspended'], evidence)
  : {};
const result = policy.explain('publish', roles, { not: 'team.suspended' });
// { allowed: true, reason: 'granted' }
```

| API | Meaning |
| --- | --- |
| `permissions.create({ roles, grants }, disabled?)` | Define typed actions and role catalog; optional comma-separated action or action:role overrides only disable grants |
| `permissions.matchesScope(expected, evidence)` | Match all nonempty expected identity dimensions against explicit own fields |
| `permissions.bindRoles(group, names, evidence)` | Bind explicit true own booleans to qualified roles |
| `policy.hasRole(role, facts)` | Check a known role |
| `policy.can(action, facts, rule?)` | Boolean permission decision |
| `policy.explain(action, facts, rule?)` | Stable decision: granted, unknown_action, disabled, missing_grant, condition_failed |
| `policy.list()` | Fresh active grants snapshot |

Rules take a role name or a nonempty `{all: [...]}`, `{any: [...]}`, or `{not: rule}` object. Unknown/malformed rules, including inside negation, fail closed. Evaluation is bounded. An additional rule never grants a missing action; it only narrows an existing grant. Use complete verified evidence for negative rules; missing flags count as absent. Host-specific role catalogs and server authorization are intentionally not bundled.

### Queue and player: typed host adapters

```ts
import { sharpy } from '@sharpichka/sdk';
import type { QueueBackend, PlayerBackend } from '@sharpichka/sdk';

function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  const queue = sharpy.queue.create(resolveQueue);
  const player = sharpy.player.create(resolvePlayer);
  return { queue, player };
}
```

The resolver runs lazily on each operation, allowing the host to maintain its own authorized context.

| Queue method | Operation |
| --- | --- |
| `addTrack(query, options?)` | Host resolves/adopts a source, preserves requester, order, owner/context, cancellation and documented settings; does not accept a duplicate/permission bypass |
| `addExistingTrack(track, options?)` | Host inserts an already resolved track with order and duplicate-check preference; host remains authoritative |
| `playTrack(id)`, `deleteTrack(id)`, `removeTrack(id)` | Address a queued occurrence |
| `skipRewardTrack()`, `skipTrack({learn}?)` | Request host skip |
| `clearQueue({requireAck}?)`, `checkDuplicate(query)` | Host clearing/duplicate policy |
| `shuffle()`, `playNow(track)` | Request host operations |

`sharpy.queue.createLocal({read, clear, notify})` provides `length`, `getTracks()`, `clear()`, `removeTrackAt(index)`, `moveTrack(from,to)` for a host-owned local queue. Invalid indices do nothing, snapshots preserve the track references, and mutations notify listeners. This is not a persistence or network API.

| Player method | Operation |
| --- | --- |
| `play()`, `pause()`, `toggle()` | Playback through current authorized backend |
| `deleteFromHistory(id?)`, `clearHistory()` | Host history operations |
| `hasPreviousTrack()`, `previous({force}?)` | Query and request backward navigation |

Subpaths expose named `permissions`, `queue` and `player` exports; the browser root and Node aggregate expose all three in `sharpy`. The real hosted Console script has its own bounded runtime, not these host factories. Never pass a privileged backend or trust a client-provided role fact in an untrusted script. Perform server-side checks for every protected operation; a UI preview is not an authorization decision.

For the unreleased decorator API, see [Permission guards](Permission-guards.md).
