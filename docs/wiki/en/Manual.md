# Complete developer manual

## 1. Getting started

### 1. Select the integration

- **Activities** — prepare manifest metadata for a site activity.
- **Console** — work with bounded script capabilities and current event hooks.
- **Panels** — render a reviewed Worker panel from typed nodes.
- **Bot** — report external bot assignments, presence and diagnostics from Node.
- **Tricks** — send local diagnostic game telemetry from a trusted paired desktop.
- **Permissions / Queue / Player** — reusable typed host bindings and pure role policies.

The SDK has no runtime dependencies. It does not grant authorization or install integrations.

### 2. Install from a template

If you want a ready-made starter, use one of the public GitHub templates:

| Template | Entry point |
| --- | --- |
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `botSdk` in Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `activities` for validated metadata |

Open the template on GitHub, choose **Use this template → Create a new repository**, select your destination and name, then clone your new repository. A fork also works if you want to track template updates. Read the generated project's README, run its install/build/test commands and keep its SDK dependency pinned to an exact version. Both templates pin an exact SDK version in their committed lockfiles. For the current SDK contract, use the exact version shown below; the templates track their own reviewed lockfiles. A template is a development example, not a bypass of Sharpy review or a guarantee of production activation.

### 3. Install in your own repository

Node.js ≥22; TypeScript 5.9.3 for SDK development. The public, MIT-licensed [npm package](https://www.npmjs.com/package/@sharpichka/sdk) includes precompiled ES modules and type declarations. Install a reviewed exact version:

**0.11.0 candidate:** run the registry installation only after publication. Until then use the reviewed Git commit or local candidate package; npm remains on 0.10.0.

```sh
npm install --save-exact @sharpichka/sdk@0.11.0
```

Commit your lockfile and use `npm ci` on a clean checkout. The registry tarball has no runtime dependencies and needs no install script. For source-based development, the exact, tested Git dependency is also available below; it builds the SDK through its prepare script during installation. A mutable branch reference is not reproducible.

```sh
SDK_COMMIT="replace-with-reviewed-commit-sha"
npm install --save-exact "git+https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git#$SDK_COMMIT"
```

The source workflow can be used to test a reviewed commit; use the npm version above for released packages.

To work on the SDK itself:

```sh
git clone https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git
cd App.Sharpy.SDK
npm ci
npm test
```

The build produces ES modules and type declarations in `dist/`. The dependency is development-only; the compiled SDK has no runtime dependencies. A separate local project can also use `npm install ../App.Sharpy.SDK` after building the checkout.

### 4. Import only the module you need

Each service has its own ESM default export. There is no aggregate root or Node namespace.

```ts
import activities from '@sharpichka/sdk/activities';
import panels from '@sharpichka/sdk/panels';
import consoleSdk from '@sharpichka/sdk/console';

const view = panels.newStack().addText('Hello');
console.log(consoleSdk.getHookNames());
console.log(activities.getManifestPath());
```

Other browser-safe modules: permissions, queue, player, state, achievements, activity-worker, activity-overlay, activity-operations and panel-package (named exports). Import shared types from `@sharpichka/sdk/types`. Bot and Tricks are Node-only:

```ts
import botSdk from '@sharpichka/sdk/bot';
import tricksSdk from '@sharpichka/sdk/tricks';
```

Do not put credentials in web applications. Hosted Console scripts use the scoped ambient `sharpy` global without imports. See [Console](Console.md).

### 5. Verify before review

`npm test` compiles the library and exercises its entry points. Refer to [examples](../../../examples/) for TypeScript call sites. Run your own tests against synthetic data before submitting a reviewed package. Never use a personal access token or real account data in a fixture.

The source manifest `SOURCE.json` records SHA-256 of tracked SDK sources at a compatible Core revision. It is for the host's immutable import group, not a way to give a local package privileges.

## 2. Activities SDK

Activities are UI experiences opened by the site activity host. The SDK builds and validates metadata. It does not activate an imported package or execute Git sources.

#### Create and inspect an activity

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

console.log(activity.getId(), activity.getName('en'));
const json = JSON.stringify(activity, null, 2);
```

Create `locales/en.json`, `ru.json`, `uk.json`, and `be.json` in the project. Each contains `{ "locale": "en", "name": "Winter puzzle", "description": "Demo" }` (matching locale marker). Import these files at build time; there is no runtime translation-path fetch. For a permanent activity use `availability: { kind: 'permanent' }`. Seasonal availability uses JavaScript Date objects and a half-open interval (inclusive start, exclusive end); the manifest serializes canonical UTC ISO strings. Use `isAvailable(account, now?)` to decide local eligibility, not authorization. The entrypoint is fixed: source `worker/activity.ts` builds to `dist/worker/activity.js`. Do not specify an entrypoint in the author config.

`activities.openManifest(input)` validates or throws `invalid_activity_manifest`. `tryOpenManifest(input)` returns null for an invalid manifest and is convenient for forms. `activity.toJSON()` returns a defensive copy; mutating it won't alter the Activity.

#### Manifest v2

| Field | Constraints |
| --- | --- |
| `schemaVersion` | Numeric literal 2 |
| `sdkVersion` | String literal "1" |
| `id` | Lowercase ASCII slug, starts with a letter, length 1–64; reserved IDs are host policy |
| `name` | Four nonempty strings ru/en/uk/be, ≤100 chars each |
| `description` | Same four locales, ≤1000 chars each |
| `entrypoint` | Relative JS/ESM path, ≤240 chars, ≤8 components, terminal .js/.mjs; no URL, traversal, escapes or query |
| `views` | 1–32 unique IDs, `overview` mandatory |
| `immersiveViews` | Optional unique subset of `views` |
| `scopes` | Unique ActivityScope array, one or both launch modes; personal scopes require account launch |
| `scopeJustifications` | Exact requested sensitive-scope → plain trimmed nonempty explanation, ≤500 characters; omitted without sensitive scopes |
| `achievements` | Optional 1–100 unique immutable reviewed definitions; requires `achievements:definitions:create:activity` |
| `network` | Optional reviewed exact URL allowlist (same as Panels) |
| `availability` | `{kind:'permanent'}` or `{kind:'seasonal',startsAt,endsAt}` with real canonical UTC timestamps and start < end |

Exact keys only, no additional executable settings. No credentials in paths, text or manifest. Control and bidi override characters are rejected. Keep the [manifest example](../../../examples/sharpy.activity.json) at the root of your activity repository as `sharpy.activity.json`.

#### Template and import lifecycle

1. Create a repository from [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) using **Use this template**, follow its README and build the developer artifact in a trusted process; do not rely on host execution of arbitrary Git build scripts.
2. Commit the manifest and files. Identify the exact immutable revision.
3. In the Sharpy administration/import workflow, metadata and source identity must be verified before an activity can be considered for review.
4. A draft/imported entry is not public activation. Only a host implementation with enforced isolation and reviewed permissions may run imported code.
5. The current import policy is metadata-only and restricted to permitted organization repositories. A personal fork is a development workspace, not automatically admissible for import.
6. The private host catalog controls naming, reserved IDs, state, deep links and admission. No imported manifest replaces an existing activity or grants execution by itself.

Native first-party developers may consult the `NativeActivityViewProps` declaration. It represents the trusted host contract, not an external account-identity bridge.

#### Network declaration (0.4.0)

The optional config field `network: {images: ['https://example.com/image.png'], media: [], http: [{url: 'https://example.com/api', methods: ['GET']}]}` declares a proposed allowlist for review; omit it to remove the declaration. Omission defaults to deny; the optional field is omitted from v2 JSON. `getNetwork()` returns a defensive copy, including empty lists when absent. Same exact canonical HTTPS, no credentials/fragments, unique URLs, at most 20 per category and GET/POST only, as Panels. Declaration grants no network access; imported activities remain metadata-only until separately admitted by a reviewed host. Host isolation, content policy, URL validation and broker authorization are mandatory.

#### Hosted worker SDK v1 (0.5.0)

The reviewed package inventory `sharpy.activity.package.json` may declare `runtime: activityWorker.runtime` (exactly `{kind:'hosted-worker-v1'}`). The activity manifest v2 does not declare runtime; it declares requested launch and achievement scopes. The host decides whether to admit the immutable artifact; SDK validation does not execute it or grant permission. Bundle to a single classic worker script without runtime imports, DOM, network, identity or entitlement APIs.

```ts
import activityWorker, { type ActivityWorkerTransport } from '@sharpichka/sdk/activity-worker';

const port: ActivityWorkerTransport = { postMessage: message => self.postMessage(message), onmessage: null };
self.addEventListener('message', event => port.onmessage?.(event));
const worker = activityWorker;
worker.createApp(port, {
  onInit(context, app) {
    app.render(worker.view().addHeading(context.view).addButton('start', 'Start'));
  },
  onPress(id, app) {
    if (id === 'start') app.render(worker.view().addText('Started'));
  },
});
```

- Host → worker: `{kind:'init',context:{activityId,view}}` (one initialization) and `{kind:'event',id,action:'press'}`.
- Worker → host: `{kind:'render',view}` for rendering. Nodes: plain text, heading, stack, row, button with optional disabled flag. Shared bounded view rules, no media or direct fetch/scope. Raster images require reviewed consent. Unknown/stale/disabled and concurrent press events are ignored, malformed/duplicate init closes the app. Nested row/stack: `addNode(worker.view('row'))`.
- 0.11.0 candidate: the separate narrow achievement read request/reply uses the same isolated transport. Call `app.achievements.getDefinition(id)`, `listDefinitions(limit=3,cursor=null)`, or `getState(id)`; the host checks the approved definitions/self-progress scope and lease on each call. Handle rejection rather than fake state. No arbitrary subjects, network, writes or tokens. The existing render parser remains render-only.
- `getContext()` returns the immutable activity/view pair only. `close()` detaches the local transport; host terminates the worker. No account identity or write/grant capability. Network declarations on metadata are not callable on this path.
- `parseActivityWorkerRuntime`, `parseActivityHostMessage`, `parseActivityWorkerMessage` are validation primitives; host must enforce isolation, limits, review, immutable digest, lease and authorization independently. `isActivityAvailable(manifest, account, now?)` is generic UTC eligibility only. Product-specific reserved IDs and visibility belong to the private host catalog, not the public SDK.

#### Scope model (manifest v2)

```ts
import activities from '@sharpichka/sdk/activities';

import en from './locales/en.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };
import be from './locales/be.json' with { type: 'json' };

const activity = activities.define({
  id: 'scoreboard',
  locales: { en, ru, uk, be },
  views: ['overview'],
  scopes: ['activity:launch:guest', 'activity:launch:account',
    'achievements:definitions:read:activity', 'achievements:progress:read:self',
    'achievements:progress:write:self'],
  scopeJustifications: {
    'achievements:progress:write:self': 'Record server-verified completed rounds.',
  },
  availability: { kind: 'permanent' },
});
console.log(activity.getEffectiveScopes('guest')); // guest launch + public definition read
```

Declare one or both independent launch scopes. Guests may read public achievement definitions in the activity namespace, but not account identity or progress. Account-only capabilities require an account launch; every such capability is removed in guest mode, even from a dual-mode declaration. A signed-in viewer can explicitly choose guest mode if the host offers it. The SDK helper is a declaration-based upper bound: the host must verify mode/session, the reviewed immutable manifest, current consent and grants independently. Sensitive justification is exact requested sensitive keys, plain nonempty trimmed text (1–500 chars), no control/bidi characters; omit the map without sensitive scopes. See [Achievements](Achievements.md) for all scopes.

`requiresAccount` is no longer accepted by the declarative v2 config or new manifest parser. `readReviewedLegacyManifest(input)` is only a metadata reader for a host that has independently verified a previously reviewed immutable v1 record; it returns its v1 shape without granting scopes. New versions require v2 and review. The hosted worker protocol has no account identity, achievement writes or arbitrary broker commands.

#### Declarative achievement metadata

A reviewed activity manifest may include `achievements` (1–100 unique stable IDs). In the author configuration declare `achievements: [{id:'first-run',progress:{kind:'counter',target:1},icon:'assets/first-run.webp'}]`. Each locale file must include exactly those IDs in its `achievements` object, with `title` and `description` strings. Declare `achievements:definitions:create:activity` and its justification. Title ≤120 / description ≤1000, plain already-trimmed strings or localized maps with English fallback. Counter targets are safe positive integers; threshold targets finite positive numbers. Icons are optional inert relative PNG/JPG/JPEG/WEBP paths ≤240 characters and ≤8 components; host checks the exact reviewed inventory and content type. If the admitted package format does not support inert assets, omit the icon for the platform default. No external URL, SVG, traversal, or executable asset.

The host binds every definition to the stable activity/achievement ID and verifies existing progression rule kind/target when accepting new repository versions. Only the reviewed version may update title, description or icon for existing holders; progress and awards may not be reset by a metadata update or removal/reintroduction of a definition. There is no edit, archive, or delete SDK operation.

## 3. Console SDK

The hosted Console is Sharpy's low-code scripting environment. The SDK provides the typed model of existing contextual capabilities and a local callback abstraction. It does not grant remote access or execute source on the server.

### 1. Developer tooling versus hosted script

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

### 2. Trigger catalog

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

### 3. Per-run listeners

A compatible host implements one listener namespace per hook. Attach only to the current matching hook while the script initializes:

```js
sharpy.runtime.onTrackStart.addListener(event => {
  sharpy.bot.log(event.data.sharpy.track.title);
});
```

Listener callback receives the full typed event `{name,time,data}`, not only its payload. Each hook exposes `addListener(callback)`, `removeListener(callback)`, and `hasListener(callback)`. Registration is restricted to up to 32 unique interpreted callbacks for the matching current event. Once top-level initialization returns, registration closes and queued matching callbacks execute once under the same runtime budget. Listeners do not persist between runs, cannot subscribe to arbitrary global events, and must not be used as background tasks. The tooling declarations do not establish that an older deployed host already supports this API.

### 4. Scoped capability map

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

### 5. Limits and errors

Role checks, quotas, sandbox HTTP policy, rate limits, scheduling, account boundaries and permissions are enforced by the host. A script may be rejected or a capability unavailable even if the corresponding type exists. Use guards and handle failure. TypeScript compile success does not make an unsupported task executable. Never pass an OAuth token, host service actor or arbitrary serialized command to a script.

## 4. Panels SDK

Panel Worker packages run only under the host's reviewed isolation mechanism. Bundle your Worker into a classic JavaScript file. Keep the exact declared permissions, network allowlist, source digest, and reviewed panel heights in the panel package metadata. The SDK is a worker-side client, not the sandbox itself.

#### Connect and render

```ts
import panels, { type PanelTransport } from '@sharpichka/sdk/panels';

const panel = panels.connect(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  onInit(context, app) {
    app.render(panels.newStack()
      .addHeading(context.profile?.login ?? 'Guest')
      .addButton('count', 'Count playlists'));
  },
  async onPress(id, app) {
    if (id !== 'count') return;
    try {
      const result = await app.getData('playlists:public:count:read');
      app.render(panels.newStack().addText(String(result.count)));
    } catch {
      app.render(panels.newStack().addText('Unavailable'));
    }
  },
});
```

[Complete worker example](../../../examples/panel-worker.ts). `PanelViewBuilder` supports `newStack()` and `newRow()` from the service, then fluent `addHeading(text)`, `addText(text)`, `addButton(id,label,disabled?)`, `addImage(url,alt)`, `addMedia(url,label)`, and `addNode(nested)`. `build()` returns a copy in the existing protocol. Use unique button IDs and supply accessible labels.

The tree has a maximum of 64 nodes, depth 6, 16 children per group, 8000 accumulated text characters, 1000 characters for text and headings, 128 for button/labels, 256 for image alt. Further host serialization/size limits may be stricter. Arbitrary HTML, raw links, script nodes and custom components are not part of this protocol.

#### Context and scopes

`app.getContext()` contains validated `layoutMode` ('list' or 'grid') and only context fields granted by the host. Missing fields are omitted. `hasDeclaredScope()` checks your declaration, not the current authenticated grant. `panels.getScopes()` and `getSensitiveScopes()` support local manifest tooling.

| Scope | Data |
| --- | --- |
| `profile:public:read` | `context.profile.login` |
| `ui:theme:read` | `context.theme` |
| `ui:locale:read` | `context.locale` |
| `profile:connected-platforms:read` | up to four public platform names |
| `playlists:public:count:read` | public playlist count |
| `achievements:showcase:count:read` | showcase achievement count |
| `cards:showcase:count:read` | showcase card count |
| `blog:posts:public:count:read` | public post count |
| `blog:posts:public:titles:read` | up to five public post titles |
| `catalog:extensions:public:read` | total and up to five public listing titles/descriptions |
| `playlists:owner:count:read` | sensitive owner-only aggregate playlist count |
| `blog:drafts:count:read` | sensitive owner-only aggregate draft count |

Sensitive scopes require a developer explanation of why and where the data is used, moderator approval, the exact version's consent, and owner context. The SDK never gives email, tokens, private messages, arbitrary contacts, or private playlist contents. Public aggregate scopes are not carte blanche OAuth scopes.


#### Capability metadata

Before review, validate the capability-related part of the panel manifest without issuing permissions:

```ts
import panels from '@sharpichka/sdk/panels';

