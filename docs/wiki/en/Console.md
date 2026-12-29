# Console SDK

[← Documentation home](Home.md) · [Русский](../ru/Console.md)

The hosted Console is Sharpy's low-code scripting environment. The SDK provides the typed model of existing contextual capabilities and a local callback abstraction. It does not grant remote access or execute source on the server.

## 1. Developer tooling versus hosted script

For editor tooling and local tests, import the Console tooling service:

```ts
import consoleSdk from '@sharpichka/sdk/console';

const testable = consoleSdk.newScript(ctx => {
  if (ctx.event?.name === 'onTrackStart' && ctx.track) ctx.bot?.log(ctx.track.title);
});
testable.run({ params: {} }); // offline, no network or user authorization is implied
```

A `ConsoleScript<R>` returns exactly the result of your supplied callback. Use test doubles for capability objects. The actual host's AST interpreter and verified execution context remain the only execution authority for deployed scripts.

A compatible hosted Console exposes scoped modules under the ambient `sharpy` global. No imports are supported in hosted scripts:

```js
if (sharpy.runtime.event?.name === 'onTrackStart' && sharpy.track) {
  sharpy.bot.log(sharpy.track.title);
}
```

No unscoped domain values, duplicate HTTP/wait aliases, raw services or account authority are part of the new declaration.

## 2. Trigger catalog

`consoleSdk.getHookNames()` on the **tooling service** returns these existing names:

| Hook | Payload fields |
| --- | --- |
| onChatMessage | username, displayName, message, role/test indicators |
| onTrackRequested | track metadata and source |
| onTrackStart / onTrackEnd | track metadata |
| onDonation | provider, username, amount, currency, message, isTest |
| onRewardRedeemed | reward ID/title/cost, input, username/displayName |
| onPointsRedeem | redemption ID, reward data, username/displayName |

Events are supplied by the host only when applicable. Scripts must handle absent track, reward, actor, message and event. Do not trust a preview role as authorization for a live operation. The SDK does not expose a server-verified service actor.

## 3. Per-run listeners

A compatible host implements one listener namespace per hook. Attach only to the current matching hook while the script initializes:

```js
sharpy.runtime.onTrackStart.addListener(event => {
  sharpy.bot.log(event.data.sharpy.track.title);
});
```

Listener callback receives the full typed event `{name,time,data}`, not only its payload. Each hook exposes `addListener(callback)`, `removeListener(callback)`, and `hasListener(callback)`. Registration is restricted to up to 32 unique interpreted callbacks for the matching current event. Once top-level initialization returns, registration closes and queued matching callbacks execute once under the same runtime budget. Listeners do not persist between runs, cannot subscribe to arbitrary global events, and must not be used as background tasks. The tooling declarations do not establish that an older deployed host already supports this API.

## 4. Scoped capability map

`consoleSdk.getSandboxDeclarations()` produces the ambient declaration for `sharpy`. `getSandboxBindings()` returns a defensive copy of exact host paths; no access grants or credentials are exposed.

| Namespace/property | Host-provided wrappers |
| --- | --- |
| Playback | track, queue, player, blacklist, sounds |
| Interaction | user, reward, bot, chat, suggestions |
| State | points, storage.local, cooldown, votes |
| Helpers | command, schedule, utils, ui, perms |
| Runtime | runtime.event, message, params, settings, sleep, t |
| Network | http (existing restricted host wrapper) |

Storage retains the actual per-app key/value methods and limits; it is **not** Chrome storage semantics. Use `sharpy.storage.local.get(key)` and other declared methods. Do not assume asynchronous persistence or browser extension data access beyond the specified host contract.

## 5. Limits and errors

Role checks, quotas, sandbox HTTP policy, rate limits, scheduling, account boundaries and permissions are enforced by the host. A script may be rejected or a capability unavailable even if the corresponding type exists. Use guards and handle failure. TypeScript compile success does not make an unsupported task executable. Never pass an OAuth token, host service actor or arbitrary serialized command to a script.
