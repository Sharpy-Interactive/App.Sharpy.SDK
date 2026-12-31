# Activities SDK

[← Documentation home](Home.md) · [Русский](../ru/Activities.md)

Activities are UI experiences opened by the site activity host. The SDK builds and validates metadata. It does not activate an imported package or execute Git sources.

### Create and inspect an activity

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

### Manifest v2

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

### Template and import lifecycle

1. Create a repository from [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) using **Use this template**, follow its README and build the developer artifact in a trusted process; do not rely on host execution of arbitrary Git build scripts.
2. Commit the manifest and files. Identify the exact immutable revision.
3. In the Sharpy administration/import workflow, metadata and source identity must be verified before an activity can be considered for review.
4. A draft/imported entry is not public activation. Only a host implementation with enforced isolation and reviewed permissions may run imported code.
5. The current import policy is metadata-only and restricted to permitted organization repositories. A personal fork is a development workspace, not automatically admissible for import.
6. The private host catalog controls naming, reserved IDs, state, deep links and admission. No imported manifest replaces an existing activity or grants execution by itself.

Native first-party developers may consult the `NativeActivityViewProps` declaration. It represents the trusted host contract, not an external account-identity bridge.

### Network declaration (0.4.0)

The optional config field `network: {images: ['https://example.com/image.png'], media: [], http: [{url: 'https://example.com/api', methods: ['GET']}]}` declares a proposed allowlist for review; omit it to remove the declaration. Omission defaults to deny; the optional field is omitted from v2 JSON. `getNetwork()` returns a defensive copy, including empty lists when absent. Same exact canonical HTTPS, no credentials/fragments, unique URLs, at most 20 per category and GET/POST only, as Panels. Declaration grants no network access; imported activities remain metadata-only until separately admitted by a reviewed host. Host isolation, content policy, URL validation and broker authorization are mandatory.

### Hosted worker SDK v1 (0.5.0)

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
- Worker → host: `{kind:'render',view}` for rendering. Nodes: plain text, heading, stack, row, button with optional disabled flag. Shared bounded view rules; no media or direct fetch/scope. Raster images require reviewed consent, described below. Unknown/stale/disabled and concurrent press events are ignored, malformed/duplicate init closes the app. Nested row/stack: `addNode(worker.view('row'))`.
- 0.11.0 candidate: the separate narrow achievement read request/reply uses the same isolated transport. Call `app.achievements.getDefinition(id)`, `listDefinitions(limit=3,cursor=null)`, or `getState(id)`; the host checks the approved definitions/self-progress scope and lease on each call. Handle rejection rather than fake state. No arbitrary subjects, network, writes or tokens. The existing render parser remains render-only.
- `getContext()` returns the immutable activity/view pair only. `close()` detaches the local transport; host terminates the worker. No account identity or write/grant capability. Network declarations on metadata are not callable on this path.
- `parseActivityWorkerRuntime`, `parseActivityHostMessage`, `parseActivityWorkerMessage` are validation primitives; host must enforce isolation, limits, review, immutable digest, lease and authorization independently. `isActivityAvailable(manifest, account, now?)` is generic UTC eligibility only. Product-specific reserved IDs and visibility belong to the private host catalog, not the public SDK.

### Host-side message lifecycle (0.8.0)

The reusable `ActivityWorkerViewSession` (or `activityWorker.createViewSession(context)`) validates the other end of the exact v1 protocol. Create a fresh instance per admitted activity/view, not per package or account. A trusted host selects the immutable package, isolates execution, and verifies permissions and lease before handling **every** message. The SDK class does not install a transport or renew permission.

```ts
const session = activityWorker.createViewSession({activityId: 'winter-puzzle', view: 'overview'});
// After independent host admission and isolated transport handshake:
transport.postMessage(session.getInitMessage());
// On worker message, after checking lease and current authorization:
const view = session.receive(message);
if (!view) {
  session.close();
  terminateTransport(); // host owns termination
} else renderValidatedNodes(view);
// On a host-controlled button press, check authorization and rate limits again:
const event = session.press(buttonId);
if (event) transport.postMessage(event);
```

`getInitMessage()` succeeds exactly once; a repeated initialization closes the session and throws. `receive()` before initialization, after close, or with malformed/unsupported messages returns null and leaves the session closed. Only known enabled IDs in the latest validated render can generate a press; stale/disabled/unknown IDs return null, and no event is returned after close. `isClosed()` exposes lifecycle state. `close()` is idempotent and only clears local state: the trusted host must independently terminate its Worker and detach its transport on revocation, lease expiry, malformed messages or navigation. This render-only helper provides no identity, direct network or achievement commands. A trusted host routes the separately validated 0.11.0 read-only achievement request/reply protocol before calling receive().

### Semantic overlay vocabulary (0.8.0)

The `activity-overlay` subpath provides portable pure-data validation, not a way to control the host page. A semantic anchor ID is a bounded stable name, e.g. `queue.header`, with 1–4 lowercase ASCII segments (each starts with a letter, then letters, digits or hyphens), ≤64 characters. Selectors, HTML/CSS, URLs, element references, user identity and arbitrary DOM are never part of these messages.

```ts
import overlay from '@sharpichka/sdk/activity-overlay';

const effect = overlay.parseEffect({kind:'effect',id:'notice',anchorId:'queue.header',
  effect:'pulse',durationMs:750,intensity:2});
const gesture = overlay.parseGesture({kind:'gesture',anchorId:'queue.header',
  action:'drag',sequence:7,stepX:8,stepY:15});
```