const checked = panels.validateCapabilities({
  permissions: ['profile:public:read'],
  runtime: {
    network: { images: [], media: [], http: [] },
    panelHeights: { list: 360, grid: 560 },
  },
});
```

This checks exact current scope names, duplicate/unknown fields, canonical HTTPS allowlists, list/grid heights in [200, 720] and mandatory sensitive rationales. If declaring sensitive scopes, pass a `sensitiveRationales` array with exactly one `{scope,reason,where}` per scope (reason and where each nonempty, ≤600 characters; no non-reviewed data). Network must be empty in such a runtime. Normal scopes require no rationale. The returned local validated metadata is not the full panel package or authorization; developer review, package integrity and host consent are separate.

#### Host broker

`app.getData(scope)` sends a request to the reviewed host. The request ID is bound to the exact response scope. Responses with extra fields or a different scope fail. Pending broker calls are limited to four and a maximum of 60 attempts in a lifecycle. Local timeout is 10 seconds.

`app.requestHttp(url, method='GET', body?)` only permits exact canonical HTTPS URLs and reviewed GET/POST methods. Body, when present, must be a JSON string ≤16 KiB for POST. Valid response is `{mime:'application/json'|'text/plain',text:string}` bounded to 512 KiB. No direct fetch fallback. A runtime with any sensitive scope cannot make network calls.

Images/media must use exact URLs declared in their own network arrays. The host resolves them through its reviewed broker, not arbitrary developer DOM or network capabilities.

#### Handshake and lifecycle

- The trusted sandbox sends one `init` with bounded context. A second init or malformed context closes the client.
- Rendering sends `{kind:'render',view:...}`; a button press is accepted only if it matches an enabled rendered button ID.
- Requests use `kind:'scope'` or `'request'` and unique IDs.
- The host responds with `kind:'response'`, ID, success and bounded result or denial.
- Late or duplicate replies are ignored. `close()` detaches the callback and rejects pending requests.
- The host owns session revocation, visibility policy, lease renewal, package validation and Worker termination. SDK close is not an authoritative revocation or host-side security action.

#### Public achievement reads (0.6.0)

`await app.getData('achievements:definitions:read:all', {cursor})` requests a bounded page of public visible published platform achievement definitions, returning `{items:[{id,title,description}],nextCursor:string|null}` (omit options on the first page; at most 50 items). `await app.getData('achievements:progress:read:profile')` returns `{items:[{id,unlockedAt}]}` containing only public profile-selected earned achievements, not the user's full private inventory. Each is a separate reviewed panel scope; neither can be declared in an activity manifest. No user ID, hidden achievement, media URL, private progress or mutation is returned.

## 5. Bot SDK

`botSdk` is a Node-only client for the existing external bot marketplace connector. It cannot send Twitch messages, impersonate users, create credentials, access internal Sniffer APIs, or administer channels. Your bot integration is responsible for its own authorized platform connection.

#### Setup

1. Create a repository from [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) using **Use this template**, follow its README, then register the external bot through the Sharpy marketplace workflow.
2. Keep the issued bot ID and dedicated secret in server-side configuration. Do not reuse a viewer OAuth token or an internal bot token.
3. Use a reviewed, fixed SDK version in the trusted Node process.
4. Poll active assignments at the interval returned by the server, and join only the approved channels using your own authorized platform API.

```ts
import botSdk from '@sharpichka/sdk/bot';

