# Achievements SDK (0.6.0)

`@sharpichka/sdk/achievements` is a dependency-free catalog and typed host binding, also available as `sharpy.achievements`. It is not a permission grant or persistence engine.

```ts
import { sharpy } from '@sharpichka/sdk';
const catalog = sharpy.achievements.catalog([
  sharpy.achievements.newAchievement('first-run')
    .title({ en: 'First run', ru: 'Первый забег' })
    .description('Finish a run')
    .counter(1).icon('run-badge').build(),
] as const);
const definition = catalog.getDefinition('first-run');
```

- `define({ id, title, description, progress, icon?, hidden? })` is the equivalent data-based builder. IDs and icon asset keys are slugs; display strings are plain text. English is mandatory for localized objects; missing locales fall back to English using `localize`. Hidden metadata is only a presentation hint, not an access boundary.
- `counter(target)` uses positive safe integer targets and nonnegative integer progress; `threshold(target)` supports finite positive decimal targets and progress. Progress is bounded to the target.
- `catalog.list()` and `getDefinition(id)` return immutable metadata; unknown and duplicate IDs are rejected.
- `catalog.read({ getState })` returns only `getAchievement(id)` (definition + state), `getProgress(id)`, `isUnlocked(id)`. The host supplies the state for the authorized subject; denied reads propagate rather than inventing locked states.
- `catalog.connectHost(adapter)` is for trusted server/host code only. In addition to reads, optional adapter methods `setProgress(id,value,operationId)`, `increment(id,amount,operationId)`, `unlock(id,operationId)` return authoritative state. Missing methods reject with AchievementCapabilityError. No automatic unlock on reaching a target.
- The host authenticates the subject, validates actual events and permissions, authorizes each operation, applies atomic bounded updates and deduplicates operation IDs in the appropriate subject/catalog scope. Increment must saturate at target in the host transaction; replay must not increment twice. SDK validation is not authorization. Don't expose a general-purpose host mutator to an untrusted activity/plugin, and never give it credentials. For activity commands expose only explicitly permitted, event-specific host capabilities; a client assertion of completion is not proof.
- State is `{progress:number,unlocked:boolean,unlockedAt:string|null}` (UTC timestamp only when unlocked). Unlock is independent and host-authorized. Definitions do not define privileged platform enums or send requests.

See [example](../../../examples/achievements.mjs).

## Scoped server binding (0.6.0)

`sharpy.achievements.connectHost(adapter)` accepts a `ScopedAchievementHostAdapter` bound by trusted server code to the activity namespace and authenticated subject. The caller cannot supply a namespace ID or raw user ID. The adapter reports current effective grants, not a proposed manifest, and independently rechecks authorization, consent, ownership, reviewed immutable definition version, rule validity and operation receipt inside its atomic transaction.

| Scope | Methods in scoped facade | Sensitive explanation required |
| --- | --- | --- |
| `achievements:definitions:read:activity` | getDefinition(id), listDefinitions(limit?, cursor?) | No; activity's public metadata only |
| `achievements:definitions:create:activity` | createDefinition(definition, operationId) | Yes |
| `achievements:progress:read:self` | getState(id) or with self subject | No; account only |
| `achievements:progress:write:self` | setProgress / increment(id, self, value, operationId) | Yes |
| `achievements:progress:read:authorized` | getState(id, authorized subject) | Yes |
| `achievements:progress:write:authorized` | setProgress / increment(id, authorized subject, value, operationId) | Yes |
| `achievements:unlock` | unlock(id, subject, evidence, operationId) | Yes |
| `achievements:grant` | grant(id, subject, evidence, operationId) | Yes |
| `achievements:revoke` | revoke(id, subject, evidence, operationId) | Yes |

Only current-activity definition reads are guest-safe. Global `achievements:definitions:read:all` is reserved for a separately authorized panel surface, never valid in an activity manifest or this host facade. Every other scope requires account mode. An authorized subject is `{ kind: 'authorized', reference: 'opaque-host-reference' }`, not a user ID; the server must independently verify a short-lived authentic permission reference. An award mutation also requires `{receipt:'opaque-server-receipt'}`, verified by the server, and an authorized subject additionally requires authorized progress write. A client assertion, arbitrary receipt string or declaration cannot grant achievements.

```ts
import { sharpy, type ScopedAchievementHostAdapter } from '@sharpichka/sdk';
declare const trustedAdapter: ScopedAchievementHostAdapter; // server implementation
const host = sharpy.achievements.connectHost(trustedAdapter);
const item = await host.getDefinition('first-run');
// To provision a definition, pass only metadata admitted by the host.
await host.createDefinition(item.definition, 'provision-verified-request-42');
const state = await host.getState('first-run'); // current authorized subject only
```

No edit/delete/archive operation exists: the same stable achievement ID remains attached to its activity, and metadata updates only from the latest reviewed repository release. The host resolves current metadata/revision for all viewers, preserving existing progress/awards. Creation registers a definition from reviewed activity content, not arbitrary developer claims; writes use idempotency keys bound to the correct app, subject and operation. List pagination accepts a host cursor with 100 items max, definitions are immutable validated records and progress returns only minimal state, not identity or definition metadata. Missing method/scope and malformed/foreign responses reject. Host validates target caps, stored progress rule, event/award receipt, quotas, consent and moderation; SDK cannot persist data. Existing `catalog.connectHost(adapter)` remains a local trusted-code convenience, not an authorization layer; neither adapter may be exposed to untrusted workers.
