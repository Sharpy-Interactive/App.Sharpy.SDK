# Changelog

## 0.12.0 (Recap candidate; not published)

- Add current-account annual recap DTO and separately reviewed read/playlist/share preparation capabilities via `@sharpichka/sdk/recap`. Strict period, coverage, rank and time checks, data-only bounded output, no account selector or automatic publication. Trusted in-process bindings only; no worker transport or host scope activation.

## 0.11.0 (release candidate; not published)

- Add provider-neutral lyrics lookup/matching, manual-search/edit contracts and opt-in documented LRCLIB and Boidu cache-only adapters as `@sharpichka/sdk/lyrics`. Authorization and licensed provider configuration remain host responsibilities; no provider activated by import.

- Add portable panel package metadata parsing as `@sharpichka/sdk/panel-package`; validate bounded declarative package shape without private admission, digest verification, ownership or authorization.

- Add bounded reviewed achievement-definition and current-viewer state reads to the hosted activity worker SDK. No worker credentials, arbitrary targets, network or achievement writes. Requires corresponding reviewed host support.

## 0.10.0

- Add a read-only, host-bound Premium boolean capability with explicit `premium:own:read` authorization. No subscription calculations, account lookup, billing data, platform grants or routes.

## 0.9.0

- Breaking authoring change: `activities.define(config)` replaces the fluent manifest builder. Import four strict `locales/{en,ru,uk,be}.json` files, use JavaScript Date values for seasonal availability, and author `worker/activity.ts` at the fixed generated `dist/worker/activity.js` entrypoint. Reviewed v2 JSON remains compatible; no runtime loader is added.

- Add independently bound messages, blog and notifications modules with explicit per-operation permission gates, bounded immutable DTOs and separate public/owner/membership projections.
- Hosted Console scripts use one immutable, scoped ambient `sharpy` object instead of virtual module imports. Independent npm apps retain default subpath imports.
- Add an explicit reviewed raster-image allowlist to the activity worker view protocol. The host supplies admission, consent, proxy and bytes; the worker has no direct network access.
- Verify exact source inventory and published SDK import paths.

## 0.8.0

- Add strict profile panel projections and independent public/owner capability declarations for achievement, card, activity-result and statistics display, with bounded validated data only.

- Add `activity-operations` typed trusted host-bound namespace and exact operation-handler allowlists, independent of global platform API or worker transport.

- Add `activity-overlay` pure data protocol for reviewed semantic anchor names, bounded cosmetic effects and advisory quantized gestures; no worker authority or DOM access.

- Add reusable host-side activity view sessions for the exact v1 worker protocol, strict receive-state validation and latest-render button routing.

- Add typed TS/JS rule bindings against reviewed declarative JSON achievement definitions, exact coverage checks, and immutable bounded progress proposals.
- Preserve the v2 reviewed manifest contract and scoped host authorization; no arbitrary remote rule execution, new grants, or worker authority.

## 0.7.0

- Breaking: replace root and Node aggregate imports and named service aliases with independent default subpath imports.
- Add independent activity-worker and shared type subpaths; preserve Node-only bot/tricks exports.
- Console tooling exposes exact virtual module bindings and ambient default-import declarations, without global SDK values.
- Keep existing protocol version, trusted host authorization and wire contracts intact.

## 0.6.0

- Require activity manifest schema 2 with explicit guest/account launch scopes, sensitive-scope justifications and effective guest capability filtering. Historical reviewed v1 is read-only metadata compatibility.
- Add canonical granular achievement scopes and a typed server-bound definition/progress/award facade, reviewed repository metadata revisions and operation idempotency contracts, opaque subject authorization and server receipt requirements.
- No new worker command grants identity, network or achievement capabilities; all authorization and persistence remain host-owned.

## 0.5.0

- Add independent hosted activity worker v1 adapter, declarative bounded render tree, exact host messages and immutable package runtime marker.
- Make public activity availability generic; host owns reserved IDs and admission.
- Preserve legacy manifest serialization and harden checked array narrowing in the shared network parser.

## 0.4.0

- Add independent generic Achievements SDK, immutable metadata catalog, counter/threshold builder, read-only clients and explicit trusted host adapters.
- Add optional reviewed Activities network allowlist declaration using the Panels parser, with backwards-compatible v1 serialization.
- Keep authorization, state persistence and idempotent achievement grants in the host.

## 0.3.0

- Add bounded, host-configured in-memory cooldowns, unique-voter polls, sliding-window rate limits, timer scheduler and serialized deadline scheduler in `sharpy.state`.
- Add generic request-bound permission method/accessor guards, inherited class constraints, imperative checks and immutable rule builders; no bundled platform grants.
- Host policies remain outside the SDK; no implicit network, credentials, timers or platform grants.

## 0.2.0

- Add generic `permissions` policy engine, scoped matching and role binding.
- Add typed queue and player host adapters and browser/Node namespace exports.
- Preserve the existing five integration namespaces and protocol version 1.
- Document host trust boundaries, API signatures and examples in EN and RU.

## 0.1.0

Initial public npm release of Activities, Console, Panels, Bot and Tricks namespaces.
