# Sharpy SDK Developer Documentation

[← Choose language](../Home.md) · [Русский](../ru/Home.md)

The SDK provides typed, object-oriented developer interfaces and reusable host mechanisms. It has no runtime dependencies, does not install permissions, and is versioned independently of the platform host.

## Start here

1. [Getting started](Getting-started.md) — environment, installation, first imports, build and test workflow.
2. [Activities SDK](Activities.md) — manifest builder, immutable Git imports, lifecycle and availability.
3. [Console SDK](Console.md) — sandbox types, hook catalog, OOP namespace and offline scripts.
4. [Panels SDK](Panels.md) — reviewed Worker, layout builder, permissions, broker and lifecycle.
5. [Bot SDK](Bot.md) — dedicated server connector, approved assignments, telemetry and errors.
6. [Tricks SDK](Tricks.md) — temporary local pairing and game diagnostics.
7. [Security and review](Security.md) — capabilities, consent, isolation, credential handling.
8. [API reference](Reference.md) — public classes, method signatures and return values.
9. [Troubleshooting and migration](Troubleshooting.md) — errors, test checklist, migration rules.

10. [Permissions, queue and player](Host-bindings.md) — pure permission engine and typed host adapters.

11. [Permission guards and decorators](Permission-guards.md) — request-bound method, accessor and class constraints (0.3.0).

12. [Runtime state](Runtime-state.md) — bounded cooldowns, polls, rate limits and timers.

13. [Achievements SDK](Achievements.md) — generic catalog, read-only and trusted host bindings.

14. [Messages, Blog and Notifications](Social.md) — bounded social host adapters, own-account and public projections.

15. [Lyrics providers](Lyrics.md) — provider selection, authorization, synchronized text and manual search/edit contracts.
16. [Annual recap](Recap.md) — bounded self-only annual listening aggregate, scope gate and explicit optional actions.

## Status and boundaries

Package source candidate 0.11.0 (registry remains 0.10.0 until publication); activity manifest schema 2; transport protocol stays 1. The source repository, wiki and [npm package](https://www.npmjs.com/package/@sharpichka/sdk) are public under MIT. Passing SDK tests does not establish that a specific host capability, game integration or browser isolation mechanism is available in production.

Use [tested examples](../../../examples/) as a starting point. Only the host grants capabilities. Bot and Tricks entry points are Node-only; external activity imports are metadata-only until independently approved execution support exists.
