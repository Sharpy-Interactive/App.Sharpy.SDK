# Activities SDK

[Wiki home](Home.md) · [Русский](#русский)

## English

Activities are UI experiences opened by the site activity host. The SDK builds and validates metadata. It does not activate an imported package or execute Git sources.

### Create and inspect an activity

```ts
import { Activities } from '@sharpichka/sdk/activities';

const activity = Activities.newActivity('winter-puzzle')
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

`Activities.openManifest(input)` validates or throws `invalid_activity_manifest`. `tryOpenManifest(input)` returns null for an invalid manifest and is convenient for forms. `activity.toJSON()` returns a defensive copy; mutating it won't alter the Activity.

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
| `availability` | `{kind:'permanent'}` or `{kind:'seasonal',startsAt,endsAt}` with real canonical UTC timestamps and start < end |

Exact keys only, no additional executable settings. No credentials in paths, text or manifest. Control and bidi override characters are rejected. Keep the [manifest example](../../examples/sharpy.activity.json) at the root of your activity repository as `sharpy.activity.json`.

### Import and host lifecycle

1. Build the developer artifact on a trusted development process; don't rely on host execution of arbitrary Git build scripts.
2. Commit the manifest and files. Identify the exact immutable revision.
3. In the Sharpy administration/import workflow, metadata and source identity must be verified before an activity can be considered for review.
4. A draft/imported entry is not public activation. Only a host implementation with enforced isolation and reviewed permissions may run imported code.
5. Existing Steel Ball Run is a built-in trusted activity. Its identity, state, deep links and permissions are not replaced by a third-party manifest. A custom entry cannot use its reserved ID.

Native first-party developers may consult the `NativeActivityViewProps` declaration. It represents the trusted host contract, not an external account-identity bridge.

## Русский

### Создание активности

Работайте с `Activities.newActivity(id)`: заполните название и описание на четырёх языках, путь к подготовленному JS, список представлений и требования к аккаунту. Методы возвращают строитель, поэтому их удобно объединять в цепочку. `build()` проверяет весь манифест и возвращает объект `Activity`. Его можно сериализовать через `JSON.stringify(activity)`.

Встроенный конструктор по умолчанию требует аккаунт, создаёт представление `overview` и выбирает постоянную доступность. Для сезонности укажите реальные UTC-даты через `setSeasonal()`. Начало включено, конец исключён. `isAvailable()` не заменяет серверную проверку.

### Импорт

Сохраните файл [sharpy.activity.json](../../examples/sharpy.activity.json) в корне Git-репозитория. Все поля и ограничения приведены в таблице выше. Ссылок на удалённые скрипты, команд сборки и секретов в манифесте быть не должно. Используйте точную проверенную ревизию, а не изменяемую ветку.

Импорт метаданных не запускает код. Публикация внешней активности зависит от модерации, возможностей загрузчика и доказанной изоляции на хосте. Steel Ball Run остаётся доверенной встроенной активностью, его идентификатор зарезервирован.
