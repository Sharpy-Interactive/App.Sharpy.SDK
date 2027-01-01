# Public API reference

[← Documentation home](Home.md) · [Русский](../ru/Reference.md)

Independent subpaths export a default service where applicable; `panel-package` provides named exports only. No root aggregate exists. Bot and Tricks are Node-only. Shared types are available via `@sharpichka/sdk/types`; use `@sharpichka/sdk/activity-worker` for worker lifecycle. Hosted Console virtual imports are distinct from npm entry points. All paths below use the `@sharpichka/sdk/` prefix.

## Activities

| Object | Method | Return |
| --- | --- | --- |
| activities | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity or null |
| | define(config: ActivityDefinition) | Activity |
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

### Hosted activity Worker (`activity-worker`, 0.11.0 candidate)

| Object/method | Return |
| --- | --- |
| `activityWorker.createApp(transport, options)` | ActivityWorkerApp |
| `activityWorker.view(layout?, imagePolicy?)` | ActivityViewBuilder |
| `app.getContext()` | readonly activityId/view pair or null |
| `app.render(viewOrBuilder)`, `app.close()` | app, void |
| `app.achievements.listDefinitions(limit = 3, cursor = null)` | Promise<AchievementDefinitionPage> (items of definition/revision, nextCursor) |
| `app.achievements.getDefinition(achievementId)` | Promise<VersionedAchievementDefinition> |
| `app.achievements.getState(achievementId)` | Promise<AchievementState> (progress, unlocked, unlockedAt) |
| `parseActivityAchievementRequest(value)`, `parseActivityAchievementReply(value)` | exact request/reply or null |
| `parseActivityAchievementResult(request, value)` | validated bounded result or null |

Only the reviewed current activity and signed-in viewer can be read. Definitions require
`achievements:definitions:read:activity`; self progress requires
`achievements:progress:read:self` and an account launch. These are requested scopes,
not grants. Call the reader after initialization, catch rejected requests and do not infer
persisted progress from a local game. A supporting trusted host must independently bind
the exact artifact, current scope and lease; admin preview or older hosts may deny reads.
At most three definitions per page, four unresolved requests, 200 requests per app
instance, and the host may set stricter limits. No direct HTTP/network, arbitrary subject,
write/award operation or credential is exposed by this reader. The render-only
`parseActivityWorkerMessage` and `ActivityWorkerViewSession` remain unchanged; a host
routes the separate reviewed read request first. See [Activities](Activities.md) and
[Achievements](Achievements.md).



## Activity overlay vocabulary (`activity-overlay`)

| Method | Return |
| --- | --- |
| `isAnchorId(unknown)` | boolean (semantic name only) |
| `parseEffect(unknown)` | ActivityEffectCommand or null |
| `parseGesture(unknown)` | ActivityGesture or null |
| `quantizePoint(x, y)` | ActivityGesturePoint or null (normalized fractions; 16×16) |

See [overlay contract and trust boundaries](Activities.md#semantic-overlay-vocabulary-080). No DOM, transport, permission or event-trust APIs.

## Activity operations (`activity-operations`)

| Method | Return |
| --- | --- |
| `bind<Contracts>(namespace, handlers)` | ActivityOperationsClient<Contracts> |
| `getNamespace()` | string |
| `invoke(operation, input)` | Promise of selected typed output |

See [trusted activity operations](Activities.md#trusted-activity-operations-080). This service is an in-process allowlist, not a transport or public executable capability.

## Console tooling

| Object | Method | Return |
| --- | --- | --- |
| runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (editor declarations) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Callback running is local tooling, not remote execution. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack`, and domain interfaces are typed from existing capabilities. Some fields are optional because a trigger may not provide them.

Hosted script `sharpy` and per-run listener namespaces are separate from tooling. Refer to [Console runtime map](Console.md#4-scoped-capability-map) for exact scoped bindings and typed event semantics.

## Panels

| Object | Method | Return |
| --- | --- | --- |
| panels | connect(transport, options) | PanelApp |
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

### Portable panel metadata (`panel-package`, 0.11.0 candidate)

| Named export | Return |
| --- | --- |
| `parsePanelPackageMetadata(manifestText, artifactText)` | PortablePanelMetadata or throws a bounded validation error |
| `panelLocale(localized, requested)` | selected string (requested locale, base locale, EN, RU, first entry) |
| `MAX_PANEL_METADATA_BYTES` | 65,536 bytes per JSON resource |
| `PANEL_PACKAGE_FILES` | readonly exact three input filenames |

This subpath has named exports only. The parser checks shape, declaration partition,
locale, dimensions, file descriptors and digest syntax, not the actual bytes or a
signature. It returns untrusted `permissions`, optional `requiredPermissions` and
`optionalPermissions`, `network` and `sensitiveRationales`. These are declarations,
not authority. Host validation must verify actual SHA-256 values, source admission,
permissions, author, brand reservations and network allowlists. No code execution,
file reading, package installation or admission occurs. See [Panels](Panels.md).



## Bot (Node-only)

| Object/method | Return |
| --- | --- |
| botSdk.connect(BotOptions) | BotClient (bot ID and dedicated credential) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` contains botId, pollAfterMs and bounded channel/config entries. Error responses and authorization are enforced independently by the server.

## Tricks (Node-only)

| Object/method | Return |
| --- | --- |
| tricksSdk.connect(config, options?) | TricksClient bound to temporary local config |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Config and event types are documented in [Tricks](Tricks.md). The boolean means HTTP 204 accepted local diagnostic event only.

## Permissions, queue and player host bindings

New in package 0.2.0. These modules are pure mechanisms, not remote APIs. Importing the package never connects to a channel or independently grants any platform permission.

### Permission policy

```ts
import permissions from '@sharpichka/sdk/permissions';

const evidence = { author: true, suspended: false }; // trusted server snapshot
const sameResource = permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const policy = permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = sameResource
  ? permissions.bindRoles('team', ['author', 'suspended'], evidence)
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
import queueSdk, { type QueueBackend } from '@sharpichka/sdk/queue';
import playerSdk, { type PlayerBackend } from '@sharpichka/sdk/player';

function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  const queue = queueSdk.create(resolveQueue);
  const player = playerSdk.create(resolvePlayer);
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

`queueSdk.createLocal({read, clear, notify})` provides `length`, `getTracks()`, `clear()`, `removeTrackAt(index)`, `moveTrack(from,to)` for a host-owned local queue. Invalid indices do nothing, snapshots preserve the track references, and mutations notify listeners. This is not a persistence or network API.

| Player method | Operation |
| --- | --- |
| `play()`, `pause()`, `toggle()` | Playback through current authorized backend |
| `deleteFromHistory(id?)`, `clearHistory()` | Host history operations |
| `hasPreviousTrack()`, `previous({force}?)` | Query and request backward navigation |

Import defaults from `@sharpichka/sdk/permissions`, `@sharpichka/sdk/queue` and `@sharpichka/sdk/player`. The real hosted Console has a separate bounded runtime, not these host factories. Never pass a privileged backend or trust a client-provided role fact in an untrusted script. Perform server-side checks for every protected operation; a UI preview is not an authorization decision.
