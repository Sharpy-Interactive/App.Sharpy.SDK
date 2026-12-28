# Getting started / Быстрый старт

[Wiki home](Home.md) · [Русский](#русский)

## English

### Requirements and installation

- Node.js ≥22.
- TypeScript 5.9.3 for local compilation.
- A Git checkout of this repository, at the reviewed revision appropriate for your host.
- No credentials for local builds or metadata validation.

Clone and build:

```sh
git clone https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git
cd App.Sharpy.SDK
npm install
npm test
```

The build produces ES modules and type declarations in `dist/`. The dependency is development-only; the compiled SDK has no runtime dependencies. The source package is npm-private to prevent accidental registry publication. If you are developing a separate repository, add a local file dependency to your reviewed checkout (after building):

```sh
npm install ../App.Sharpy.SDK
```

Use a bundler that supports ESM package exports. Do not copy the checkout wholesale into a browser bundle. Import just the module you need.

### First imports

```ts
import { Sharpy } from '@sharpichka/sdk';
console.log(Sharpy.version); // manifest protocol version
console.log(Sharpy.console.getHookNames());
console.log(Sharpy.activities.getManifestPath());
```

Independent browser-safe imports:

```ts
import { Activities } from '@sharpichka/sdk/activities';
import { Console } from '@sharpichka/sdk/console';
import { Panels } from '@sharpichka/sdk/panels';
```

Node-only imports:

```ts
import { SharpyBot } from '@sharpichka/sdk/bot';
import { SharpyTricks } from '@sharpichka/sdk/tricks';
```

These latter exports are intentionally unavailable to normal browser bundlers. They require trusted Node processes and their own separately issued credentials. They are never exposed via the browser `Sharpy` namespace.

### Local tests

`npm test` compiles the library and exercises its entry points. Refer to [examples](../../examples/) for TypeScript call sites. Run your own tests against synthetic data before submitting a reviewed package. Never use a personal access token or real account data in a fixture.

The source manifest `SOURCE.json` records SHA-256 of tracked SDK sources at a compatible Core revision. It is for the host's immutable import group, not a way to give a local package privileges.

## Русский

### Установка

Установите Node.js 22 или новее. TypeScript 5.9.3 используется для сборки. Клонируйте репозиторий на нужной проверенной ревизии и выполните:

```sh
git clone https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git
cd App.Sharpy.SDK
npm install
npm test
```

В папке `dist/` появятся ESM-модули и декларации типов. Runtime-зависимостей нет. Пакет остаётся помеченным как npm-private, чтобы случайно не опубликовать его в реестре. Для локального проекта можно подключить собранный checkout через `npm install ../App.Sharpy.SDK`.

### Использование

Основной импорт `Sharpy` содержит только браузерные сервисы: `activities`, `console`, `panels`. У каждого есть отдельная точка входа для небольшого бандла. `SharpyBot` и `SharpyTricks` импортируются только из Node-специфичных подпутей; не передавайте им данные из браузера.

Проверяйте обработку ошибок, фильтрацию данных, обновление интерфейса, отключение активности и невозможность получить лишние разрешения. Используйте синтетические данные. Проверка SDK не заменяет проверку на реальном хосте Sharpy, в проверенном браузере или локальном игровом приложении.
