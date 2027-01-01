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
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `botSdk` in Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `activities` for validated metadata |

Open the template on GitHub, choose **Use this template → Create a new repository**, select your destination and name, then clone your new repository. A fork also works if you want to track template updates. Read the generated project's README, run its install/build/test commands and keep its SDK dependency pinned to an exact version. Both templates pin an exact SDK version in their committed lockfiles. For the current SDK contract, use the exact version shown below; the templates track their own reviewed lockfiles. A template is a development example, not a bypass of Sharpy review or a guarantee of production activation.

## 3. Install in your own repository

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

## 4. Import only the module you need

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

## 5. Verify before review

`npm test` compiles the library and exercises its entry points. Refer to [examples](../../../examples/) for TypeScript call sites. Run your own tests against synthetic data before submitting a reviewed package. Never use a personal access token or real account data in a fixture.

The source manifest `SOURCE.json` records SHA-256 of tracked SDK sources at a compatible Core revision. It is for the host's immutable import group, not a way to give a local package privileges.
