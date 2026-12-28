# Sharpy SDK

One repository, independent TypeScript entry points for the five Sharpy developer surfaces. All are ESM and have zero runtime dependencies. The package is private for now; this repository is not an npm publication or a new grant of platform permissions.

| Entry point | Surface | Current contract |
| --- | --- | --- |
| `@sharpichka/sdk/activities` | Sharpy Activities SDK | Strict v1 Git manifest validation, UTC eligibility; native view props for host authors |
| `@sharpichka/sdk/console` | Sharpy Console SDK | Existing low-code domain context and seven hook contracts |
| `@sharpichka/sdk/panels` | Sharpy Panels SDK | Reviewed Worker context, typed rendering, broker requests and scope results |
| `@sharpichka/sdk/bot` | Sharpy Bot SDK | Server-only external marketplace connector: assignments, events, presence |
| `@sharpichka/sdk/tricks` | Sharpy Tricks SDK | Node-only Universal Game SDK v1 diagnostic journal |
| `@sharpichka/sdk` | Shared core | Version, strict plain JSON, localization and UTC validation |

The SDK is a convenience layer, not a sandbox or authority. Sharpy host admission, moderation, owner permissions, scope review, immutable package digest, browser isolation and server authorization remain authoritative. Credentials, account cookies and internal HTTP/RPC calls are never added to browser entry points.

## Build and test

Node 22 or newer and TypeScript 5.9.3:

```sh
npm install
npm test
```

Source imports remain independent; browser bundles must use only activities, console or panels. The bot and tricks entry points are exported exclusively under Node conditions. Tests use synthetic fixtures and mocked connector responses, never a user's account or a game instance.

## Activities

Create `sharpy.activity.json` at a repository's root. The [example](examples/sharpy.activity.json) is a complete localized seasonal declaration.

```ts
import { parseActivityManifest, activityAvailable } from '@sharpichka/sdk/activities';

const manifest = parseActivityManifest(importedJson);
if (!manifest) throw new Error('Unsupported activity manifest');
const visible = activityAvailable(manifest, Boolean(account));
```

Manifest v1 requires all four locales (ru, en, uk, be), an exact SDK version, a package-relative classic JS or ESM entrypoint, one to 32 unique views including `overview`, an optional subset of immersive views, account requirements and permanent or half-open UTC seasonal availability. IDs `sbr` and `all` are reserved.

The manifest describes package metadata. It grants no ability to resolve Git URLs, fetch branches, install dependencies, execute arbitrary imports, or read account data. Steel Ball Run remains a trusted native activity. Only the host may resolve a reviewed immutable Git revision and eventually admit isolated code; importing metadata is not activation. Native host view props are type declarations, **not** a bridge exposing owner identity to third-party activities.

## Console

Existing scripts run in the Sharpy low-code interpreter with contextual globals such as `bot`, `track`, `queue` and `event`. The available subset depends on the trigger and host permission checks.

Example `onTrackStart.bot.js`:

```js
if (event && event.name === 'onTrackStart' && bot) {
  bot.log(event.data.track.title);
}
```

For offline tooling use the `ConsoleContext`, `LowCodeEvent`, and `LowCodeEventPayloads` types or `defineConsoleScript` to test a pure callback against a provided context. The helper does not execute remotely, install a script, provide RPC, or make an imported ES module directly runnable in the interpreter. Existing global API declarations remain authoritative; not every field or method is available in every interpreter context.

## Panels

Use the SDK in a classic Worker bundle, with the exact scopes/network manifest submitted for host review. Bundle the local TypeScript source into one classic JavaScript file with your build tooling before submission. The Worker transport is the explicit sandbox-provided `self`, not document/window postMessage. The SDK starts on the host's single `init` message; never send your own init or establish a wildcard iframe bridge.

```ts
import { createPanelSdk, type PanelTransport } from '@sharpichka/sdk/panels';

const sdk = createPanelSdk(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  async onInit(context) {
    sdk.render({ type: 'text', text: context.profile?.login ?? 'Guest' });
    try {
      const result = await sdk.scope('playlists:public:count:read');
      sdk.render({ type: 'heading', text: 'Playlists: ' + result.count });
    } catch {
      sdk.render({ type: 'text', text: 'Unavailable' });
    }
  },
});
```

Only finite, declared broker scopes are supported. Sensitive owner scopes require reviewed explanations and installation consent; network is forbidden in a sensitive scope runtime. Rendering uses stack/row/text/heading/button/image/media nodes, never HTML or executable URLs. Network requests may use only exact reviewed HTTPS URLs and GET/POST methods; no direct fetch fallback. Malformed/late/mismatched responses are rejected or ignored, with exactly four concurrent broker requests and at most 60 attempts per lifecycle. Host rate, lease and access constraints are separate. Dispose rejects pending calls.

## Bots

In a trusted Node process, use a bot-specific marketplace credential provided by the owner through the normal registration process. Do not copy it into a browser bundle or a chat log.

```ts
import { createBotClient } from '@sharpichka/sdk/bot';

const connector = createBotClient({
  botId: process.env.SHARPY_BOT_ID ?? '',
  credential: process.env.SHARPY_BOT_CREDENTIAL ?? '',
});
const assignments = await connector.assignments();
// Join approved channels using your own authorized bot integration.
await connector.presence(assignments.channels.map(item => item.channel));
```

The client uses only the existing fixed Sharpy connector routes. Presence/event calls are authorized against active installations by the server; never assume a cached assignment is still active. The SDK does not log secrets, send Twitch messages, issue new credentials, call Sniffer-specific endpoints, send as a user or retry uncertain requests. Follow server poll intervals and rate limits.

## Tricks

Use a Node game adapter with the short-lived configuration explicitly issued by the locally paired desktop application. The same protocol is available in the existing Python SDK in App.Sharpy.ChaosTricks.

```ts
import { createGamePreview, parseGamePreviewConfig } from '@sharpichka/sdk/tricks';

const config = parseGamePreviewConfig(JSON.parse(temporaryConfigFromDesktop));
if (!config) throw new Error('Invalid temporary SDK configuration');
const games = createGamePreview(config);
// Call only when the game's own authorized API reports the event.
const accepted = await games.emit('game.started');
```

Fixed loopback receiver `POST /sdk/v1/events`, three diagnostic event types, one event per second, at most 64 attempts and 180 seconds per local client. The desktop receiver separately validates consent, pairing, token, lifetime and sequence. HTTP 204 means a local journal append only; no commands, memory access, filesystem access, arbitrary endpoints, hardware or game effects. Never expose the temporary token to web pages. Real native/device integration is not claimed by SDK unit tests.

## Contract provenance

Aligned against Core 1.2.71, revision `b1a80805e747df5f81d56eb2e6fb9ea9968b9626`:

- site-activities/activity-types, activity-registry and activity-host;
- shared/lowcode/domain-types and event-hooks;
- profile-extension-scopes, profile-extension-runtime-model, profile-extension-frame and hosted runtime shell;
- server routes/bots-marketplace-connector and bot-installation model.

Tricks implements the existing ChaosTricks Universal SDK v1 receiver contract and Python reference client. Changes to any of these contracts require a coordinated host migration and updated SDK tests, not speculative endpoints.

---

RU: пять изолированных точек входа для разработчиков. Импорт активности является проверкой метаданных, а не запуском; разрешения выдаёт только хост. Bot/Tricks предназначены исключительно для доверенного процесса Node. Сборка исходников доступна из репозитория; внешняя публикация и автоматический деплой не выполнялись.