const bot = botSdk.connect({
  botId: process.env.SHARPY_BOT_ID ?? '',
  credential: process.env.SHARPY_BOT_CREDENTIAL ?? '',
});
const assignments = await bot.getAssignments();
const allowed = new Set(assignments.channels.map(item => item.channel));
await bot.updatePresence(joinedChannels.filter(name => allowed.has(name)));
```

Both connection option fields are validated. ID is 3–50 characters, starts with a lowercase ASCII letter, uses lowercase letters/digits/hyphens, and cannot be the reserved Sniffer ID. Connector credential format is `sharpybot_` followed by 64 lowercase hex characters; don't log or expose the value. The connected BotClient stores it in a private field and only sends it to the fixed Sharpy connector.

#### Methods

| Method | Result |
| --- | --- |
| `getId()` | configured bot ID (no credential) |
| `getEventKinds()` | allowed telemetry names |
| `getAssignments()` | `{botId,pollAfterMs,channels:[{channel,config}]}` after strict response validation |
| `reportEvent(event)` | resolves on verified acknowledgement, otherwise rejects |
| `updatePresence(channels)` | number of reported joined channels acknowledged by server |

Event kinds: connected, disconnected, joined, parted, command, streak, message, error, info, heartbeat. A channel is required except for connected/disconnected/info/error. Channel names are lowercase alphanumeric/underscore, 2–25 characters. Optional detail is limited to 300 chars; do not include sensitive data. Presence is a unique list of up to 500 channel logins.

Assignment config includes the existing command prefix, minimum repetitions and optional minLength, allowSameUser, ignoreMentions, blacklistWords, responseEnabled, customResponse. Treat config as data. It is not a license to execute text or bypass policy.

#### Error handling

Fixed HTTPS destination, no redirects, no cookies, no automatic retries. HTTP problems become `bot_connector_http_STATUS` or `bot_connector_failed`, not raw provider data. Assignment/ack responses are exact-validated and bounded. Catch failures; check that a channel is currently approved. Do not resend an uncertain event repeatedly; the previous action may already have succeeded.

## 6. Tricks SDK

This is a Node implementation of the existing Universal Game SDK v1 local diagnostic protocol. It does not install a game plugin or activate real game or hardware effects.

#### Pairing and use

1. Pair the desktop app using the normal Sharpy Chaos Tricks workflow.
2. Explicitly enable the short-lived Universal SDK diagnostic receiver in the trusted desktop app.
3. Obtain the temporary configuration object with exactly `version: 1`, `port` and `token`. Keep it local, never paste it into a web page, Git repository or public issue.
4. Pass that configuration to the SDK within a local Node game adapter. The game adapter must use its own authorized API to determine the events.

```ts
import tricksSdk from '@sharpichka/sdk/tricks';