Effects are cosmetic: only `pulse`/`glow`, unique host-checked command IDs (1–64 ASCII letters/digits/underscore/hyphen), 100–3000ms, intensity 1–3. Gestures are advisory `activate` (positive safe integer sequence) or `drag` (same sequence and integer steps 0–15). Exact fields only; invalid data returns null. `quantizePoint(x,y)` maps normalized fractions in [0,1] to a 16×16 grid; the result never contains precise pointer coordinates or geometry. An actual host must separately verify source event trust, monotonic sequence, dedicated gesture surface, currently granted anchors, immutable artifact, lease, request budgets and revocation. No raw gestures or parsed data can prove achievement completion. **Neither effect nor gesture messages are admitted by the current hosted-worker-v1 protocol.** Merely importing this module does not register a capability or activate overlays.

### Trusted activity operations (0.8.0)

An independently installed trusted activity can define its own operation names, inputs and outputs without hardcoding the platform API in the activity. The trusted host supplies an exact list of authorized handlers in its own application code. The SDK binds them once in a namespace, with no global registry, dotted paths or dynamic API lookup.

```ts
import operations, {type ActivityOperationsClient} from '@sharpichka/sdk/activity-operations';

interface GameOperations {
  status: {input: undefined; output: {ready: boolean}};
  submit: {input: {score: number}; output: {accepted: boolean}};
}
const client: ActivityOperationsClient<GameOperations> = operations.bind<GameOperations>('winter-game', {
  status: () => serverAdapter.readStatus(),
  submit: input => serverAdapter.verifyAndSubmit(input),
});
const status = await client.invoke('status', undefined);
```

The `serverAdapter` in the example must be independently implemented and authorized by the trusted host (it is not included in the SDK). `bind` snapshots 1–128 own callable bindings; operation names start with an ASCII letter, then letters/digits/underscore/hyphen, ≤64, no prototype names. `invoke` accepts only an exact bound operation and returns its typed asynchronous result or propagates its failure without retrying. Each handler must validate real input/output at its trust boundary and enforce current access, verified identity, permission scopes, and revocation for every call. The SDK does not authorize or serialize the call, expose global API endpoints, issue tokens or register worker requests. Imported Worker code must not be handed a trusted host adapter.

### Scope model (manifest v2)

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

### Declarative achievement metadata

A reviewed activity manifest may include `achievements` (1–100 unique stable IDs). In the author configuration declare `achievements: [{id:'first-run',progress:{kind:'counter',target:1},icon:'assets/first-run.webp'}]`. Each locale file must include exactly those IDs in its `achievements` object, with `title` and `description` strings. Declare `achievements:definitions:create:activity` and its justification. Title ≤120 / description ≤1000, plain already-trimmed strings or localized maps with English fallback. Counter targets are safe positive integers; threshold targets finite positive numbers. Icons are optional inert relative PNG/JPG/JPEG/WEBP paths ≤240 characters and ≤8 components; host checks the exact reviewed inventory and content type. If the admitted package format does not support inert assets, omit the icon for the platform default. No external URL, SVG, traversal, or executable asset.

The host binds every definition to the stable activity/achievement ID and verifies existing progression rule kind/target when accepting new repository versions. Only the reviewed version may update title, description or icon for existing holders; progress and awards may not be reset by a metadata update or removal/reintroduction of a definition. There is no edit, archive, or delete SDK operation.


### Reviewed raster image view nodes (0.9.0 candidate)

The Worker protocol still does **not** contain network requests. A developer
may declare exact HTTPS raster image URLs under `network.images` and use the
same explicit image-only policy to construct a declarative image node:

```ts
import activityWorker from '@sharpichka/sdk/activity-worker';
const imagePolicy = { images: ['https://cdn.example.org/picture.png'] };
const view = activityWorker.view('stack', imagePolicy)
  .addImage(imagePolicy.images[0]!, 'Illustration')
  .build();
// pass imagePolicy into createApp options too
```

The host must independently pass the *reviewed and consented* exact image list
to `createViewSession(context, imagePolicy)`. The SDK does not pass image bytes,
credentials or permission tokens to a Worker. Without that explicit policy,
every image is denied. Extra HTTP/media/panel permissions are rejected rather
than inherited. A worker controls only declarative URL/alt nodes; the trusted
host mediates raster retrieval, uses opaque local Blob URLs, and removes all
images on revocation. A developer-supplied policy is only local validation, not
an authorization grant. Guest network, HTML/SVG, arbitrary HTTP and media are
not admitted by this candidate.

## Reviewed achievement reads in a hosted worker

Use `app.achievements.getDefinition(id)`, `listDefinitions(limit = 3, cursor = null)`
or `getState(id)` inside an initialized `activityWorker.createApp`. Definitions
return `{definition,revision}`; the list returns `{items,nextCursor}`; state is
`{progress,unlocked,unlockedAt}`. Use `nextCursor` for the next page, at most
three definitions per request. A manifest requests
`achievements:definitions:read:activity` and/or `achievements:progress:read:self`,
but review plus the currently authorized host lease decides whether each operation
is available. A guest receives no self-progress grant; admin preview does not
implicitly grant reads. Catch rejected requests and display unavailable rather
than manufacturing a local durable state. The API never accepts another subject,
activity, bearer token, or grant from the worker. No writes, unlocks, HTTP URLs or
arbitrary API methods are supported. Host authorization and persistence remain
outside the SDK; this protocol is not itself a security boundary.

