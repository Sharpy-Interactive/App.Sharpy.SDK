# Console SDK

[Wiki home](Home.md) · [Русский](#русский)

## English

The Console is Sharpy's low-code scripting environment. The SDK gives developer tooling a typed model of existing contextual capabilities and a local callback abstraction. It does not grant remote access or execute source on the server.

```ts
import { Console } from '@sharpichka/sdk/console';

const testable = Console.newScript(ctx => {
  if (ctx.event?.name === 'onTrackStart' && ctx.track) ctx.bot?.log(ctx.track.title);
});
testable.run({ params: {} }); // offline, no network or user authorization is implied
```

A `ConsoleScript<R>` returns exactly the result of your supplied callback. Use test doubles for capability objects. The actual host's AST interpreter and verified execution context remain the only execution authority for deployed scripts.

### Trigger catalog

`Console.getHookNames()` returns these existing names:

| Hook | Payload |
| --- | --- |
| `onChatMessage` | username, displayName, message, role/test indicators |
| `onTrackRequested` | track metadata and source |
| `onTrackStart`, `onTrackEnd` | track metadata |
| `onDonation` | provider, username, amount, currency, message, isTest |
| `onRewardRedeemed` | reward ID/title/cost, input, username/displayName |
| `onPointsRedeem` | redemption ID, reward data, username/displayName |

Events are supplied by the host only when applicable. Scripts must handle absent track, reward, actor, message and event. Do not trust a preview role as authorization for a live operation. The SDK does not expose a server-verified service actor.

### Object-oriented host facade

`Console.getSandboxDeclarations()` produces the editor type declarations and the single typed `Sharpy.console` facade. The allowlist returned by `getSandboxMembers()` includes the named, already wrapped capabilities below; it does not include raw service registration, arbitrary constructors or internal authority tokens.

| Group | Host-provided wrappers |
| --- | --- |
| Playback | track, queue, player, blacklist, sounds |
| Interaction | user, reward, bot, chat, suggestions, event, message |
| State | points, kv, params, settings, cooldown, votes |
| Scheduling / helpers | command, schedule, sleep, wait, utils, ui, perms, t |
| Network | http, api (existing restricted host wrapper) |

When the deployed Console host exposes the new facade, its operations use the same validated existing capabilities, e.g.:

```js
if (Sharpy.console.event?.name === 'onTrackStart' && Sharpy.console.track) {
  Sharpy.console.bot.log(Sharpy.console.track.title);
}
```

Do not assume the deployed host already includes the facade solely because the library does. The new script contract does not include old unscoped domain values or functions. Write `Sharpy.console.queue`, `Sharpy.console.bot`, `Sharpy.console.http`, `Sharpy.console.sleep` instead of their former unscoped names. The SDK declarations intentionally expose only one ambient runtime object, `Sharpy`.

### Execution limits and errors

Role checks, quotas, sandbox HTTP policy, rate limits, scheduling, account boundaries and permissions are enforced by the host. A script may be rejected or a capability unavailable even if the corresponding type exists. Use guards and handle failure. TypeScript compile success does not make an unsupported task executable. Never pass an OAuth token, host service actor or arbitrary serialized command to a script.

## Русский

Console SDK содержит типы действующих сценариев, хуков и контекстных объектов. `Console.newScript(callback)` создаёт объект для локального тестирования, `run(context)` вызывает только переданную разработчиком функцию. Это не удалённый интерпретатор.

В реальном Console контекст выдаёт хост: используйте только доступные для конкретного события и роли возможности. Таблица хуков выше описывает существующий каталог. `getHookNames()` позволяет получать имена для редакторов. `getSandboxDeclarations()` отдаёт декларации для подсветки и IntelliSense. `getSandboxMembers()` перечисляет только конечный набор уже изолированных возможностей.

Новый объектный фасад `Sharpy.console` станет доступен лишь в хосте, который его внедрил. Старые глобальные переменные и функции домена (например `queue`, `bot`, `http`, `sleep`) удалены из деклараций: используйте только свойства и методы `Sharpy.console`. Он не должен предоставлять произвольный RPC, глобальное выполнение, внутренний RBAC-контекст или секреты. Скрипты по-прежнему ограничены разрешениями, лимитами и песочницей. Для проверки используйте локальные заглушки, а не реальные данные пользователя.
