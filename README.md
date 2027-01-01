# Sharpy SDK

One repository with independent, object-oriented TypeScript SDKs. Independent ESM subpaths with default service objects, explicit imports and typed fluent builders. ESM, zero runtime dependencies. The source repository and [npm package](https://www.npmjs.com/package/@sharpichka/sdk) are public under the MIT license. The SDK is not a new grant of platform permissions.

| Entry point | Surface | Current contract |
| --- | --- | --- |
| `@sharpichka/sdk/types` | Named types | Shared JSON and localization types, no runtime service |
| `@sharpichka/sdk/activity-worker` | `activityWorker` | Activity Worker lifecycle, bounded view model and reviewed achievement reads |
| `@sharpichka/sdk/activity-overlay` | `activityOverlay` | Pure semantic anchor, effect and advisory gesture vocabulary |
| `@sharpichka/sdk/activity-operations` | `activityOperations` | Typed host-bound activity operation allowlists |
| `@sharpichka/sdk/activities` | `activities`, Activity builder | Strict v2 scoped Git manifest validation and UTC eligibility |
| `@sharpichka/sdk/console` | `consoleSdk`, ConsoleScript | Existing low-code domain context and seven hook contracts |
| `@sharpichka/sdk/panel-package` | named exports | Portable panel manifest/artifact metadata parser (no authorization) |
| `@sharpichka/sdk/panels` | `panels`, PanelApp, view builder | Reviewed Worker context, typed rendering, broker requests and scope results |
| `@sharpichka/sdk/permissions` | `permissions` | Generic permission policies and scoped role facts |
| `@sharpichka/sdk/queue` | `queue` | Typed queue backend and local queue adapters |
| `@sharpichka/sdk/player` | `player` | Typed player backend adapter |
| `@sharpichka/sdk/achievements` | `achievements` | Immutable catalog and typed, authorized host bindings |
| `@sharpichka/sdk/state` | `state` | Bounded cooldowns, polls, rate limits and timers |
| `@sharpichka/sdk/messages` | `messages` | Scoped host-bound conversation metadata and private message operations |
| `@sharpichka/sdk/blog` | `blog` | Public post metadata and separate own draft bindings |
| `@sharpichka/sdk/notifications` | `notifications` | Own inbox metadata, count and explicit mark-read bindings |
| `@sharpichka/sdk/lyrics` | Named exports | Provider-neutral lyrics resolver, authorized LRCLIB and Boidu cache-only adapters |
| `@sharpichka/sdk/recap` | `recap` | Strict current-account annual listening aggregate; separately gated playlist/share preparation |
| `@sharpichka/sdk/premium` | `premium` | Explicitly bound current-account Premium status (boolean only) |
| `@sharpichka/sdk/bot` | `botSdk` | Node-only external marketplace connector: assignments, events, presence |
| `@sharpichka/sdk/tricks` | `tricksSdk` | Node-only Universal Game SDK v1 diagnostic journal |

```ts
import activities from '@sharpichka/sdk/activities';
import panels from '@sharpichka/sdk/panels';
import consoleSdk from '@sharpichka/sdk/console';

const eventHooks = consoleSdk.getHookNames();
const scopes = panels.getScopes();
const manifestPath = activities.getManifestPath();
```

Import only the service you need. Bot and Tricks have independent Node-only entry points. The npm Git dependency can be pinned to an exact SDK commit; its prepare script builds TypeScript declarations and output. There is no global installation, implicit login, browser credential handling, or remote script executor. The npm package has no root aggregate and does not install a global `sharpy` object. Sharpy hosts may provide separate scoped objects for browser DevTools and hosted Console scripts.

The SDK is a convenience layer, not a sandbox or authority. Sharpy host admission, moderation, owner permissions, scope review, immutable package digest, browser isolation and server authorization remain authoritative.

## Developer Wiki / Вики разработчика

Read the complete [English manual](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN) or [русскоязычное руководство](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU). The versioned documentation is also available in [English](docs/wiki/en/Home.md) and [Russian](docs/wiki/ru/Home.md). Both include all SDKs and host mechanisms, API reference, examples, host lifecycle, security, and troubleshooting.

Start a project via [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) or [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity). Choose **Use this template**, then follow the repository README. Both templates pin an exact npm SDK version and commit their lockfiles. SDK uses explicit default subpath imports in independent apps; hosted Console scripts use the scoped ambient `sharpy` object.

## Install

The 0.11.0 source is a release candidate. Until the registry release is explicitly published, use the reviewed Git commit or a local candidate package; the existing registry release remains 0.10.0. After publication:

```sh
npm install --save-exact @sharpichka/sdk@0.11.0
```

Registry releases include compiled ES modules and declarations. Use the exact version and commit the lockfile. For source-based development, choose a reviewed immutable Git commit:

```sh
SDK_COMMIT="replace-with-reviewed-commit-sha"
npm install --save-exact "git+https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git#$SDK_COMMIT"
```

The source workflow can be used to test a reviewed commit; use the npm version above for released packages.

## Reusable runtime state and permission guards (0.3.0)

The new source namespace `state` and subpath `@sharpichka/sdk/state` provide bounded mechanisms with explicit clocks, limits and host timer adapters. See [runtime-state reference (EN)](docs/wiki/en/Runtime-state.md) / [RU](docs/wiki/ru/Runtime-state.md). They are not distributed storage or server authorization. Version 0.3.0 also adds host-bound `permissions.createGuards`, method/accessor decorators, inherited class constraints and immutable rule builders. See [permission guards (EN)](docs/wiki/en/Permission-guards.md) / [RU](docs/wiki/ru/Permission-guards.md).

## Build and test

See [MIT license](LICENSE).

Node 22 or newer and TypeScript 5.9.3:

```sh
npm install
npm test
```

The tests cover all public entry points, fluent serialization, strict protocol validation, request correlation, lifecycle shutdown, mocked connector responses, and a local HTTP telemetry fixture. They never use a real user's account or a game instance.

## Sharpy Activities SDK

Use `activities` from the browser root or the independent entry point. Create a valid `Activity` from declarative configuration with imported translations, or open existing JSON:

```ts
import activities from '@sharpichka/sdk/activities';

import en from './locales/en.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };
import be from './locales/be.json' with { type: 'json' };

const activity = activities.define({
  id: 'winter-puzzle',
  locales: { en, ru, uk, be },
  views: ['overview', 'game'],
  immersiveViews: ['game'],
  scopes: ['activity:launch:account'],
  availability: {
    kind: 'seasonal',
    startsAt: new Date(Date.UTC(2026, 11, 1)),
    endsAt: new Date(Date.UTC(2027, 0, 15)),
  },
});

const name = activity.getName('ru');
const available = activity.isAvailable(true);
const manifestFile = activities.getManifestPath();
const manifest = JSON.stringify(activity, null, 2);
```

Save the JSON as `sharpy.activity.json` in the repository root. Read existing JSON using `activities.openManifest(json)` (throws on invalid data) or `activities.tryOpenManifest(json)` (returns null). Obtain an independent serializable copy using `activity.toJSON()`. See the [complete file](examples/sharpy.activity.json) and [TypeScript example](examples/activity.ts).

Activity manifest schema is v2; the SDK protocol version remains "1". All four locale files (ru, en, uk, be) carry matching locale markers; the SDK compiles their reviewed localized fields and canonical Date values into the manifest. The source `worker/activity.ts` builds to the fixed generated `dist/worker/activity.js` entrypoint. Exact SDK version, one to 32 unique views including `overview`, optional subset of immersive views, an explicit launch scope and permanent or half-open UTC seasonal availability are required. IDs `sbr` and `all` are reserved.

Declare `activity:launch:guest`, `activity:launch:account`, or both. Personal/progress and mutation scopes require account launch; guest mode retains only guest launch and public definition reads. The exact `scopeJustifications` map explains requested sensitive scopes. Host checks review, consent and current authorization independently. Historical v1 records may be inspected only with the explicit reviewed legacy metadata reader, never submitted as new packages.

Creating an Activity does not resolve Git URLs, fetch branches, install dependencies, execute arbitrary imports, or read account data. Steel Ball Run remains a trusted native activity. Only the host may resolve a reviewed immutable Git revision and eventually admit isolated code; importing metadata is not activation. Native host view props are type declarations, **not** a bridge exposing owner identity to third-party activities.

## Sharpy Console SDK

Scripts use one host-provided object, `sharpy`, with contextual properties such as `sharpy.bot`, `sharpy.track`, `sharpy.queue` and `sharpy.runtime.event`. The available subset depends on the trigger and host permission checks. Unscoped domain values and functions are not part of this script contract.

For offline testing and tooling use object-oriented `ConsoleScript` and `ConsoleContext`:

```ts
import consoleSdk from '@sharpichka/sdk/console';

const script = consoleSdk.newScript(context => {
  if (context.event?.name === 'onTrackStart' && context.track) {
    context.bot?.log(context.track.title);
  }
});
// Run locally with a supplied test context, not with guessed host permissions.
script.run({ params: {} });
```

`consoleSdk.getHookNames()` returns the seven existing event names. Typed event payloads and domain objects are exported for editors/tooling. `consoleSdk.getSandboxDeclarations()` returns type declarations and a single ambient `sharpy` object, and `consoleSdk.getSandboxBindings()` lists only already wrapped capabilities that a trusted host may bind. Old unscoped domain globals (for example `bot`, `queue`, `sleep`) are not declared and must not be used. The existing per-script key-value API is `storage.local`, not Chrome storage. Hook namespaces under `runtime` describe per-run listeners implemented by a compatible host; matching listeners run once after top-level initialization and never persist between runs. `ConsoleScript.run()` is a local callback runner; it does not remotely execute, install, or authorize a script, nor make an imported ES module directly runnable in the interpreter. See [example](examples/console.ts).

## Sharpy Panels SDK

Use a `PanelApp` from `panels.connect()`, inside a reviewed classic Worker bundle. Bundle the local TypeScript source into one classic JavaScript file with your build tooling before submission. Supply exact manifest scopes and network allowlist. The transport is the explicit sandbox-provided `self`, not document/window postMessage. The SDK starts on the host's single `init` message; never send your own init or establish a wildcard iframe bridge.

```ts
import panels, { type PanelTransport } from '@sharpichka/sdk/panels';

const panel = panels.connect(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  async onInit(context, app) {
    app.render(panels.newStack().addHeading(context.profile?.login ?? 'Guest'));
    try {
      const result = await app.getData('playlists:public:count:read');
      app.render(panels.newStack()
        .addHeading('Playlists')
        .addText(String(result.count)));
    } catch {
      app.render(panels.newStack().addText('Unavailable'));
    }
  },
});
```

View builders support headings, text, buttons, images, media, and nested stack/row nodes. All nodes are checked against the host protocol. `panel.getContext()` returns the validated context or null before init/after close. `panel.hasDeclaredScope()` checks only your own declaration, never server authorization. `panel.requestHttp()` issues a broker request against an exact reviewed HTTPS URL/method; `panel.close()` stops the instance and rejects outstanding requests. See [interactive worker example](examples/panel-worker.ts).

Sensitive owner scopes require reviewed explanations and installation consent; network is forbidden in a sensitive scope runtime. No HTML, arbitrary media URLs or direct fetch fallback. Malformed/late/mismatched responses are rejected or ignored, with exactly four concurrent broker requests and at most 60 attempts per lifecycle. Host rate, lease and access constraints are separate.

## Sharpy Bot SDK

In a trusted Node process, use a bot-specific marketplace credential provided by the owner through the normal registration process. Do not copy it into a browser bundle or a chat log.

```ts
import botSdk from '@sharpichka/sdk/bot';

const bot = botSdk.connect({
  botId: process.env.SHARPY_BOT_ID ?? '',
  credential: process.env.SHARPY_BOT_CREDENTIAL ?? '',
});
const assignments = await bot.getAssignments();
// Join approved channels using your own authorized bot integration.
// Report only those channels your bot actually joined.
await bot.updatePresence(joinedChannels);
```

`bot.getEventKinds()` lists allowed telemetry events. `bot.reportEvent({ kind: 'heartbeat', channel })` sends one event. The client uses only the existing fixed Sharpy connector routes. Presence/event calls are authorized against active installations by the server; never assume a cached assignment is still active. The SDK does not log secrets, send Twitch messages, issue new credentials, call Sniffer-specific endpoints, send as a user or retry uncertain requests. Follow server poll intervals and rate limits. See [example](examples/bot.ts).

## Sharpy Tricks SDK

Use a Node game adapter with the short-lived configuration explicitly issued by the locally paired desktop application. The same protocol is available in the existing Python SDK in App.Sharpy.ChaosTricks.

```ts
import tricksSdk from '@sharpichka/sdk/tricks';

const tricks = tricksSdk.connect(JSON.parse(temporaryConfigFromDesktop));
// Call only when the game's own authorized API reports the event.
const accepted = await tricks.reportStarted();
```

Other methods: `reportEnded()`, `reportAchievement()`, `reportEvent(kind)`, `getSupportedEvents()`, `close()`. Fixed loopback receiver `POST /sdk/v1/events`, three diagnostic event types, one event per second, at most 64 attempts and 180 seconds per local client. The desktop receiver separately validates consent, pairing, token, lifetime and sequence. HTTP 204 means a local journal append only; no commands, memory access, filesystem access, arbitrary endpoints, hardware or game effects. Never expose the temporary token to web pages. Real native/device integration is not claimed by SDK unit tests. See [example](examples/tricks.ts).

## Contract provenance

Original integration contracts were aligned against Core 1.2.71, revision `b1a80805e747df5f81d56eb2e6fb9ea9968b9626`:

- site-activities/activity-types, activity-registry and activity-host;
- shared/lowcode/domain-types and event-hooks;
- profile-extension-scopes, profile-extension-runtime-model, profile-extension-frame and hosted runtime shell;
- server routes/bots-marketplace-connector and bot-installation model.

Version 0.2.0 adds generic permissions and host queue/player adapters used by Sharpy 1.2.77. Platform-specific grants remain outside the public SDK.

Tricks implements the existing ChaosTricks Universal SDK v1 receiver contract and Python reference client. Changes to any of these contracts require a coordinated host migration and updated SDK tests, not speculative endpoints.

---

RU: независимые объектно-ориентированные точки входа и механизмы для разработчиков. Импорт активности является проверкой метаданных, а не запуском; разрешения выдаёт только хост. Bot/Tricks предназначены исключительно для доверенного процесса Node. Сборка исходников доступна из репозитория.

See the complete host-binding guide: [English](docs/wiki/en/Host-bindings.md), [Русский](docs/wiki/ru/Host-bindings.md).

## Permission policies

The browser and Node entry points expose the same stateless helpers. The host owns the role catalog, verifies identities and chooses the grants. No environment variables or provider credentials are read by this module.

```ts
import permissions from '@sharpichka/sdk/permissions';

const policy = permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = permissions.bindRoles('team', ['author', 'suspended'], verifiedMembership);
const decision = policy.explain('publish', roles, { not: 'team.suspended' });
```

Check the subject and resource with `matchesScope` before binding membership. Use complete verified evidence for negative rules. Missing roles count as absent. Evaluate again on the server for every protected operation. Browser results are suitable for display only.

## Host queue and player bindings

The queue and player entry points define generic, typed host contracts.
Importing the SDK does not select a channel, open a network connection or confer
permissions. A host binds its own authorized implementation via
`queueSdk.create(() => backend)` and `playerSdk.create(() => backend)`.
The existing hosted Low Code sandbox continues to expose only its own reviewed,
limited commands; never pass a trusted host backend into an untrusted script.

The queue facade forwards order attribution, expected-owner/context checks and
cancellation, without accepting a permission-bypass option. The platform backend
still owns authorization, admission checks, persistence and playback. The
`queueSdk.createLocal(state)` factory is reserved for a host that owns the
live queue store.

## Achievements (0.6.0)

Define immutable catalogs with localized metadata and counter/threshold progress. Use `catalog.read(adapter)` for trusted catalog reads. New integrations use `achievements.connectHost(adapter)` with a server-bound namespace, effective scope checks, reviewed definition revisions, self/authorized subjects, idempotent writes and explicit verified evidence for unlock/grant/revoke. Never expose the trusted host adapter to an imported worker. Permissions, authoritative events, progress transactions and idempotent unlocking belong to the host. See [English](docs/wiki/en/Achievements.md) and [Russian](docs/wiki/ru/Achievements.md) documentation.

## Hosted activity worker (0.5.0)

`activityWorker` builds bounded declarative text/heading/stack/row/button views and handles the exact admitted worker protocol. Its runtime marker belongs in the immutable package inventory, not the activity manifest. No user identity, network, scope or entitlement capabilities are exposed by the SDK. Host integrators can use `activityWorker.createViewSession(context)` to emit one init, validate render messages and route only the currently enabled buttons; the host still owns transport isolation, leases, revocation, rate limits and authorization. Actual host review and isolation remain authoritative. See [English](docs/wiki/en/Activities.md) / [Russian](docs/wiki/ru/Activities.md).

## Activity achievement rules (0.8)

Declare IDs, localized title/description and progress kind/target in the existing reviewed JSON manifest. Implement conditions in TS/JS using `achievements.createRuleCatalog<YourEvidence, YourId>(definitions, rules)`. Every declared ID needs exactly one function; additional IDs are rejected. `catalog.evaluate(evidence)` and `evaluateOne(id,evidence)` return local bounded progress and independent unlock proposals only (explicit `{progress,unlocked}` can unlock before the target, but false never commands a reset/revoke). The API never executes imported repository callbacks, and workers cannot award themselves anything. See the [declarative metadata](examples/activity-achievements.json) and [implementation](examples/activity-achievements.ts).

A reviewed hosted activity can read its own published achievement definitions and the
current signed-in viewer's progress through `app.achievements` inside the normal
`activityWorker.createApp(...)` lifecycle. This read-only port does not expose a
subject selector, token, activity ID override, direct network, write, unlock or
grant operation:

```ts
async onInit(_context, app) {
  try {
    const page = await app.achievements.listDefinitions(3, null);
    const first = page.items[0];
    if (first) {
      const state = await app.achievements.getState(first.definition.id);
      // Render state.progress / state.unlocked from the host, never infer an award.
    }
  } catch {
    // Requested capability is not approved/available; do not invent progress.
  }
}
```

`getDefinition(id)` returns a reviewed definition and revision; list pages include
`nextCursor`. Pages hold at most three definitions (bounded localized payloads).
Reads require separate reviewed scopes `achievements:definitions:read:activity`
and `achievements:progress:read:self`, a supported host, and a live lease.
Guest launch never grants self progress. Host denial or revocation fails closed;
an older or preview host may not implement the capability at all.


## Trusted services and companion menus

Use `@sharpichka/sdk/services` to define a trusted module once and mount it once per placement. The host supplies only the ports needed for that placement. Keep owner and widget ports separate.

```ts
import services from '@sharpichka/sdk/services';

interface Host { subscribe(signal: AbortSignal): () => void }
const desk = services.define<Host>('desk', ({ host, signal, onDispose }) => {
  onDispose(host.subscribe(signal));
});
export function open(host: Host) {
  return desk.mount(host, 'en');
}
```

Await `instance.ready` to observe setup failures. Call and await `instance.dispose()` on removal. Disposal aborts immediately, waits for setup to settle, then runs cleanup in reverse order. Setup must honor cancellation. Early disposal can prevent setup altogether. This helper does not isolate untrusted scripts or authorize actions.

Node transports can use `new MenuDispatcher(port).dispatch({ actor, command, arg, token })` from `@sharpichka/sdk/bot`. Supply a typed `MenuPort<Actor>`. Authenticate the actor in the provider adapter and validate grants and action tokens in the handler. Dispatch invokes the handler once and propagates errors.

## Current-account Premium capability

`premium:own:read` is an explicit **read-only, host-bound** capability. The module
does not determine subscriptions, prices, limits, purchase status or billing
history. It cannot look up other accounts.

```ts
import premium from '@sharpichka/sdk/premium';

// Trusted host only. readCurrentAccountPremium must enforce the current
// authenticated account and the exact operation grant at the authoritative API.
const client = premium.bind({ isActive: readCurrentAccountPremium }, hasCurrentSessionScope);
const active: boolean = await client.isActive();
```

The host gate must deny by default, check the exact scope before and after the
request and bind to the current account/session. Missing capability, account
switch, revocation or provider failure is an error, not `false`. This is a
contract for trusted hosts; no live platform endpoint, panel/worker/Console
grant or default consent is enabled merely by importing the SDK.

## Portable panel package metadata

```ts
import { parsePanelPackageMetadata, panelLocale } from '@sharpichka/sdk/panel-package';

const metadata = parsePanelPackageMetadata(manifestText, artifactText);
const title = panelLocale(metadata.title, 'ru-RU');
```

This pure JSON parser validates bounded v1 manifest/artifact shape, declared scope
partition, locale keys, heights, file entries and digest syntax. It does **not**
check actual file bytes or signatures, grant scopes, authorize authorship, approve
network requests, or reserve platform names. Both the upload UI and server must
independently verify file digests, exact reviewed scopes, private naming policy,
network declarations and ownership before approval. An official
`sharpy-*` package can be parsed; a third-party uploader must enforce reserved IDs
according to host policy. The 0.11.0 candidate must be published before installing
this module from npm.

## Annual recap capability

See [English](docs/wiki/en/Recap.md) or [Russian](docs/wiki/ru/Recap.md). The
current-account annual aggregate is a strict projection, with explicit
coverage and unknown duration/months represented by null. Read, own-playlist
creation, and local card preparation have separately reviewed sensitive
scopes. The binding accepts no account selector, caller date filter, media
URL or arbitrary output destination. The candidate adds no worker transport
or platform grants; host-side authorization and telemetry are mandatory.

## Lyrics providers

The provider-neutral lyrics module, LRCLIB/Boidu keyless adapters and manual-search/edit contracts are documented in [English](docs/wiki/en/Lyrics.md) and [Russian](docs/wiki/ru/Lyrics.md). Provider rights checks and private licensed credentials belong to the host.
