# Getting started

[← Documentation home](Home.md) · [Русский](../ru/Getting-started.md)

## 1. Select the integration

- **Activities** — prepare manifest metadata for a site activity.
- **Console** — work with bounded script capabilities and current event hooks.
- **Panels** — render a reviewed Worker panel from typed nodes.
- **Bot** — report external bot assignments, presence and diagnostics from Node.
- **Tricks** — send local diagnostic game telemetry from a trusted paired desktop.
- **Permissions / Queue / Player** — reusable typed host bindings and pure role policies.

The SDK has no runtime dependencies. It does not grant authorization or install integrations.

## 2. Install from a template

If you want a ready-made starter, use one of the public GitHub templates:

| Template | Entry point |
| --- | --- |
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `sharpy.bot` in Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `sharpy.activities` for validated metadata |

Open the template on GitHub, choose **Use this template → Create a new repository**, select your destination and name, then clone your new repository. A fork also works if you want to track template updates. Read the generated project's README, run its install/build/test commands and keep its SDK dependency pinned to an exact version. Both templates pin an exact SDK version in their committed lockfiles. For manifest v2 and scoped achievements, install version 0.6.0 explicitly. A template is a development example, not a bypass of Sharpy review or a guarantee of production activation.

## 3. Install in your own repository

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

## 4. Import the namespace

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

The **actual hosted Console runtime** injects its own scoped `sharpy` object, not the SDK developer-tooling namespace. See [Console](Console.md).

## 5. Verify before review

`npm test` compiles the library and exercises its entry points. Refer to [examples](../../../examples/) for TypeScript call sites. Run your own tests against synthetic data before submitting a reviewed package. Never use a personal access token or real account data in a fixture.

The source manifest `SOURCE.json` records SHA-256 of tracked SDK sources at a compatible Core revision. It is for the host's immutable import group, not a way to give a local package privileges.
