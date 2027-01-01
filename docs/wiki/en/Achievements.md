# Achievements SDK (0.6.0)

`@sharpichka/sdk/achievements` is a dependency-free catalog and typed host binding, also available as `achievements`. It is not a permission grant or persistence engine.

```ts
import achievements from '@sharpichka/sdk/achievements';

const catalog = achievements.catalog([
  achievements.newAchievement('first-run')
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
- The host authenticates the subject, validates actual events and permissions, authorizes each operation, applies atomic bounded updates and deduplicates operation IDs in the appropriate subject/catalog scope. Increment must saturate at target in the host transaction; replay must not increment twice. SDK validation is not authorization. Don't expose a general-purpose host mutator to an untrusted activity/plugin, and never give it credentials. For activity commands expose only explicitly permitted, event-specific host capabilities; a client assertion of completion is not proof.
- State is `{progress:number,unlocked:boolean,unlockedAt:string|null}` (UTC timestamp only when unlocked). Unlock is independent and host-authorized. Definitions do not define privileged platform enums or send requests.

See [example](../../../examples/achievements.mjs).

## Scoped server binding (0.6.0)

`achievements.connectHost(adapter)` accepts a `ScopedAchievementHostAdapter` bound by trusted server code to the activity namespace and authenticated subject. The caller cannot supply a namespace ID or raw user ID. The adapter reports current effective grants, not a proposed manifest, and independently rechecks authorization, consent, ownership, reviewed immutable definition version, rule validity and operation receipt inside its atomic transaction.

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
import achievements, { type ScopedAchievementHostAdapter } from '@sharpichka/sdk/achievements';

declare const trustedAdapter: ScopedAchievementHostAdapter; // server implementation
const host = achievements.connectHost(trustedAdapter);
const item = await host.getDefinition('first-run');
// To provision a definition, pass only metadata admitted by the host.
await host.createDefinition(item.definition, 'provision-verified-request-42');
const state = await host.getState('first-run'); // current authorized subject only
```

No edit/delete/archive operation exists: the same stable achievement ID remains attached to its activity, and metadata updates only from the latest reviewed repository release. The host resolves current metadata/revision for all viewers, preserving existing progress/awards. Creation must match the full definition against the exact currently reviewed artifact’s declarative catalog and bound activity namespace before persistence. It cannot register arbitrary runtime definitions or mutate an existing definition; writes use idempotency keys bound to the correct app, subject and operation. List pagination accepts a host cursor with 100 items max, definitions are immutable validated records and progress returns only minimal state, not identity or definition metadata. Missing method/scope and malformed/foreign responses reject. Host validates target caps, stored progress rule, event/award receipt, quotas, consent and moderation; SDK cannot persist data. Local catalogs are strictly read-only; scoped trusted host bindings must never be exposed to untrusted workers.


## Activity achievement implementation in TypeScript (0.8.0)

Declare IDs, localized title/description and progress kind/target in the existing v2 activity JSON. Implement the actual branching logic in your TS/JS module. Bind validated metadata to an exact set of typed condition functions:

```ts
import achievements from '@sharpichka/sdk/achievements';
import activities from '@sharpichka/sdk/activities';
import metadata from './sharpy.activity.json' with { type: 'json' };

type Evidence = Readonly<{ finished: boolean; banned: boolean; position: number }>;
const definitions = activities.openManifest(metadata).toJSON().achievements ?? [];
const rules = achievements.createRuleCatalog<Evidence>(definitions, {
  winner: event => {
    if (!event.finished || event.banned) return false;
    return event.position === 1;
  },
});
const proposal = rules.evaluateOne('winner', {finished:true,banned:false,position:1});
```

The example assumes the JSON declares the `winner` achievement. Each declared ID requires exactly one callback; duplicate metadata, missing rules, extra rules, non-functions and malformed definitions reject. For a compile-time literal ID union supply the second generic parameter; the runtime exact coverage check always applies. `listDefinitions()` returns immutable metadata in declaration order. See [complete JSON](../../../examples/activity-achievements.json) and [TS implementation](../../../examples/activity-achievements.ts).

`evaluate(evidence)` returns read-only `{id,progress,completed,unlocked}` proposals; `evaluateOne(id,evidence)` selects a definition. A true/false condition maps to target/zero; numeric progress must be finite, within the declared target and integral for counters. For a rule whose unlock condition is independent from target completion, return the exact object `{progress:number,unlocked:boolean}` (a valid finish may unlock at zero or partial progress). A false proposal never implies revoke/reset: the host applies its own monotonic and authorization rules. Callback errors and invalid progress propagate without awarding anything. Conditions should be pure and use explicit evidence; the SDK does not sandbox arbitrary callbacks or verify evidence. The proposal is not stored progress, an entitlement, identity or an authority receipt.

**Host boundary:** do not run imported repository TS/JS in the platform API process. Review the immutable JSON metadata and actual artifact, and independently verify trusted first-party event or server-side evidence before updating durable progress or granting anything. A worker evaluation never establishes authority. Existing reviewed manifests remain compatible, and all scope and receipt requirements continue unchanged.

## Read reviewed achievements inside an imported Worker (0.11.0 candidate)

The imported worker uses the narrow `app.achievements` reader in its normal
`activityWorker.createApp` lifecycle, not `connectScopedAchievementHost`.
`listDefinitions(3, null)` returns a page of versioned reviewed definitions
and `nextCursor`; `getDefinition(id)` reads one definition; `getState(id)`
returns only the current signed-in viewer’s `progress/unlocked/unlockedAt`.
The host independently checks the exact artifact and requested/approved definition
or self-progress scope. Guests cannot read self progress. Catch denial (including
preview or unsupported host); never claim local rule results were stored. The
trusted server adapter can be bound only by the actual private implementation.
No write operation is exposed to the imported worker by this version.

See [Worker reference](Reference.md#hosted-activity-worker-activity-worker-0110-candidate).
