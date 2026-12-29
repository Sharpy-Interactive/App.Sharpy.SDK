# Activities SDK

[← Documentation home](Home.md) · [Русский](../ru/Activities.md)

Activities are UI experiences opened by the site activity host. The SDK builds and validates metadata. It does not activate an imported package or execute Git sources.

### Create and inspect an activity

```ts
import { sharpy } from '@sharpichka/sdk/activities';

const activity = sharpy.activities.newActivity('winter-puzzle')
  .setName({ ru: 'Зима', en: 'Winter', uk: 'Зима', be: 'Зіма' })
  .setDescription({ ru: 'Пазл', en: 'Puzzle', uk: 'Пазл', be: 'Пазл' })
  .setEntrypoint('dist/activity.js')
  .setViews(['overview', 'game'])
  .setImmersiveViews(['game'])
  .setRequiresAccount(true)
  .setPermanent()
  .build();

console.log(activity.getId(), activity.getName('en'));
const json = JSON.stringify(activity, null, 2);
```

Use `setSeasonal(startsAt, endsAt)` to specify a half-open interval: start inclusive, end exclusive, UTC only. Use `isAvailable(account, now?)` to decide local eligibility. This is not authorization.

`sharpy.activities.openManifest(input)` validates or throws `invalid_activity_manifest`. `tryOpenManifest(input)` returns null for an invalid manifest and is convenient for forms. `activity.toJSON()` returns a defensive copy; mutating it won't alter the Activity.

### Manifest v1

| Field | Constraints |
| --- | --- |
| `schemaVersion` | Numeric literal 1 |
| `sdkVersion` | String literal "1" |
| `id` | Lowercase ASCII slug, starts with a letter, length 1–64; `all` and `sbr` reserved |
| `name` | Four nonempty strings ru/en/uk/be, ≤100 chars each |
| `description` | Same four locales, ≤1000 chars each |
| `entrypoint` | Relative JS/ESM path, ≤240 chars, ≤8 components, terminal .js/.mjs; no URL, traversal, escapes or query |
| `views` | 1–32 unique IDs, `overview` mandatory |
| `immersiveViews` | Optional unique subset of `views` |
| `requiresAccount` | Boolean |
| `network` | Optional reviewed exact URL allowlist (same as Panels) |
| `availability` | `{kind:'permanent'}` or `{kind:'seasonal',startsAt,endsAt}` with real canonical UTC timestamps and start < end |

Exact keys only, no additional executable settings. No credentials in paths, text or manifest. Control and bidi override characters are rejected. Keep the [manifest example](../../../examples/sharpy.activity.json) at the root of your activity repository as `sharpy.activity.json`.

### Template and import lifecycle

1. Create a repository from [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) using **Use this template**, follow its README and build the developer artifact in a trusted process; do not rely on host execution of arbitrary Git build scripts.
2. Commit the manifest and files. Identify the exact immutable revision.
3. In the Sharpy administration/import workflow, metadata and source identity must be verified before an activity can be considered for review.
4. A draft/imported entry is not public activation. Only a host implementation with enforced isolation and reviewed permissions may run imported code.
5. The current import policy is metadata-only and restricted to permitted organization repositories. A personal fork is a development workspace, not automatically admissible for import.
6. Existing Steel Ball Run is a built-in trusted activity. Its identity, state, deep links and permissions are not replaced by a third-party manifest. A custom entry cannot use its reserved ID.

Native first-party developers may consult the `NativeActivityViewProps` declaration. It represents the trusted host contract, not an external account-identity bridge.

### Network declaration (0.4.0)

`setNetwork({images: ['https://example.com/image.png'], media: [], http: [{url: 'https://example.com/api', methods: ['GET']}]})` declares a proposed allowlist for review; `clearNetwork()` removes it. Omission defaults to deny and is omitted from v1 JSON, so legacy manifests remain unchanged. `getNetwork()` returns a defensive copy, including empty lists when absent. Same exact canonical HTTPS, no credentials/fragments, unique URLs, at most 20 per category and GET/POST only, as Panels. Declaration grants no network access; imported activities remain metadata-only until separately admitted by a reviewed host. Host isolation, content policy, URL validation and broker authorization are mandatory.
