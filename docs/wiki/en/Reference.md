# Public API reference

[← Documentation home](Home.md) · [Русский](../ru/Reference.md)

All public service entry points use lowercase `sharpy` namespaces. The application-facing SDK uses lowercase namespaces. The three host modules also export named factory functions and types for adapters. Types and internal parsing helpers are not alternative execution routes.

## Browser root

`sharpy` (frozen object): `version` (protocol string), `activities: ActivitiesService`, `runtime: RuntimeService`, `panels: PanelsService`, `permissions`, `queue`, `player`. Independent browser-safe module imports expose the same service under their own lowercase `sharpy` object. Bot and Tricks have separate Node-only package entry points or the `@sharpichka/sdk/node` aggregate.

## Activities

| Object | Method | Return |
| --- | --- | --- |
| sharpy.activities | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity or null |
| | newActivity(id: string) | ActivityBuilder |
| ActivityBuilder | setName(LocalizedText), setDescription(LocalizedText), setEntrypoint(string) | this |
| | setViews(readonly string[]), setImmersiveViews(readonly string[]) | this |
| | setScopes(scopes), setScopeJustifications(map), clearScopeJustifications(), setAchievements(definitions), clearAchievements(), setPermanent(), setSeasonal(start,end) | this |
| | build() | Activity |
| Activity | getId(), getEntrypoint() | string |
| | getName(locale?), getDescription(locale?) | string |
| | getViews(), getImmersiveViews() | readonly string[] copies |
| | getScopes(), getEffectiveScopes(mode) | readonly ActivityScope[] |
| | getScopeJustifications() | ActivityScopeJustifications |
| | getAchievements() | readonly ActivityAchievementDefinition[] |
| | getAvailability() | ActivityAvailability copy |
| | isAvailable(account, now?) | boolean |
| | toJSON() | ActivityManifest copy |

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale`, and `LocalizedText` are source types. Manifest and canonical availability constraints: [Activities](Activities.md).

## Console tooling

| Object | Method | Return |
| --- | --- | --- |
| sharpy.runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (editor declarations) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Callback running is local tooling, not remote execution. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack`, and domain interfaces are typed from existing capabilities. Some fields are optional because a trigger may not provide them.

Hosted script `sharpy` and per-run listener namespaces are separate from tooling. Refer to [Console runtime map](Console.md#4-scoped-capability-map) for exact scoped bindings and typed event semantics.

## Panels

| Object | Method | Return |
| --- | --- | --- |
| sharpy.panels | connect(transport, options) | PanelApp |
| | newStack(), newRow() | PanelViewBuilder |
| | getScopes(), getSensitiveScopes() | readonly scope arrays |
| | validateCapabilities(input) | PanelCapabilityManifest or null (metadata only) |
| PanelViewBuilder | addHeading(text), addText(text), addButton(id,label,disabled?) | this |
| | addImage(url,alt), addMedia(url,label), addNode(nodeOrBuilder) | this |
| | build() | RuntimeNode |
| PanelApp | getContext() | PanelContext or null |
| | hasDeclaredScope(scope) | boolean (declaration only) |
| | render(nodeOrBuilder) | this |
| | getData<K extends BrokerScope>(scope) | Promise<ScopeResults[K]> |
| | requestHttp(url, method?, body?) | Promise<{mime,text}> |
| | close() | void |

`PanelOptions` combines declared permissions, network, init/error/press callbacks. The application object is supplied in both init and press callbacks. `PanelTransport` is the worker's explicit `postMessage/onmessage` pair. Full scope list: [Panels](Panels.md).

## Bot (Node-only)

| Object/method | Return |
| --- | --- |
| sharpy.bot.connect(BotOptions) | BotClient (bot ID and dedicated credential) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` contains botId, pollAfterMs and bounded channel/config entries. Error responses and authorization are enforced independently by the server.

## Tricks (Node-only)

| Object/method | Return |
| --- | --- |
| sharpy.tricks.connect(config, options?) | TricksClient bound to temporary local config |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Config and event types are documented in [Tricks](Tricks.md). The boolean means HTTP 204 accepted local diagnostic event only.

## Permissions, queue and player host bindings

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
