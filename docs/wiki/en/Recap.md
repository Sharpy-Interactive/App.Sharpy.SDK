# Annual recap

Import the subpath, not the SDK root:

```ts
import recap, { type RecapReadResult } from '@sharpichka/sdk/recap';
```

This candidate defines a bounded account-private projection and a trusted
in-process binding. It does not collect playback events, read the native
platform API, authorize an activity, install a Worker capability, or grant
any permission. The trusted host owns storage, consent, session lifetime,
season policy, and every operation's authorization.

## Scopes

| Scope | Purpose |
| --- | --- |
| `music:recap:own:read` | Current authenticated account's aggregate annual listening statistics. |
| `music:recap:own:playlist:create` | Explicit creation of an own, private top-tracks playlist. |
| `music:recap:own:share:prepare` | Explicit preparation of the user's own recap card; no automatic publication. |

All are account-only, sensitive activity scopes. The manifest parser requires
a bounded developer justification for each declaration. A declaration is
not permission, and does not make the capability available to an activity.
A guest launch never receives these scopes.

## Trusted host binding

```ts
const client = recap.bind({
  getCurrentSeason: readReviewedAnnualAggregateForCurrentSession,
  createTopTracksPlaylist: createPrivatePlaylistForCurrentSession,
  prepareShareCard: prepareLocalCardForCurrentSession,
}, checkCurrentSessionScope, 2027);

const result: RecapReadResult = await client.getCurrentSeason();
```

The three handler names and scope gate shown above stand for trusted host
implementations: they must validate the currently verified principal, the
exact admitted activity and lease, consent and permissions on each
invocation, and again at mutation commit. The year is trusted host
configuration, not a worker input. No handler can select another user
or send arbitrary data to a destination. All client methods take zero
arguments. Omitting the action handlers makes the client read-only.
The local gate is checked before and after awaiting host work; both read
and corresponding write/prepare scopes are needed for optional actions,
and the projected affordances are intersected with the actual gate.

Explicit actions must be initiated by the user. The host derives the
playlist from its own aggregate, uses private visibility and per-account,
per-season idempotency. Share preparation presents a local card; it does
not imply publishing, uploading, or contacting any external service.

## Aggregate

`recap.season(2027)` returns the exact UTC November release window, a
half-open reporting period of the previous 12 completed months, and the
ordered month keys. `recap.parseProjection(raw, expectedYear)` returns
a validated immutable DTO or null if the payload is invalid.

The DTO distinguishes unavailable status, measured zero, and incomplete
coverage. It contains bounded top-five track and artist rankings (title,
artist/name, count), recorded play count, listened milliseconds or null,
ordered monthly coverage/count/time, and optional verified genre/discovery
metadata. Missing months contain null counts and time rather than
fictional zeros. No account ID, raw history, media URL, credentials or
requester information may cross this boundary.

The platform must define and measure genuine listening time; track length
or playback seek position is not listening time. No unsupported history
backfill or guessed minutes.

## Worker compatibility

No new hosted-worker-v1 messages are emitted by this module. A host-admitted
future worker bridge must implement its own exact bounded protocol and
revocation/freshness checks using these typed projections and scopes.
The existing activity worker and achievement interfaces remain unchanged.
Do not add a scope to a deployed package until platform support is reviewed.

## Hosted activity worker (read-only candidate)

`app.recap.getCurrentSeason()` sends exactly the self-only Recap read request
inside the reviewed hosted worker protocol. It takes no account, owner, year,
track or URL. It accepts only a bounded immutable aggregate for the current
November UTC season (otherwise a bare unavailable result). A pending read is
cancelled when the app closes; malformed, stale or mismatched replies close
the worker. There is one in-flight read and at most twelve per worker lifetime.
Playlist and share methods are intentionally absent from this worker surface;
both affordances must be false unless a separate reviewed transport exists.

The trusted host uses `parseActivityRecapRequest` and
`respondToActivityRecapRequest` only with an independently verified lease,
reviewed exact artifact, active account and consent, and the specific
`music:recap:own:read` scope. The SDK dispatcher rechecks its injected
authorization before and after the aggregate read; it is not itself a
permission system. A declared scope, successful build, or private repository
does not grant the capability. Host integration and production activation are
not included in this SDK candidate.