const tricks = tricksSdk.connect(configFromDesktop);
// When the authorized game client reports the start:
const written = await tricks.reportStarted();
```

`reportStarted()`, `reportEnded()` and `reportAchievement()` send only the corresponding known event. `reportEvent(kind)` accepts exactly those three event selectors. The returned boolean indicates whether the local receiver returned HTTP 204. It is not an attestation of real gameplay, settlement of a payment, or execution of a physical effect.

#### Protocol and limits

- Fixed local endpoint on `127.0.0.1` with the authorized port. Remote host, path override, redirects, commands and arbitrary payloads are not supported.
- Exactly four fields in the request: version, increasing sequence, event and auth object with temporary token. The receiver separately rejects expired, revoked or replayed values.
- Valid ports 1–65535 and token exactly 64 lowercase hex characters.
- At most one event per second and 64 accepted client attempts (failed calls consume their interval/sequence). No automatic retry.
- Maximum client lifetime 180 seconds; receiver authorization may expire earlier.
- Local HTTP timeout 1.5 seconds, no cookies or browser Origin.

`getSupportedEvents()` returns the three finite names; `close()` invalidates the client and clears its local token. The paired desktop must independently stop/revoke its receiver. The SDK cannot disarm or control game processes, hardware or OS commands.

## 7. Security, capability boundaries and review

#### Security model

The SDK is not the security boundary. Its checks are local defensive validation. The reviewed Sharpy host, server authorization, isolated workers, signed/immutable package versions where applicable, consent and moderation must independently enforce access.

| Boundary | SDK behavior | Host responsibility |
| --- | --- | --- |
| Activities | Strict manifest, no Git execution | Review immutable revision, admit only isolated approved executable package |
| Console | Typed declarations and finite names; local callback testing | AST interpretation, context access, authorization, quotas and sandboxed capabilities |
| Panels | One init, DTO validation, finite scope/network requests | Worker isolation, permission review, session/package leases, revocation and broker enforcement |
| Bot | Dedicated server credential; fixed routes | Per-bot authorization, active installations, rate limits |
| Tricks | Fixed local receiver; finite diagnostic events | Pairing, local consent, temporary grant, sequence and lifetime checks |
| Permissions / Queue / Player | Pure policy checks and typed host forwarding | Verified identity and scope, authorization, persistence, lifecycle |

#### Activity package review

An imported Git URL or metadata manifest is not a trusted package. Use immutable commit references and review content separately from listing metadata. Do not execute arbitrary repository install scripts or import mutable remote resources into the platform. Keep any host integration gated until isolation is established. An external activity may not overwrite reserved host IDs.

#### Panels

Declare only exact required permissions. Public context does not grant credentials or permission to inspect arbitrary accounts. Sensitive aggregate scopes require justification and review, explicit consent, and owner-bound runtime authorization; they are not OAuth credentials. With such a scope, network is disabled. Media/network destinations require reviewed exact URLs/methods. Arbitrary live iframe or hidden code fallback must not be added.

Test responsive list/grid modes, labels, loading/error states, and close/reopen behavior. Be transparent about data and permissions. Do not use misleading UI to collect account credentials. Do not place secret values in profile labels or logs. If a browser cannot enforce isolation, do not bypass the host gate.

#### Console

Use the host's wrapped capabilities only. Never call privileged methods directly or attempt to escape the interpreter. `consoleSdk.getSandboxBindings()` is a finite list for host developers, not a way to inject new services. A local helper does not establish server identity. Preview and actual execution roles must remain separate.

#### Bots and game adapters

Keep dedicated bot credentials and temporary game tokens on trusted local/server processes. They are never accepted as public browser data. Rotate/revoke credentials using approved platform controls after suspected disclosure. Don't collect other users' OAuth tokens. Keep telemetry limited to allowed event types and appropriate non-sensitive details.

#### Reporting issues

Prefer minimal synthetic reproductions and include the SDK version, relevant surface, actual observed error, and expected behavior. Never include a real token, cookie, personal payment data, private URL, raw production logs or an account's identifying data in a public report. Sensitive vulnerabilities should be reported via a private channel provided by the project owner.

## 8. Public API reference

Independent subpaths export a default service where applicable; `panel-package` provides named exports only. No root aggregate exists. Bot and Tricks are Node-only. Shared types are available via `@sharpichka/sdk/types`; use `@sharpichka/sdk/activity-worker` for worker lifecycle. Hosted Console virtual imports are distinct from npm entry points. All paths below use the `@sharpichka/sdk/` prefix.

### Activities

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



### Console tooling

| Object | Method | Return |
| --- | --- | --- |
| runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (editor declarations) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Callback running is local tooling, not remote execution. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack`, and domain interfaces are typed from existing capabilities. Some fields are optional because a trigger may not provide them.

