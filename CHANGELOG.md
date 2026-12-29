# Changelog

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
