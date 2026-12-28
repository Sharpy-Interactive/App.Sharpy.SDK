# Console SDK

[← Documentation home](Home.md) · [Русский](../ru/Console.md)

The hosted Console is Sharpy's low-code scripting environment. The SDK provides the typed model of existing contextual capabilities and a local callback abstraction. It does not grant remote access or execute source on the server.

## 1. Developer tooling versus hosted script

For editor tooling and local tests, import the runtime service:

```ts
import { sharpy } from '@sharpichka/sdk/console';

const testable = sharpy.runtime.newScript(ctx => {
  if (ctx.event?.name === 'onTrackStart' && ctx.track) ctx.bot?.log(ctx.track.title);
});
testable.run({ params: {} }); // offline, no network or user authorization is implied
```

A `ConsoleScript<R>` returns exactly the result of your supplied callback. Use test doubles for capability objects. The actual host's AST interpreter and verified execution context remain the only execution authority for deployed scripts.

The hosted script namespace is injected by the compatible runtime. Do not import the SDK tooling into such a script. Only the lowercase `sharpy` object exposes domain values and methods:

```js
if (sharpy.runtime.event?.name === 'onTrackStart' && sharpy.track) {
  sharpy.bot.log(sharpy.track.title);
}
```

No unscoped domain values, duplicate HTTP/wait aliases, raw services or account authority are part of the new declaration.

## 2. Trigger catalog

`sharpy.runtime.getHookNames()` on the **tooling service** returns these existing names:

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
  sharpy.bot.log(event.data.track.title);
});
```

Listener callback receives the full typed event `{name,time,data}`, not only its payload. Each hook exposes `addListener(callback)`, `removeListener(callback)`, and `hasListener(callback)`. Registration is restricted to up to 32 unique interpreted callbacks for the matching current event. Once top-level initialization returns, registration closes and queued matching callbacks execute once under the same runtime budget. Listeners do not persist between runs, cannot subscribe to arbitrary global events, and must not be used as background tasks. The tooling declarations do not establish that an older deployed host already supports this API.

## 4. Scoped capability map

`sharpy.runtime.getSandboxDeclarations()` produces the editor type declarations and a single typed ambient `sharpy` object. `getSandboxBindings()` returns a defensive copy of the exact source-to-property paths for the trusted host (26 existing wrapped capabilities, not editable permission grants). The host constructs hook listeners separately.

| Namespace/property | Host-provided wrappers |
| --- | --- |
| Playback | sharpy.track, sharpy.queue, sharpy.player, sharpy.blacklist, sharpy.sounds |
| Interaction | sharpy.user, sharpy.reward, sharpy.bot, sharpy.chat, sharpy.suggestions |
| State | sharpy.points, sharpy.storage.local, sharpy.cooldown, sharpy.votes |
| Helpers | sharpy.command, sharpy.schedule, sharpy.utils, sharpy.ui, sharpy.perms |
| Runtime | sharpy.runtime.event, message, params, settings, sleep, t |
| Network | sharpy.http (existing restricted host wrapper) |

Storage retains the actual per-app key/value methods and limits; it is **not** Chrome storage semantics. Use `sharpy.storage.local.get(key)` and other declared methods. Do not assume asynchronous persistence or browser extension data access beyond the specified host contract.

## 5. Limits and errors

Role checks, quotas, sandbox HTTP policy, rate limits, scheduling, account boundaries and permissions are enforced by the host. A script may be rejected or a capability unavailable even if the corresponding type exists. Use guards and handle failure. TypeScript compile success does not make an unsupported task executable. Never pass an OAuth token, host service actor or arbitrary serialized command to a script.
