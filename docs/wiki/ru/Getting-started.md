# Быстрый старт

[← Главная документации](Home.md) · [English](../en/Getting-started.md)

## 1. Выберите интеграцию

- **Activities** — подготовка метаданных манифеста активности сайта.
- **Console** — ограниченные возможности сценариев и хуки текущих событий.
- **Panels** — отображение проверенной Worker-панели из типизированных узлов.
- **Bot** — отчёт о назначениях, присутствии и диагностике внешнего бота из Node.
- **Tricks** — локальная диагностическая игровая телеметрия доверенного сопряжённого приложения.

SDK не имеет runtime-зависимостей, не выдаёт авторизацию и не устанавливает интеграции самостоятельно.

## 2. Установка из шаблона

Готовые стартовые проекты:

| Шаблон | Точка входа |
| --- | --- |
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `botSdk` в Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `activities` для проверяемых метаданных |

Откройте шаблон на GitHub, выберите **Use this template → Create a new repository**, укажите владельца и имя, затем клонируйте свой новый репозиторий. Если хотите отслеживать обновления шаблона, можно сделать fork. Прочитайте README созданного проекта, выполните команды установки, сборки и тестирования. Сохраняйте привязку SDK к точной версии. Оба шаблона фиксируют точную версию SDK в lockfile. Для текущего контракта SDK используйте указанную ниже точную версию; шаблоны имеют собственные проверенные lock-файлы. Шаблон — пример разработки, а не обход модерации Sharpy или гарантия активации в production.

## 3. Установка в свой репозиторий

Требуется Node.js ≥22; для разработки SDK используется TypeScript 5.9.3. Публичный [npm-пакет](https://www.npmjs.com/package/@sharpichka/sdk) под лицензией MIT содержит готовые ESM-модули и декларации типов. Установите проверенную точную версию:

**Кандидат 0.11.0:** установка из реестра доступна только после публикации. До неё используйте проверенный Git-коммит или локальный пакет; в npm остаётся 0.10.0.

```sh
npm install --save-exact @sharpichka/sdk@0.11.0
```

Коммитьте lockfile, а на чистом checkout выполняйте `npm ci`. Архив из реестра не содержит зависимостей времени исполнения и не требует install-скрипта. Для работы с исходниками также доступна проверенная Git-зависимость с точным коммитом; при установке SDK соберётся через prepare-скрипт. Ссылка на изменяемую ветку не обеспечивает воспроизводимость.

```sh
SDK_COMMIT="replace-with-reviewed-commit-sha"
npm install --save-exact "git+https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git#$SDK_COMMIT"
```

Указывайте точный проверенный коммит; для опубликованной версии используйте npm.

Для работы над самим SDK:

```sh
git clone https://github.com/Sharpy-Interactive/App.Sharpy.SDK.git
cd App.Sharpy.SDK
npm ci
npm test
```

Сборка создаёт ESM-модули и декларации типов в `dist/`. Зависимость нужна только для разработки; у скомпилированного SDK нет runtime-зависимостей. В отдельном локальном проекте можно подключить собранный checkout через `npm install ../App.Sharpy.SDK`.

## 4. Импортируйте нужный модуль

У каждого сервиса есть отдельный default-экспорт ESM. Корневого агрегатора и агрегатора Node больше нет.

```ts
import activities from '@sharpichka/sdk/activities';
import panels from '@sharpichka/sdk/panels';
import consoleSdk from '@sharpichka/sdk/console';

const view = panels.newStack().addText('Привет');
console.log(consoleSdk.getHookNames());
console.log(activities.getManifestPath());
```

Остальные безопасные для браузера модули: permissions, queue, player, state, achievements, activity-worker, activity-overlay, activity-operations и panel-package (именованные экспорты). Общие типы импортируйте из `@sharpichka/sdk/types`. Bot и Tricks доступны только в Node:

```ts
import botSdk from '@sharpichka/sdk/bot';
import tricksSdk from '@sharpichka/sdk/tricks';
```

Не помещайте секреты в веб-приложения. Встроенная Консоль разрешает конечный список виртуальных default-импортов, а не произвольные пакеты. См. [Console](Console.md).

## 5. Проверка перед модерацией

`npm test` компилирует библиотеку и проверяет публичные точки входа. Смотрите [примеры](../../../examples/) TypeScript. Выполните свои проверки на синтетических данных до отправки пакета на модерацию. Не используйте личный токен доступа или реальные данные аккаунта в тестовых фикстурах.

Файл `SOURCE.json` содержит SHA-256 отслеживаемых исходников SDK и совместимую Core-ревизию. Он предназначен для неизменяемой группы импорта хоста, а не выдачи локальному пакету полномочий.
