# Runtime state mechanisms (0.3.0 source, unreleased)

[← Documentation](Home.md) · [Русский](../ru/Runtime-state.md)

`sharpy.state` is available in the browser and Node roots and as the named `state` export in `@sharpichka/sdk/state`. It owns bounded, in-memory algorithms, while the caller owns limits, identity evidence, clock, timers, storage durability and authorization. No network or runtime privilege is acquired by importing it.

```ts
import { state } from '@sharpichka/sdk/state';
const cooldown = state.createCooldownStore({
  maxEntries: 100, maxSeconds: 60, overflow: 'deny',
  clock: () => Date.now(),
});
cooldown.check('channel-a', 'demo', 10, 'user-42'); // true; subsequent checks return false until expiry
```

| Factory | Configuration and operations |
| --- | --- |
| `createCooldownStore` | maxEntries, maxSeconds, overflow, optional clock and normalizeSubject; check(scope,key,seconds,subject?), remaining, reset, size |
| `createVoteStore` | min/max/default TTL, maxPolls, per-poll and total voters, optional clock/normalizer/capacity error; cast, count, reset |
| `createRateLimiter` | maxEvents, windowMs, maxScopes, optional clock; tryAcquire(scope) |
| `createScheduler` | explicit TimerHost, duration parser, min/max periods, maxJobsPerScope, optional error hooks; every, after, cancel, cancelAll, list |
| `createDeadlineScheduler` | enabled, duration parser, period bounds, maxJobs/maxTicks, optional clock/error; add, start, take, complete, nextDelay, cancel, cancelAll, list |

The timer scheduler invalidates cancelled callbacks before they can execute and rejects nonfinite periods. The deadline scheduler stores no closures and never starts a timer: a host owns the scheduling process and can acknowledge only one outstanding tick. The host must enforce a trusted resource scope and protect calls. All stores are per-instance and nonpersistent. Production quotas and policy-specific error labels are supplied by the private host integration.
