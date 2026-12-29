# Sharpy SDK Developer Manual

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU) · [GitHub](https://github.com/Sharpy-Interactive/App.Sharpy.SDK)

## Contents

1. [Getting started](#1-getting-started)
2. [Activities SDK](#2-activities-sdk)
3. [Console SDK](#3-console-sdk)
4. [Panels SDK](#4-panels-sdk)
5. [Bot SDK](#5-bot-sdk)
6. [Tricks SDK](#6-tricks-sdk)
7. [Security, capability boundaries and review](#7-security-capability-boundaries-and-review)
8. [Public API reference](#8-public-api-reference)
9. [Troubleshooting and migration](#9-troubleshooting-and-migration)
10. [Permissions, queue and player host bindings](#permissions-queue-and-player-host-bindings)

## 1. Getting started

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#1-быстрый-старт) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Getting-started.md)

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
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `sharpy.bot` in Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `sharpy.activities` for validated metadata |

Open the template on GitHub, choose **Use this template → Create a new repository**, select your destination and name, then clone your new repository. A fork also works if you want to track template updates. Read the generated project's README, run its install/build/test commands and keep its SDK dependency pinned to an exact version. Both templates pin an exact SDK version in their committed lockfiles. For manifest v2 and scoped achievements, install version 0.6.0 explicitly. A template is a development example, not a bypass of Sharpy review or a guarantee of production activation.

### 3. Install in your own repository

Node.js ≥22; TypeScript 5.9.3 for SDK development. The public, MIT-licensed [npm package](https://www.npmjs.com/package/@sharpichka/sdk) includes precompiled ES modules and type declarations. Install a reviewed exact version:

```sh
npm install --save-exact @sharpichka/sdk@0.6.0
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

### 4. Import the namespace

Root browser-safe imports:

```ts
import { sharpy } from '@sharpichka/sdk';

console.log(sharpy.version); // protocol version
console.log(sharpy.runtime.getHookNames());
console.log(sharpy.activities.getManifestPath());
```

Use a tree-shakeable subpath when only one browser service is needed, e.g.:

```ts
import { sharpy } from '@sharpichka/sdk/panels';
const view = sharpy.panels.newStack().addText('Hello');
```

Other browser-safe subpaths are `@sharpichka/sdk/activities` and `@sharpichka/sdk/console`, exposing `sharpy.activities` and `sharpy.runtime`.

Node-only imports:

```ts
import { sharpy } from '@sharpichka/sdk/node';
// sharpy.bot.connect(...), sharpy.tricks.connect(...)
```

Use `@sharpichka/sdk/bot` or `@sharpichka/sdk/tricks` for a single Node service. Normal browser bundlers cannot resolve these exports. Do not put credentials in web applications.

The **actual hosted Console runtime** injects its own scoped `sharpy` object, not the SDK developer-tooling namespace. See [Console](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Console.md).

### 5. Verify before review

`npm test` compiles the library and exercises its entry points. Refer to [examples](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/tree/main/examples) for TypeScript call sites. Run your own tests against synthetic data before submitting a reviewed package. Never use a personal access token or real account data in a fixture.

The source manifest `SOURCE.json` records SHA-256 of tracked SDK sources at a compatible Core revision. It is for the host's immutable import group, not a way to give a local package privileges.

## 2. Activities SDK

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#2-activities-sdk) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Activities.md)

Activities are UI experiences opened by the site activity host. The SDK builds and validates metadata. It does not activate an imported package or execute Git sources.

#### Create and inspect an activity

```ts
import { sharpy } from '@sharpichka/sdk/activities';

const activity = sharpy.activities.newActivity('winter-puzzle')
  .setName({ ru: 'Зима', en: 'Winter', uk: 'Зима', be: 'Зіма' })
  .setDescription({ ru: 'Пазл', en: 'Puzzle', uk: 'Пазл', be: 'Пазл' })
  .setEntrypoint('dist/activity.js')
  .setViews(['overview', 'game'])
  .setImmersiveViews(['game'])
  .setScopes(['activity:launch:account'])
  .setPermanent()
  .build();

console.log(activity.getId(), activity.getName('en'));
const json = JSON.stringify(activity, null, 2);
```

Use `setSeasonal(startsAt, endsAt)` to specify a half-open interval: start inclusive, end exclusive, UTC only. Use `isAvailable(account, now?)` to decide local eligibility. This is not authorization.

`sharpy.activities.openManifest(input)` validates or throws `invalid_activity_manifest`. `tryOpenManifest(input)` returns null for an invalid manifest and is convenient for forms. `activity.toJSON()` returns a defensive copy; mutating it won't alter the Activity.

#### Manifest v2

| Field | Constraints |
| --- | --- |
| `schemaVersion` | Numeric literal 2 |
| `sdkVersion` | String literal "1" |
| `id` | Lowercase ASCII slug, starts with a letter, length 1–64; `all` and `sbr` reserved |
| `name` | Four nonempty strings ru/en/uk/be, ≤100 chars each |
| `description` | Same four locales, ≤1000 chars each |
| `entrypoint` | Relative JS/ESM path, ≤240 chars, ≤8 components, terminal .js/.mjs; no URL, traversal, escapes or query |
| `views` | 1–32 unique IDs, `overview` mandatory |
| `immersiveViews` | Optional unique subset of `views` |
| `scopes` | Unique ActivityScope array, one or both launch modes; personal scopes require account launch |
| `scopeJustifications` | Exact requested sensitive-scope → plain trimmed nonempty explanation, ≤500 characters; omitted without sensitive scopes |
| `achievements` | Optional 1–100 unique immutable reviewed definitions; requires `achievements:definitions:create:activity` |
| `availability` | `{kind:'permanent'}` or `{kind:'seasonal',startsAt,endsAt}` with real canonical UTC timestamps and start < end |

Exact keys only, no additional executable settings. No credentials in paths, text or manifest. Control and bidi override characters are rejected. Keep the [manifest example](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/examples/sharpy.activity.json) at the root of your activity repository as `sharpy.activity.json`.

#### Template and import lifecycle

1. Create a repository from [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) using **Use this template**, follow its README and build the developer artifact in a trusted process; do not rely on host execution of arbitrary Git build scripts.
2. Commit the manifest and files. Identify the exact immutable revision.
3. In the Sharpy administration/import workflow, metadata and source identity must be verified before an activity can be considered for review.
4. A draft/imported entry is not public activation. Only a host implementation with enforced isolation and reviewed permissions may run imported code.
5. The current import policy is metadata-only and restricted to permitted organization repositories. A personal fork is a development workspace, not automatically admissible for import.
6. Existing Steel Ball Run is a built-in trusted activity. Its identity, state, deep links and permissions are not replaced by a third-party manifest. A custom entry cannot use its reserved ID.

Native first-party developers may consult the `NativeActivityViewProps` declaration. It represents the trusted host contract, not an external account-identity bridge.

## 3. Console SDK

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#3-console-sdk) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Console.md)

The hosted Console is Sharpy's low-code scripting environment. The SDK provides the typed model of existing contextual capabilities and a local callback abstraction. It does not grant remote access or execute source on the server.

### 1. Developer tooling versus hosted script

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

### 2. Trigger catalog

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

### 3. Per-run listeners

A compatible host implements one listener namespace per hook. Attach only to the current matching hook while the script initializes:

```js
sharpy.runtime.onTrackStart.addListener(event => {
  sharpy.bot.log(event.data.track.title);
});
```

Listener callback receives the full typed event `{name,time,data}`, not only its payload. Each hook exposes `addListener(callback)`, `removeListener(callback)`, and `hasListener(callback)`. Registration is restricted to up to 32 unique interpreted callbacks for the matching current event. Once top-level initialization returns, registration closes and queued matching callbacks execute once under the same runtime budget. Listeners do not persist between runs, cannot subscribe to arbitrary global events, and must not be used as background tasks. The tooling declarations do not establish that an older deployed host already supports this API.

### 4. Scoped capability map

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

### 5. Limits and errors

Role checks, quotas, sandbox HTTP policy, rate limits, scheduling, account boundaries and permissions are enforced by the host. A script may be rejected or a capability unavailable even if the corresponding type exists. Use guards and handle failure. TypeScript compile success does not make an unsupported task executable. Never pass an OAuth token, host service actor or arbitrary serialized command to a script.

## 4. Panels SDK

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#4-panels-sdk) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Panels.md)

Panel Worker packages run only under the host's reviewed isolation mechanism. Bundle your Worker into a classic JavaScript file. Keep the exact declared permissions, network allowlist, source digest, and reviewed panel heights in the panel package metadata. The SDK is a worker-side client, not the sandbox itself.

#### Connect and render

```ts
import { sharpy, type PanelTransport } from '@sharpichka/sdk/panels';

const panel = sharpy.panels.connect(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  onInit(context, app) {
    app.render(sharpy.panels.newStack()
      .addHeading(context.profile?.login ?? 'Guest')
      .addButton('count', 'Count playlists'));
  },
  async onPress(id, app) {
    if (id !== 'count') return;
    try {
      const result = await app.getData('playlists:public:count:read');
      app.render(sharpy.panels.newStack().addText(String(result.count)));
    } catch {
      app.render(sharpy.panels.newStack().addText('Unavailable'));
    }
  },
});
```

[Complete worker example](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/examples/panel-worker.ts). `PanelViewBuilder` supports `newStack()` and `newRow()` from the service, then fluent `addHeading(text)`, `addText(text)`, `addButton(id,label,disabled?)`, `addImage(url,alt)`, `addMedia(url,label)`, and `addNode(nested)`. `build()` returns a copy in the existing protocol. Use unique button IDs and supply accessible labels.

The tree has a maximum of 64 nodes, depth 6, 16 children per group, 8000 accumulated text characters, 1000 characters for text and headings, 128 for button/labels, 256 for image alt. Further host serialization/size limits may be stricter. Arbitrary HTML, raw links, script nodes and custom components are not part of this protocol.

#### Context and scopes

`app.getContext()` contains validated `layoutMode` ('list' or 'grid') and only context fields granted by the host. Missing fields are omitted. `hasDeclaredScope()` checks your declaration, not the current authenticated grant. `sharpy.panels.getScopes()` and `getSensitiveScopes()` support local manifest tooling.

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
const checked = sharpy.panels.validateCapabilities({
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

## 5. Bot SDK

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#5-bot-sdk) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Bot.md)

`sharpy.bot` is a Node-only client for the existing external bot marketplace connector. It cannot send Twitch messages, impersonate users, create credentials, access internal Sniffer APIs, or administer channels. Your bot integration is responsible for its own authorized platform connection.

#### Setup

1. Create a repository from [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) using **Use this template**, follow its README, then register the external bot through the Sharpy marketplace workflow.
2. Keep the issued bot ID and dedicated secret in server-side configuration. Do not reuse a viewer OAuth token or an internal bot token.
3. Use a reviewed, fixed SDK version in the trusted Node process.
4. Poll active assignments at the interval returned by the server, and join only the approved channels using your own authorized platform API.

```ts
import { sharpy } from '@sharpichka/sdk/bot';

const bot = sharpy.bot.connect({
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

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#6-tricks-sdk) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Tricks.md)

This is a Node implementation of the existing Universal Game SDK v1 local diagnostic protocol. It does not install a game plugin or activate real game or hardware effects.

#### Pairing and use

1. Pair the desktop app using the normal Sharpy Chaos Tricks workflow.
2. Explicitly enable the short-lived Universal SDK diagnostic receiver in the trusted desktop app.
3. Obtain the temporary configuration object with exactly `version: 1`, `port` and `token`. Keep it local, never paste it into a web page, Git repository or public issue.
4. Pass that configuration to the SDK within a local Node game adapter. The game adapter must use its own authorized API to determine the events.

```ts
import { sharpy } from '@sharpichka/sdk/tricks';

const tricks = sharpy.tricks.connect(configFromDesktop);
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

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#7-безопасность-границы-возможностей-и-модерация) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Security.md)

#### Security model

The SDK is not the security boundary. Its checks are local defensive validation. The reviewed Sharpy host, server authorization, isolated workers, signed/immutable package versions where applicable, consent and moderation must independently enforce access.

| Boundary | SDK behavior | Host responsibility |
| --- | --- | --- |
| Activities | Strict manifest, no Git execution | Review immutable revision, admit only isolated approved executable package |
| Console | Typed declarations and finite names; local callback testing | AST interpretation, context access, authorization, quotas and sandboxed capabilities |
| Panels | One init, DTO validation, finite scope/network requests | Worker isolation, permission review, session/package leases, revocation and broker enforcement |
| Bot | Dedicated server credential; fixed routes | Per-bot authorization, active installations, rate limits |
| Tricks | Fixed local receiver; finite diagnostic events | Pairing, local consent, temporary grant, sequence and lifetime checks |

#### Activity package review

An imported Git URL or metadata manifest is not a trusted package. Use immutable commit references and review content separately from listing metadata. Do not execute arbitrary repository install scripts or import mutable remote resources into the platform. Keep any host integration gated until isolation is established. An external activity may not overwrite reserved host IDs.

#### Panels

Declare only exact required permissions. Public context does not grant credentials or permission to inspect arbitrary accounts. Sensitive aggregate scopes require justification and review, explicit consent, and owner-bound runtime authorization; they are not OAuth credentials. With such a scope, network is disabled. Media/network destinations require reviewed exact URLs/methods. Arbitrary live iframe or hidden code fallback must not be added.

Test responsive list/grid modes, labels, loading/error states, and close/reopen behavior. Be transparent about data and permissions. Do not use misleading UI to collect account credentials. Do not place secret values in profile labels or logs. If a browser cannot enforce isolation, do not bypass the host gate.

#### Console

Use the host's wrapped capabilities only. Never call privileged methods directly or attempt to escape the interpreter. `sharpy.runtime.getSandboxBindings()` is a finite list for host developers, not a way to inject new services. A local helper does not establish server identity. Preview and actual execution roles must remain separate.

#### Bots and game adapters

Keep dedicated bot credentials and temporary game tokens on trusted local/server processes. They are never accepted as public browser data. Rotate/revoke credentials using approved platform controls after suspected disclosure. Don't collect other users' OAuth tokens. Keep telemetry limited to allowed event types and appropriate non-sensitive details.

#### Reporting issues

Prefer minimal synthetic reproductions and include the SDK version, relevant surface, actual observed error, and expected behavior. Never include a real token, cookie, personal payment data, private URL, raw production logs or an account's identifying data in a public report. Sensitive vulnerabilities should be reported via a private channel provided by the project owner.

## 8. Public API reference

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#8-справочник-публичного-api) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Reference.md)

All public service entry points use lowercase `sharpy` namespaces. The application-facing SDK uses lowercase namespaces. The three host modules additionally export named factories and types. Types and internal parsing helpers are not alternative execution routes.

### Browser root

`sharpy` (frozen object): `version` (protocol string), `activities: ActivitiesService`, `runtime: RuntimeService`, `panels: PanelsService`, `permissions`, `queue`, `player`. Independent browser-safe module imports expose the same service under their own lowercase `sharpy` object. Bot and Tricks have separate Node-only package entry points or the `@sharpichka/sdk/node` aggregate.

### Activities

| Object | Method | Return |
| --- | --- | --- |
| sharpy.activities | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity or null |
| | newActivity(id: string) | ActivityBuilder |
| ActivityBuilder | setName(LocalizedText), setDescription(LocalizedText), setEntrypoint(string) | this |
| | setViews(readonly string[]), setImmersiveViews(readonly string[]) | this |
| | setScopes(scopes), setScopeJustifications(map), clearScopeJustifications(), setAchievements(definitions), clearAchievements(), setPermanent(), setSeasonal(start,end) | this |
| | build() | Activity |
| Activity | getId(), getEntrypoint() | string |
| | getName(locale?), getDescription(locale?) | string |
| | getViews(), getImmersiveViews() | readonly string[] copies |
| | getScopes(), getEffectiveScopes(mode) | readonly ActivityScope[] |
| | getScopeJustifications() | ActivityScopeJustifications |
| | getAchievements() | readonly ActivityAchievementDefinition[] |
| | getAvailability() | ActivityAvailability copy |
| | isAvailable(account, now?) | boolean |
| | toJSON() | ActivityManifest copy |

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale`, and `LocalizedText` are source types. Manifest and canonical availability constraints: [Activities](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Activities.md).

### Console tooling

| Object | Method | Return |
| --- | --- | --- |
| sharpy.runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (editor declarations) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Callback running is local tooling, not remote execution. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack`, and domain interfaces are typed from existing capabilities. Some fields are optional because a trigger may not provide them.

Hosted script `sharpy` and per-run listener namespaces are separate from tooling. Refer to [Console runtime map](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Console.md#4-scoped-capability-map) for exact scoped bindings and typed event semantics.

### Panels

| Object | Method | Return |
| --- | --- | --- |
| sharpy.panels | connect(transport, options) | PanelApp |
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

`PanelOptions` combines declared permissions, network, init/error/press callbacks. The application object is supplied in both init and press callbacks. `PanelTransport` is the worker's explicit `postMessage/onmessage` pair. Full scope list: [Panels](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Panels.md).

### Bot (Node-only)

| Object/method | Return |
| --- | --- |
| sharpy.bot.connect(BotOptions) | BotClient (bot ID and dedicated credential) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` contains botId, pollAfterMs and bounded channel/config entries. Error responses and authorization are enforced independently by the server.

### Tricks (Node-only)

| Object/method | Return |
| --- | --- |
| sharpy.tricks.connect(config, options?) | TricksClient bound to temporary local config |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Config and event types are documented in [Tricks](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Tricks.md). The boolean means HTTP 204 accepted local diagnostic event only.

## 9. Troubleshooting and migration

[Русский](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/RU#9-диагностика-и-миграция) · [Versioned page](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/en/Troubleshooting.md)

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

1. Import lowercase `sharpy` from the root, a browser-safe service subpath, or a Node-only subpath.
2. Build Activity or Panel view data through instance methods and serialize the result when needed.
3. Manage explicit panel/game lifecycle with `close()`.
4. Receive data asynchronously through the same bounded capability methods; don't replace them with custom transport/RPC.
5. Update hosted Console scripts to scoped lowercase properties: `sharpy.queue.clear()`, `sharpy.storage.local.get(key)`, `sharpy.runtime.event`. The old `Sharpy.console` and bare globals are absent. Do not introduce the SDK tooling namespace into the hosted script.

### Test checklist

- Strict TypeScript compilation and public entry-point resolution.
- Valid and invalid manifests, UTC boundaries, immutable copies, exact local capability declarations.
- Worker initialization, stale replies, undeclared scopes, unauthorized network and closing with requests pending.
- Bot response identity, channel list, rate/response failures; no retry or credential leakage.
- Tricks fixed loopback, exact payload, rate/sequence/expiry and no arbitrary event.
- Browser bundle verifies no Node-only capability code or credential plumbing.
- Actual host/provider tests require authorized environments and remain separate from SDK mocks.

## Permissions, queue and player host bindings

New in package 0.2.0. These modules are pure mechanisms, not remote APIs. Importing the package never connects to a channel or independently grants any platform permission.

### Permission policy

```ts
import { sharpy } from '@sharpichka/sdk';

const evidence = { author: true, suspended: false }; // trusted server snapshot
const sameResource = sharpy.permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const policy = sharpy.permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = sameResource
  ? sharpy.permissions.bindRoles('team', ['author', 'suspended'], evidence)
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

### Queue and player: typed host adapters

```ts
import { sharpy } from '@sharpichka/sdk';
import type { QueueBackend, PlayerBackend } from '@sharpichka/sdk';

function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  const queue = sharpy.queue.create(resolveQueue);
  const player = sharpy.player.create(resolvePlayer);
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

`sharpy.queue.createLocal({read, clear, notify})` provides `length`, `getTracks()`, `clear()`, `removeTrackAt(index)`, `moveTrack(from,to)` for a host-owned local queue. Invalid indices do nothing, snapshots preserve the track references, and mutations notify listeners. This is not a persistence or network API.

| Player method | Operation |
| --- | --- |
| `play()`, `pause()`, `toggle()` | Playback through current authorized backend |
| `deleteFromHistory(id?)`, `clearHistory()` | Host history operations |
| `hasPreviousTrack()`, `previous({force}?)` | Query and request backward navigation |

Subpaths expose named `permissions`, `queue` and `player` exports; the browser root and Node aggregate expose all three in `sharpy`. The real hosted Console script has its own bounded runtime, not these host factories. Never pass a privileged backend or trust a client-provided role fact in an untrusted script. Perform server-side checks for every protected operation; a UI preview is not an authorization decision.
