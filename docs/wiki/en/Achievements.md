# Achievements SDK (0.4.0)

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
