# Panels SDK

[← Documentation home](Home.md) · [Русский](../ru/Panels.md)

Panel Worker packages run only under the host's reviewed isolation mechanism. Bundle your Worker into a classic JavaScript file. Keep the exact declared permissions, network allowlist, source digest, and reviewed panel heights in the panel package metadata. The SDK is a worker-side client, not the sandbox itself.

### Connect and render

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

### Context and scopes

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


### Capability metadata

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

### Host broker

`app.getData(scope)` sends a request to the reviewed host. The request ID is bound to the exact response scope. Responses with extra fields or a different scope fail. Pending broker calls are limited to four and a maximum of 60 attempts in a lifecycle. Local timeout is 10 seconds.

`app.requestHttp(url, method='GET', body?)` only permits exact canonical HTTPS URLs and reviewed GET/POST methods. Body, when present, must be a JSON string ≤16 KiB for POST. Valid response is `{mime:'application/json'|'text/plain',text:string}` bounded to 512 KiB. No direct fetch fallback. A runtime with any sensitive scope cannot make network calls.

Images/media must use exact URLs declared in their own network arrays. The host resolves them through its reviewed broker, not arbitrary developer DOM or network capabilities.

### Handshake and lifecycle

- The trusted sandbox sends one `init` with bounded context. A second init or malformed context closes the client.
- Rendering sends `{kind:'render',view:...}`; a button press is accepted only if it matches an enabled rendered button ID.
- Requests use `kind:'scope'` or `'request'` and unique IDs.
- The host responds with `kind:'response'`, ID, success and bounded result or denial.
- Late or duplicate replies are ignored. `close()` detaches the callback and rejects pending requests.
- The host owns session revocation, visibility policy, lease renewal, package validation and Worker termination. SDK close is not an authoritative revocation or host-side security action.

### Public achievement reads (0.6.0)

`await app.getData('achievements:definitions:read:all', {cursor})` requests a bounded page of public visible published platform achievement definitions, returning `{items:[{id,title,description}],nextCursor:string|null}` (omit options on the first page; at most 50 items). `await app.getData('achievements:progress:read:profile')` returns `{items:[{id,unlockedAt}]}` containing only public profile-selected earned achievements, not the user's full private inventory. Each is a separate reviewed panel scope; neither can be declared in an activity manifest. No user ID, hidden achievement, media URL, private progress or mutation is returned.

### Portable profile panel projections

SDK 0.8 defines bounded view-oriented projections for standalone SDK-only panel Worker packages. A reviewed host may support these scopes; the SDK itself does not install a panel, issue permission, or make an older broker recognize new capabilities.

| Scope | Response |
| --- | --- |
| `achievements:public:read` | `{items: [{id,title,description,ownerPercent}]}`; no role badge, raw image URL, or private ownership |
| `cards:showcase:read` | `{items: [{id,title,issuer,rarity,rating}]}`; no hidden owner inventory |
| `cards:showcase:own:read` | owner-only `{items,visible}` |
| `sbr:leaderboard:read` | `{result: {rank,elapsedMs,medal} \| null}`; only the current profile's public top-ten result |
| `sbr:history:read` | owner-only `{runs: [{runNumber,status,elapsedMs,medal}]}`; no signatures or hidden event state |
| `profile:statistics:read` | selected public aggregate metrics; no private fields |
| `profile:statistics:own:read` | selected owner aggregate metrics only |

All lists have at most 50 entries (metrics at most six). Owner scopes are sensitive and require explicit consent and rationales. No direct network, tokens, arbitrary account IDs, raw database records, or permission bypasses accompany these API contracts. Card title projections must not include restricted content the current viewer cannot see; applications should still render a neutral label for restricted ratings.

A grant-aware host may additionally send `context.grantedScopes`, a duplicate-free subset of the declared scopes. `app.hasGrantedScope(scope)` lets a standalone panel conditionally load optional owner data without requesting it from a public visitor. Missing optional scope is not an entitlement. The host independently verifies each read; the snapshot is not a permanent authorization. An older host that does not supply a grant snapshot returns false from `hasGrantedScope`.

Portable scopes define a read interface, not a complete rich card editor or settings mutation API. Preserve the existing editor until a fully reviewed replacement exists. Existing public panel hosts may decline these scopes until the matching broker and review rules are installed.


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