Hosted script `sharpy` and per-run listener namespaces are separate from tooling. Refer to [Console runtime map](Console.md#4-scoped-capability-map) for exact scoped bindings and typed event semantics.

### Panels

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



### Bot (Node-only)

| Object/method | Return |
| --- | --- |
| botSdk.connect(BotOptions) | BotClient (bot ID and dedicated credential) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` contains botId, pollAfterMs and bounded channel/config entries. Error responses and authorization are enforced independently by the server.

### Tricks (Node-only)

| Object/method | Return |
| --- | --- |
| tricksSdk.connect(config, options?) | TricksClient bound to temporary local config |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Config and event types are documented in [Tricks](Tricks.md). The boolean means HTTP 204 accepted local diagnostic event only.

### Permissions, queue and player host bindings

New in package 0.2.0. These modules are pure mechanisms, not remote APIs. Importing the package never connects to a channel or independently grants any platform permission.

#### Permission policy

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

#### Queue and player: typed host adapters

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

## 9. Troubleshooting and migration

| Symptom/error | What to check |
| --- | --- |
| Cannot resolve package/subpath | Install the exact npm version; use NodeNext/package exports. Only source or Git installation needs a build or the reviewed prepare script. Bot/Tricks/Node are intentionally not browser modules. |
| invalid_activity_manifest | Four locales, exact v1 schema, overview view, entrypoint path, true UTC dates, allowed IDs; no executable extra fields. |
| Activity eligible locally but unavailable on site | Host review/status, account eligibility, season, exact approved version and runtime capability. An imported draft is not executable. |
| Console namespace unavailable | Verify the actual host supports lowercase scoped sharpy; do not assume installed SDK changes the host. |
| Listener rejected or never invoked | Register in matching current hook during top-level initialization; no persistent listeners, max 32 unique callbacks; host verifies budget and permissions. |
| panel_transport_in_use | Supply only the actual unused sandbox Worker transport; don't share a Window or overwrite an existing listener. |
| invalid_panel_init / invalid_panel_context | Host protocol is missing, repeated or incompatible; do not generate fake init in production. |
| panel_not_initialized | Render only after onInit; close invalidates context. |
| invalid_panel_view / panel_view_child_limit | Supported nodes, unique IDs, text/depth/count limits, reviewed asset URL; no arbitrary HTML. |
| validateCapabilities returns null | Exact scopes, list/grid heights, canonical allowlist, required sensitive rationales and no network with sensitive scopes. |
| panel_scope_denied | Declared scope missing, unavailable or unsupported; verify actual manifest and consent. |
| panel_network_denied | Sensitive scope prohibits network, or runtime is not eligible. |
| panel_request_denied / panel_request_unavailable | Check exact reviewed destination, method, JSON body, current lifecycle and 4/60 limits. |
| invalid_panel_response / panel_request_timeout | Host returned incompatible or late data. Show unavailable state rather than guessing. |
| panel_closed | Close rejects outstanding async work. Reinitialize only with a new approved host lifecycle. |
| panel_callback_failed | Catch async callback failures and avoid operating on a closed app. |
| invalid_bot_credentials / server_only | Dedicated registered bot credential in a trusted Node process; never from browser. |
| bot_connector_http_401 / 403 | Dedicated bot authorization or channel assignment denied; use approved registration and check current assignments. |
| bot_connector_http_429 | Respect server throttling and pollAfterMs. |
| invalid_bot_assignment / invalid_bot_ack | Exact protocol mismatch; update SDK/host pairing instead of accepting arbitrary responses. |
| invalid_game_preview_config | Use temporary config issued locally by the paired desktop, exact version/port/token. |
| unsupported_game_event | Only game.started, game.ended, game.achievement. |
| Tricks returns false | Receiver inactive, grant expired, rate/lifetime exhausted, uncertain delivery, or event denied. Do not retry blindly. |

### Migration

Old prototype function-like factories, uppercase namespace and unscoped Console values are no longer public API. The host wire contracts did not change: Activities manifest schema/version stays 1; Panel Worker packets, Console domain wrappers, Bot routes and Tricks local event envelopes remain compatible.

For new code:

1. Import the default service from its specific subpath, e.g. `import activities from "@sharpichka/sdk/activities"`.
2. Build Activity or Panel view data through instance methods and serialize the result when needed.
3. Manage explicit panel/game lifecycle with `close()`.
4. Receive data asynchronously through the same bounded capability methods; don't replace them with custom transport/RPC.
5. Hosted Console uses `sharpy.queue`, `sharpy.runtime` and other scoped modules. Imports are not supported.

### Test checklist

- Strict TypeScript compilation and public entry-point resolution.
- Valid and invalid manifests, UTC boundaries, immutable copies, exact local capability declarations.
- Worker initialization, stale replies, undeclared scopes, unauthorized network and closing with requests pending.
- Bot response identity, channel list, rate/response failures; no retry or credential leakage.
- Tricks fixed loopback, exact payload, rate/sequence/expiry and no arbitrary event.
- Browser bundle verifies no Node-only capability code or credential plumbing.
- Actual host/provider tests require authorized environments and remain separate from SDK mocks.

## 10. Permissions, queue and player host bindings

New in package 0.2.0. These modules are pure mechanisms, not remote APIs. Importing the package never connects to a channel or independently grants any platform permission.

#### Permission policy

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

#### Queue and player: typed host adapters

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

For the decorator API in 0.3.0, see [Permission guards](Permission-guards.md).

## 11. Runtime state mechanisms (0.3.0)

Import the default service from `@sharpichka/sdk/state`. It owns bounded, in-memory algorithms, while the caller owns limits, identity evidence, clock, timers, storage durability and authorization. No network or runtime privilege is acquired by importing it.

```ts
import state from '@sharpichka/sdk/state';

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

## 12. Permission guards (0.3.0)

[← Host bindings](Host-bindings.md) · [Русский](../ru/Permission-guards.md)

The SDK supplies generic authorization mechanics, not platform roles, grants, identities or policies. Build a policy using `permissions.create`, then bind it to a synchronous trusted host resolver. Decorators are supported with TypeScript's legacy `experimentalDecorators: true` option. They need no metadata package and do not require `emitDecoratorMetadata`.

```ts
import permissions, { PermissionDeniedError, type RoleFacts } from '@sharpichka/sdk/permissions';

const policy = permissions.create({
  roles: ['editor', 'member', 'suspended'],
  grants: {
    'document.read': ['member'],
    'document.write': ['editor'],
  },
});

type Role = 'editor' | 'member' | 'suspended';
const requestFacts = new WeakMap<object, RoleFacts<Role>>();
// Only the authenticated host populates requestFacts; never use request JSON as facts.
const guards = permissions.createGuards(policy, receiver => requestFacts.get(receiver));

@guards.class('document.read')
class Document {
  #text = '';

  @guards.method('document.write', permissions.rules.not('suspended'))
  save(text: string): string {
    this.#text = text;
    return this.#text;
  }

  @guards.accessor('document.write')
  get text(): string { return this.#text; }
  set text(value: string) { this.#text = value; }
}

// The host derives this snapshot from verified identity and document scope.
const document = new Document();
requestFacts.set(document, { member: true, editor: true });
document.save('Draft');
requestFacts.delete(document);
try { document.save('Another draft'); }
catch (error) {
  if (error instanceof PermissionDeniedError) {
    // Host maps the stable reason into its own transport error.
    console.log(error.code, error.reason);
  }
}
```

### API

| Method | Semantics |
| --- | --- |
| `permissions.createGuards(policy, resolveContext)` | An isolated factory; the resolver receives only the actual receiver. |
| `guards.method(action, rule?)` | Authorizes each instance/static method invocation before its original body; preserves receiver, arguments and return value. |
| `guards.accessor(action, rule?)` | Protects all getter/setter functions present in the descriptor; use the same permission for both, or separate independently guarded read/write methods. |
| `guards.class(action, rule?)` | Adds a required policy decision for every explicitly guarded method/accessor of the same factory on that class and descendants (including inherited and static members). Multiple declarations are conjunctive. |
| `guards.require(receiver, action, rule?)` | Imperative check for a transaction, request boundary or other non-decorated operation. Class defaults do not apply to this explicit check. |
| `permissions.rules.all(...rules)`, `any(...rules)`, `not(rule)` | Copy and freeze a bounded rule tree; check it using the exact same policy evaluator as literal rules. |

Each rule narrows the existing action grant; it cannot grant an action independently. Unknown roles in rules deny even under negation. Malformed declarations (including empty or cyclical branches) throw on construction, and later changes to the caller's rule object cannot weaken an installed guard.

Every guarded call asks the trusted resolver for a fresh plain record (or null-prototype object) of explicit own boolean facts. Missing context, invalid receiver, invalid context, resolver failure or policy denial produces `PermissionDeniedError` before the body runs. The error exposes only `code = 'permission_denied'`, action, and reason: `missing_context`, `invalid_context`, `invalid_receiver`, `context_error`, `unknown_action`, `disabled`, `missing_grant`, or `condition_failed`. A successful async method returns its original Promise; authorization denial is synchronous (call inside an async function or try/catch when awaiting).

### Security boundary

- Class declarations constrain explicitly guarded operations; they do **not** prevent construction, protect unannotated members, ordinary fields, or automatically protect an undecorated override. Annotate each sensitive overriding method explicitly.
- Use private backing fields such as `#text` and guarded accessors/methods, not bare property annotations. Legacy field decorators cannot intercept field reads/writes. Do not mix multiple isolated factories on a class expecting one factory's class defaults to apply to another.
- A public SDK, decorated browser class, or client-provided role payload is not an authoritative permission grant. Only a trusted backend should resolve facts from authenticated identity and resource ownership/scope. Use request-scoped receivers or request-local context; do not share mutable authorization facts between concurrent requests.
- Recheck authorization in the authoritative transaction/operation for long-running work if the subject's rights or resource state may have changed after an await. Decorators check entry, not future changes.
- JavaScript reflection or untrusted code running in the same realm is not a security sandbox. Do not expose the resolver, private maps, original sensitive implementation, or credentials to clients. No platform-specific role definitions or credentials are provided by this feature.

## 13. Achievements SDK (0.6.0)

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

### Scoped server binding (0.6.0)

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



### Activity achievement implementation in TypeScript (0.8.0)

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


## Portable panel package metadata (0.11.0 candidate)

```ts
import { parsePanelPackageMetadata, panelLocale } from '@sharpichka/sdk/panel-package';

const metadata = parsePanelPackageMetadata(manifestText, artifactText);
const title = panelLocale(metadata.title, 'en');
```

The parser checks bounded JSON, v1 fields, locale texts, scope partition,
panel heights, declared source size, file entries and digest syntax.
These are untrusted declarations, not installed permissions or verified proof.
The host verifies actual bytes/digests, reserved IDs, reviewed scope rationales,
network policy and author ownership. No source is executed and no credentials
are handled by the parser. Official package names are structurally valid;
authorization and brand/name reservations belong to the host. This subpath is
part of the source candidate and must not be assumed available in npm before publication.
