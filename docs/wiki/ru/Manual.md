# Руководство разработчика Sharpy SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN) · [GitHub](https://github.com/Sharpy-Interactive/App.Sharpy.SDK)

## Содержание

1. [Быстрый старт](#1-быстрый-старт)
2. [Activities SDK](#2-activities-sdk)
3. [Console SDK](#3-console-sdk)
4. [Panels SDK](#4-panels-sdk)
5. [Bot SDK](#5-bot-sdk)
6. [Tricks SDK](#6-tricks-sdk)
7. [Безопасность, границы возможностей и модерация](#7-безопасность-границы-возможностей-и-модерация)
8. [Справочник публичного API](#8-справочник-публичного-api)
9. [Диагностика и миграция](#9-диагностика-и-миграция)
10. [Механизмы разрешений, очереди и плеера](#механизмы-разрешений-очереди-и-плеера)

## 1. Быстрый старт

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#1-getting-started) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Getting-started.md)

### 1. Выберите интеграцию

- **Activities** — подготовка метаданных манифеста активности сайта.
- **Console** — ограниченные возможности сценариев и хуки текущих событий.
- **Panels** — отображение проверенной Worker-панели из типизированных узлов.
- **Bot** — отчёт о назначениях, присутствии и диагностике внешнего бота из Node.
- **Tricks** — локальная диагностическая игровая телеметрия доверенного сопряжённого приложения.

SDK не имеет runtime-зависимостей, не выдаёт авторизацию и не устанавливает интеграции самостоятельно.

### 2. Установка из шаблона

Готовые стартовые проекты:

| Шаблон | Точка входа |
| --- | --- |
| [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) | `sharpy.bot` в Node |
| [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) | `sharpy.activities` для проверяемых метаданных |

Откройте шаблон на GitHub, выберите **Use this template → Create a new repository**, укажите владельца и имя, затем клонируйте свой новый репозиторий. Если хотите отслеживать обновления шаблона, можно сделать fork. Прочитайте README созданного проекта, выполните команды установки, сборки и тестирования. Сохраняйте привязку SDK к точной версии. Оба шаблона фиксируют точную версию SDK в lockfile. Для манифеста v2 и скоупов достижений установите 0.6.0 явно. Шаблон — пример разработки, а не обход модерации Sharpy или гарантия активации в production.

### 3. Установка в свой репозиторий

Требуется Node.js ≥22; для разработки SDK используется TypeScript 5.9.3. Публичный [npm-пакет](https://www.npmjs.com/package/@sharpichka/sdk) под лицензией MIT содержит готовые ESM-модули и декларации типов. Установите проверенную точную версию:

```sh
npm install --save-exact @sharpichka/sdk@0.6.0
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

### 4. Импорт пространства имён

Корневой браузерный импорт:

```ts
import { sharpy } from '@sharpichka/sdk';

console.log(sharpy.version); // версия протокола
console.log(sharpy.runtime.getHookNames());
console.log(sharpy.activities.getManifestPath());
```

Если нужен один сервис, используйте отдельную точку входа, пригодную для tree-shaking:

```ts
import { sharpy } from '@sharpichka/sdk/panels';
const view = sharpy.panels.newStack().addText('Привет');
```

Другие безопасные для браузера точки: `@sharpichka/sdk/activities` и `@sharpichka/sdk/console`, предоставляющие `sharpy.activities` и `sharpy.runtime`.

Импорт только для Node:

```ts
import { sharpy } from '@sharpichka/sdk/node';
// sharpy.bot.connect(...), sharpy.tricks.connect(...)
```

Для одного Node-сервиса используйте `@sharpichka/sdk/bot` или `@sharpichka/sdk/tricks`. Обычные браузерные сборщики не разрешают эти экспорты. Не помещайте секреты в веб-приложения.

**Реальный хост Console** предоставляет собственный ограниченный объект `sharpy`, а не пространство служебных инструментов SDK. См. [Console](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Console.md).

### 5. Проверка перед модерацией

`npm test` компилирует библиотеку и проверяет публичные точки входа. Смотрите [примеры](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/tree/main/examples) TypeScript. Выполните свои проверки на синтетических данных до отправки пакета на модерацию. Не используйте личный токен доступа или реальные данные аккаунта в тестовых фикстурах.

Файл `SOURCE.json` содержит SHA-256 отслеживаемых исходников SDK и совместимую Core-ревизию. Он предназначен для неизменяемой группы импорта хоста, а не выдачи локальному пакету полномочий.

## 2. Activities SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#2-activities-sdk) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Activities.md)

Активности — интерактивные интерфейсы, открываемые хостом активностей сайта. SDK строит и проверяет метаданные. Он не активирует импортированный пакет и не выполняет Git-исходники.

### Создание и просмотр активности

```ts
import { sharpy } from '@sharpichka/sdk/activities';

const activity = sharpy.activities.newActivity('winter-puzzle')
  .setName({ ru: 'Зима', en: 'Winter', uk: 'Зима', be: 'Зіма' })
  .setDescription({ ru: 'Пазл', en: 'Puzzle', uk: 'Пазл', be: 'Пазл' })
  .setEntrypoint('dist/activity.js')
  .setViews(['overview', 'game'])
  .setImmersiveViews(['game'])
  .setScopes(['activity:launch:account'])
  .setPermanent()
  .build();

console.log(activity.getId(), activity.getName('ru'));
const json = JSON.stringify(activity, null, 2);
```

Для сезонной доступности используйте `setSeasonal(startsAt, endsAt)` с полуоткрытым интервалом UTC: начало включено, конец исключён. `isAvailable(account, now?)` определяет локальную доступность, но не права доступа.

`sharpy.activities.openManifest(input)` проверяет данные или выбрасывает `invalid_activity_manifest`. `tryOpenManifest(input)` возвращает null для неверного манифеста и удобен в формах. `activity.toJSON()` возвращает независимую копию: её изменение не влияет на Activity.

### Манифест v2

| Поле | Ограничения |
| --- | --- |
| `schemaVersion` | Числовой литерал 2 |
| `sdkVersion` | Строковый литерал "1" |
| `id` | ASCII slug в нижнем регистре, начинается с буквы, 1–64 символа; `all` и `sbr` зарезервированы |
| `name` | Четыре непустые строки ru/en/uk/be, до 100 символов каждая |
| `description` | Те же четыре локали, до 1000 символов каждая |
| `entrypoint` | Относительный путь JS/ESM до 240 символов и 8 компонентов, окончание .js/.mjs; без URL, выхода из каталога, escapes и query |
| `views` | 1–32 уникальных идентификатора, `overview` обязателен |
| `immersiveViews` | Необязательное уникальное подмножество `views` |
| `scopes` | Уникальные ActivityScope, один или оба режима запуска; личные права требуют запуска с аккаунтом |
| `scopeJustifications` | Точная карта запрошенных чувствительных скоупов и пояснений (обычный непустой текст без внешних пробелов ≤500 символов); без чувствительных прав поле отсутствует |
| `achievements` | Необязательные 1–100 уникальных проверяемых определений; требуется `achievements:definitions:create:activity` |
| `availability` | `{kind:'permanent'}` или `{kind:'seasonal',startsAt,endsAt}` с реальными каноническими UTC-датами и началом раньше конца |

Разрешены только точные ключи; дополнительных исполняемых настроек нет. Не помещайте секреты в пути, строки или манифест. Управляющие и переопределяющие направление текста символы отклоняются. Поместите [пример манифеста](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/examples/sharpy.activity.json) в корень репозитория как `sharpy.activity.json`.

### Шаблон и жизненный цикл импорта

1. Создайте проект из [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) через **Use this template**, следуйте его README и выполните сборку в доверенном окружении разработки. Не полагайтесь на выполнение произвольных Git-скриптов сборки на хосте.
2. Закоммитьте манифест и подготовленные файлы. Укажите точную неизменяемую ревизию.
3. В процессе администратора/импорта Sharpy метаданные и идентичность источника проверяются до рассмотрения активности на модерации.
4. Черновик или импортированная запись не является публичной активацией. Исполнять импортированный код вправе только хост с принудительной изоляцией и проверенными разрешениями.
5. Текущий импорт ограничен метаданными и разрешёнными репозиториями организации. Персональный fork — рабочая область разработки, а не автоматически допустимый источник импорта.
6. Steel Ball Run остаётся доверенной встроенной активностью. Идентификатор, состояние, deep links и права не заменяются сторонним манифестом. Пользовательская активность не может использовать зарезервированный ID.

Разработчики доверенных встроенных модулей могут изучить тип `NativeActivityViewProps`. Он отражает контракт доверенного хоста, а не внешний интерфейс для получения данных аккаунта.

## 3. Console SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#3-console-sdk) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Console.md)

Console — среда низкокодовых сценариев Sharpy. SDK предоставляет типы существующих контекстных возможностей и абстракцию локального тестирования. Он не выдаёт удалённый доступ и не выполняет исходники на сервере.

### 1. Инструменты разработчика и исполняемый сценарий

Для инструментов редактора и локальных тестов импортируйте сервис runtime:

```ts
import { sharpy } from '@sharpichka/sdk/console';

const testable = sharpy.runtime.newScript(ctx => {
  if (ctx.event?.name === 'onTrackStart' && ctx.track) ctx.bot?.log(ctx.track.title);
});
testable.run({ params: {} }); // автономно, без сети и авторизации пользователя
```

`ConsoleScript<R>` возвращает ровно результат переданной функции. Используйте заглушки объектов возможностей. Для развёрнутых сценариев единственным исполнительным механизмом остаются AST-интерпретатор хоста и его проверенный контекст.

Рабочее пространство имён внедряет совместимый хост. Не импортируйте служебные инструменты SDK внутрь такого сценария. Значения и методы доступны только в нижнем регистре через `sharpy`:

```js
if (sharpy.runtime.event?.name === 'onTrackStart' && sharpy.track) {
  sharpy.bot.log(sharpy.track.title);
}
```

Неограниченных глобальных доменных переменных, дублирующих HTTP/wait-алиасов, сырых сервисов и внутренних полномочий аккаунта в новых декларациях нет.

### 2. Каталог хуков

Метод `sharpy.runtime.getHookNames()` **служебного SDK** возвращает существующие имена:

| Хук | Поля полезных данных |
| --- | --- |
| onChatMessage | username, displayName, message, признаки ролей и теста |
| onTrackRequested | метаданные трека и источник |
| onTrackStart / onTrackEnd | метаданные трека |
| onDonation | provider, username, amount, currency, message, isTest |
| onRewardRedeemed | ID, заголовок, стоимость награды, ввод, username/displayName |
| onPointsRedeem | ID погашения, данные награды, username/displayName |

События выдаёт хост только при соответствующем триггере. Проверяйте отсутствие трека, награды, пользователя, сообщения и события. Не рассматривайте роль предпросмотра как авторизацию реального действия. SDK не предоставляет внутренний проверенный сервером контекст полномочий.

### 3. Слушатели одного запуска

Совместимый хост реализует отдельное пространство слушателей для каждого хука. Регистрируйте обработчик только подходящего текущего события на этапе начальной инициализации:

```js
sharpy.runtime.onTrackStart.addListener(event => {
  sharpy.bot.log(event.data.track.title);
});
```

Обработчик получает полное типизированное событие `{name,time,data}`, а не только payload. Каждый хук предоставляет `addListener(callback)`, `removeListener(callback)` и `hasListener(callback)`. Разрешено не более 32 уникальных интерпретируемых callbacks текущего соответствующего события. После завершения верхнего уровня сценария регистрация закрывается, ожидающие подходящие обработчики выполняются один раз в пределах того же бюджета интерпретатора. Слушатели не сохраняются между запусками, не подписываются на произвольные глобальные события и не работают как фоновые задачи. Наличие деклараций SDK само по себе не подтверждает наличие API в старом развёрнутом хосте.

### 4. Карта ограниченных возможностей

`sharpy.runtime.getSandboxDeclarations()` генерирует типы редактора и единственный типизированный ambient-объект `sharpy`. `getSandboxBindings()` возвращает независимую копию точных путей от исходной возможности к свойству доверенного хоста (26 существующих обёрток, а не изменяемые разрешения). Слушатели хост строит отдельно.

| Назначение | Обёртки, предоставляемые хостом |
| --- | --- |
| Воспроизведение | sharpy.track, sharpy.queue, sharpy.player, sharpy.blacklist, sharpy.sounds |
| Взаимодействия | sharpy.user, sharpy.reward, sharpy.bot, sharpy.chat, sharpy.suggestions |
| Состояние | sharpy.points, sharpy.storage.local, sharpy.cooldown, sharpy.votes |
| Вспомогательные | sharpy.command, sharpy.schedule, sharpy.utils, sharpy.ui, sharpy.perms |
| Runtime | sharpy.runtime.event, message, params, settings, sleep, t |
| Сеть | sharpy.http (существующая ограниченная обёртка хоста) |

Хранилище сохраняет реальные методы и лимиты ключ-значение для приложения; это **не** семантика Chrome storage. Используйте `sharpy.storage.local.get(key)` и прочие задекларированные методы. Не предполагайте асинхронное сохранение данных или доступ к браузерному расширению сверх указанного контракта хоста.

### 5. Лимиты и ошибки

Проверки ролей, квоты, политика HTTP песочницы, лимиты вызовов, расписание, границы аккаунтов и разрешения обеспечиваются хостом. Сценарий может быть отклонён, а возможность недоступна, даже если соответствующий тип существует. Проверяйте наличие данных и обрабатывайте ошибки. Успешная компиляция TypeScript не делает неподдерживаемую задачу исполняемой. Не передавайте сценариям OAuth-токены, внутренние полномочия хоста или произвольные сериализованные команды.

## 4. Panels SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#4-panels-sdk) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Panels.md)

Пакеты Worker-панелей запускаются только в проверенной системе изоляции хоста. Соберите Worker в один classic JavaScript файл. Укажите точные разрешения, сетевой allowlist, хэш исходника и проверенные высоты в метаданных панели. SDK — клиент внутри Worker, а не сама песочница.

### Подключение и рендер

```ts
import { sharpy, type PanelTransport } from '@sharpichka/sdk/panels';

const panel = sharpy.panels.connect(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  onInit(context, app) {
    app.render(sharpy.panels.newStack()
      .addHeading(context.profile?.login ?? 'Гость')
      .addButton('count', 'Посчитать плейлисты'));
  },
  async onPress(id, app) {
    if (id !== 'count') return;
    try {
      const result = await app.getData('playlists:public:count:read');
      app.render(sharpy.panels.newStack().addText(String(result.count)));
    } catch {
      app.render(sharpy.panels.newStack().addText('Недоступно'));
    }
  },
});
```

Смотрите [полный пример Worker](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/examples/panel-worker.ts). `PanelViewBuilder` строится через методы сервиса `newStack()` и `newRow()`, затем цепочку `addHeading(text)`, `addText(text)`, `addButton(id,label,disabled?)`, `addImage(url,alt)`, `addMedia(url,label)` и `addNode(nested)`. `build()` возвращает копию в существующем протоколе. Используйте уникальные ID кнопок и доступные подписи.

Дерево содержит максимум 64 узла, глубину 6, 16 дочерних элементов на группу, суммарно до 8000 текстовых символов, до 1000 символов в тексте и заголовках, до 128 в кнопках и подписях, до 256 в alt изображения. Дополнительные ограничения сериализации и размера хоста могут быть строже. Произвольные HTML, сырые ссылки, узлы скриптов и пользовательские компоненты не входят в протокол.

### Контекст и разрешения

`app.getContext()` содержит проверенный `layoutMode` ('list' или 'grid') и только разрешённые хостом поля. Отсутствующие поля не передаются. `hasDeclaredScope()` проверяет декларацию разработчика, а не текущее серверное разрешение. `sharpy.panels.getScopes()` и `getSensitiveScopes()` помогают локальному инструменту манифеста.

| Scope | Данные |
| --- | --- |
| `profile:public:read` | `context.profile.login` |
| `ui:theme:read` | `context.theme` |
| `ui:locale:read` | `context.locale` |
| `profile:connected-platforms:read` | до четырёх имён публичных платформ |
| `playlists:public:count:read` | количество публичных плейлистов |
| `achievements:showcase:count:read` | число достижений на витрине |
| `cards:showcase:count:read` | число карточек на витрине |
| `blog:posts:public:count:read` | количество публичных постов |
| `blog:posts:public:titles:read` | до пяти заголовков публичных постов |
| `catalog:extensions:public:read` | общее число и до пяти публичных названий/описаний |
| `playlists:owner:count:read` | чувствительное агрегированное количество плейлистов только владельца |
| `blog:drafts:count:read` | чувствительное агрегированное количество черновиков только владельца |

Чувствительные скоупы требуют объяснения разработчика, зачем и где используется информация, одобрения модератора, согласия пользователя на точную версию и контекста владельца. SDK не предоставляет email, токены, личные сообщения, произвольные контакты или содержимое приватных плейлистов. Публичный агрегированный скоуп — не неограниченное OAuth-разрешение.

### Метаданные возможностей

Перед модерацией проверьте часть манифеста, описывающую разрешения, не выдавая прав:

```ts
const checked = sharpy.panels.validateCapabilities({
  permissions: ['profile:public:read'],
  runtime: {
    network: { images: [], media: [], http: [] },
    panelHeights: { list: 360, grid: 560 },
  },
});
```

Проверяются точные имена действующих скоупов, дубликаты и неизвестные поля, канонические HTTPS allowlists, высоты list/grid в диапазоне [200, 720] и обязательные объяснения чувствительных прав. При чувствительных скоупах передавайте `sensitiveRationales` — массив с ровно одним `{scope,reason,where}` на каждое право (непустые reason и where, до 600 символов, без непроверяемых данных). Сеть должна быть пустой. Для обычных прав объяснение не требуется. Возвращаемые локально метаданные не являются полноценным пакетом или авторизацией; модерация, целостность пакета и согласие хоста остаются отдельными этапами.

### Брокер хоста

`app.getData(scope)` отправляет запрос проверенному хосту. ID запроса привязывается к точному скоупу ответа. Ответы с лишними полями или другим скоупом отклоняются. Не более четырёх ожидающих вызовов и 60 попыток за жизненный цикл. Локальный тайм-аут — 10 секунд.

`app.requestHttp(url, method='GET', body?)` допускает только точные канонические HTTPS URL и проверенные методы GET/POST. При POST body, если передано, должно быть JSON-строкой до 16 КиБ. Правильный ответ — `{mime:'application/json'|'text/plain',text:string}` до 512 КиБ. Прямых fetch fallback нет. Runtime с любым чувствительным скоупом не делает сетевых вызовов.

Изображения и медиа используют точные адреса в собственных массивах сети. Хост загружает их через проверенный брокер, без произвольного DOM и сетевых возможностей разработчика.

### Рукопожатие и жизненный цикл

- Доверенная песочница один раз передаёт `init` с ограниченным контекстом. Повторный init или неверный контекст закрывает клиент.
- Рендер передаёт `{kind:'render',view:...}`. Нажатие принимается только для совпадающего ID активной отображённой кнопки.
- Запросы используют `kind:'scope'` или `'request'` и уникальные ID.
- Хост отвечает `kind:'response'`, ID, признаком успеха и ограниченным результатом либо отказом.
- Запоздалые и повторные ответы игнорируются. `close()` отключает callback и отклоняет ожидающие запросы.
- Хост отвечает за отзыв сессии, видимость, продление lease, проверку пакета и завершение Worker. SDK close не является авторитетным отзывом доступа или хостовой операцией безопасности.

## 5. Bot SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#5-bot-sdk) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Bot.md)

Сервис `sharpy.bot` — Node-клиент существующего внешнего коннектора маркетплейса ботов. Он не отправляет сообщения Twitch, не выдаёт себя за пользователя, не создаёт секреты, не обращается к внутреннему Sniffer API и не администрирует каналы. Собственная интеграция бота отвечает за разрешённое подключение к платформе.

### Настройка

1. Создайте проект из [Template.Sharpy.Bot](https://github.com/Sharpy-Interactive/Template.Sharpy.Bot) через **Use this template**, следуйте его README, затем зарегистрируйте внешнего бота штатным процессом Sharpy Marketplace.
2. Храните выданные ID бота и отдельный секрет в серверной конфигурации. Не переиспользуйте OAuth-токен зрителя или внутреннего бота.
3. Используйте проверенную фиксированную версию SDK в доверенном процессе Node.
4. Опрашивайте активные назначения с возвращённым сервером интервалом. Подключайте только одобренные каналы через свой авторизованный API платформы.

```ts
import { sharpy } from '@sharpichka/sdk/bot';

const bot = sharpy.bot.connect({
  botId: process.env.SHARPY_BOT_ID ?? '',
  credential: process.env.SHARPY_BOT_CREDENTIAL ?? '',
});
const assignments = await bot.getAssignments();
const allowed = new Set(assignments.channels.map(item => item.channel));
await bot.updatePresence(joinedChannels.filter(name => allowed.has(name)));
```

Проверяются оба поля параметров подключения. ID содержит 3–50 символов, начинается с латинской буквы в нижнем регистре, допускает lowercase-буквы, цифры и дефис; зарезервированный ID Sniffer использовать нельзя. Формат секрета — `sharpybot_` и 64 lowercase hex-символа; не записывайте его в логи и не раскрывайте. Подключённый BotClient хранит секрет в private-поле и отправляет только фиксированному коннектору Sharpy.

### Методы

| Метод | Результат |
| --- | --- |
| `getId()` | Настроенный ID бота (без секрета) |
| `getEventKinds()` | Допустимые имена телеметрии |
| `getAssignments()` | `{botId,pollAfterMs,channels:[{channel,config}]}` после строгой проверки ответа |
| `reportEvent(event)` | Завершается по проверенному подтверждению, иначе отклоняется |
| `updatePresence(channels)` | Число подтверждённых сервером подключённых каналов |

Типы событий: connected, disconnected, joined, parted, command, streak, message, error, info, heartbeat. Канал обязателен, кроме connected/disconnected/info/error. Имена каналов — 2–25 символов, lowercase-буквы, цифры, underscore. Необязательное detail ограничено 300 символами; не включайте чувствительные данные. Presence — уникальный список до 500 логинов.

Конфигурация назначения включает существующий префикс команды, минимальное число повторений и необязательные minLength, allowSameUser, ignoreMentions, blacklistWords, responseEnabled, customResponse. Рассматривайте конфиг как данные, не как разрешение выполнять текст или обходить политику.

### Обработка ошибок

Фиксированный HTTPS-адрес, без редиректов, cookies и автоматических повторов. HTTP-проблемы возвращаются как `bot_connector_http_STATUS` или `bot_connector_failed`, а не сырые данные поставщика. Ответы назначений и подтверждений строго проверяются и ограничиваются. Обрабатывайте ошибки; убеждайтесь в актуальном одобрении канала. Не переотправляйте многократно событие с неизвестным результатом: предыдущая операция могла уже завершиться.

## 6. Tricks SDK

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#6-tricks-sdk) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Tricks.md)

Node-реализация существующего локального диагностического протокола Universal Game SDK v1. Она не устанавливает игровые плагины и не активирует настоящие игровые или аппаратные эффекты.

### Сопряжение и использование

1. Сопрягите настольное приложение штатным процессом Sharpy Chaos Tricks.
2. Явно включите краткоживущий диагностический приёмник Universal SDK в доверенном настольном приложении.
3. Получите временный конфиг с точными полями `version: 1`, `port` и `token`. Храните локально, не вставляйте в веб-страницу, Git или публичный отчёт.
4. Передайте конфигурацию SDK внутри локального Node-адаптера игры. Адаптер должен определять события через собственный разрешённый API.

```ts
import { sharpy } from '@sharpichka/sdk/tricks';

const tricks = sharpy.tricks.connect(configFromDesktop);
// Когда авторизованный игровой клиент сообщает о начале:
const written = await tricks.reportStarted();
```

`reportStarted()`, `reportEnded()` и `reportAchievement()` отправляют только соответствующее известное событие. `reportEvent(kind)` принимает ровно эти три селектора. Возвращаемый boolean показывает получение HTTP 204 от локального приёмника. Это не подтверждение реального геймплея, расчёта платежа или выполнения физического эффекта.

### Протокол и ограничения

- Фиксированный локальный endpoint на `127.0.0.1` с выданным портом. Удалённый host, изменение пути, редиректы, команды и произвольные payload не поддерживаются.
- Ровно четыре поля запроса: version, возрастающий sequence, event и объект auth с временным токеном. Приёмник отдельно отклоняет просроченные, отозванные и повторные значения.
- Порт 1–65535, токен ровно 64 lowercase hex-символа.
- Максимум одно событие в секунду и 64 попытки клиента (сбой расходует интервал и sequence). Автоматических повторов нет.
- Максимальный жизненный цикл клиента 180 секунд; разрешение приёмника может закончиться раньше.
- Тайм-аут локального HTTP 1,5 секунды, без cookies и браузерного Origin.

`getSupportedEvents()` возвращает три конечных имени; `close()` инвалидирует клиент и очищает его локальный токен. Сопряжённое приложение должно самостоятельно остановить или отозвать свой приёмник. SDK не способен отключать или контролировать игровые процессы, оборудование и команды ОС.

## 7. Безопасность, границы возможностей и модерация

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#7-security-capability-boundaries-and-review) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Security.md)

### Модель безопасности

SDK не является границей безопасности. Его проверки — локальная валидация. Проверенный хост Sharpy, серверная авторизация, изолированные Worker, подписанные или неизменяемые версии пакетов (где применимо), согласие и модерация независимо обеспечивают доступ.

| Граница | Поведение SDK | Ответственность хоста |
| --- | --- | --- |
| Activities | Строгий манифест, без исполнения Git | Проверка неизменяемой ревизии, допуск только проверенного изолированного пакета |
| Console | Типы и конечные имена, локальный тест callbacks | AST-интерпретация, доступ к контексту, авторизация, квоты и обёртки песочницы |
| Panels | Один init, DTO-валидация, конечные scope/network запросы | Изоляция Worker, проверка разрешений, lease сессии/пакета, отзыв и брокер |
| Bot | Отдельный серверный секрет, фиксированные маршруты | Авторизация конкретного бота, активные назначения, ограничения частоты |
| Tricks | Фиксированный локальный приёмник, конечные диагностические события | Сопряжение, локальное согласие, временное разрешение, проверка sequence и срока |

### Модерация пакета активности

Импортированный Git URL или манифест метаданных не является доверенным пакетом. Используйте неизменяемые ссылки на коммит и проверяйте содержимое отдельно от метаданных отображения. Не выполняйте произвольные установочные скрипты репозитория и не импортируйте изменяемые удалённые ресурсы в платформу. Оставляйте интеграцию хоста заблокированной до подтверждения изоляции. Внешняя активность не заменяет зарезервированные ID.

### Панели

Указывайте только точные необходимые права. Публичный контекст не выдаёт секреты и право изучать произвольные аккаунты. Чувствительные агрегированные скоупы требуют обоснования и проверки, явного согласия и runtime-авторизации владельца; это не OAuth credentials. При таком скоупе сеть отключена. Для медиа и HTTP нужны проверенные точные URL и методы. Не добавляйте произвольный живой iframe или скрытый обход исполнения кода.

Проверяйте responsive list/grid, подписи, состояния загрузки и ошибок, закрытие/повторное открытие. Прозрачно объясняйте использование данных и прав. Не собирайте учётные данные через вводящий в заблуждение UI. Не помещайте секреты в подписи профиля или логи. Если браузер не обеспечивает изоляцию, не обходите ограничение хоста.

### Console

Используйте только обёртки хоста через `sharpy`. Не обращайтесь к привилегированным методам напрямую и не пытайтесь покинуть интерпретатор. `getSandboxBindings()` служебного runtime описывает конечную карту для разработчика хоста, а не способ внедрить новые сервисы. Локальный helper не устанавливает серверную идентичность. Роли предпросмотра и реального выполнения должны оставаться разделёнными.

### Боты и игровые адаптеры

Храните отдельные секреты бота и временные игровые токены в доверенных локальных/серверных процессах. Они никогда не принимаются как публичные данные браузера. При подозрении на раскрытие используйте штатные механизмы ротации/отзыва платформы. Не собирайте чужие OAuth-токены. Ограничивайте телеметрию допустимыми типами событий и уместными нечувствительными деталями.

### Сообщения о проблемах

Предпочитайте минимальные воспроизводимые примеры на синтетических данных. Укажите версию SDK, затронутую точку входа, фактическую ошибку и ожидаемое поведение. Не включайте в публичный отчёт реальный токен, cookie, личные платежные данные, приватный URL, сырые production-логи или идентифицирующие данные аккаунта. Чувствительные уязвимости сообщайте через предоставленный владельцем проекта приватный канал.

## 8. Справочник публичного API

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#8-public-api-reference) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Reference.md)

Все публичные точки входа используют пространства имён `sharpy` в нижнем регистре. Старые глобальные пространства имён не поддерживаются; три модуля хоста дополнительно экспортируют именованные фабрики и типы. Типы и внутренние функции анализа не являются альтернативными способами исполнения.

### Браузерный корень

`sharpy` (замороженный объект): `version` (строка протокола), `activities: ActivitiesService`, `runtime: RuntimeService`, `panels: PanelsService`, `permissions`, `queue`, `player`. Независимые безопасные для браузера импорты предоставляют те же сервисы внутри собственного lowercase-объекта `sharpy`. Bot и Tricks имеют отдельные Node-специфичные точки входа или агрегат `@sharpichka/sdk/node`.

### Activities

| Объект | Метод | Результат |
| --- | --- | --- |
| sharpy.activities | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity или null |
| | newActivity(id: string) | ActivityBuilder |
| ActivityBuilder | setName(LocalizedText), setDescription(LocalizedText), setEntrypoint(string) | this |
| | setViews(readonly string[]), setImmersiveViews(readonly string[]) | this |
| | setScopes(scopes), setScopeJustifications(map), clearScopeJustifications(), setAchievements(definitions), clearAchievements(), setPermanent(), setSeasonal(start,end) | this |
| | build() | Activity |
| Activity | getId(), getEntrypoint() | string |
| | getName(locale?), getDescription(locale?) | string |
| | getViews(), getImmersiveViews() | копии readonly string[] |
| | getScopes(), getEffectiveScopes(mode) | readonly ActivityScope[] |
| | getScopeJustifications() | ActivityScopeJustifications |
| | getAchievements() | readonly ActivityAchievementDefinition[] |
| | getAvailability() | копия ActivityAvailability |
| | isAvailable(account, now?) | boolean |
| | toJSON() | копия ActivityManifest |

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale` и `LocalizedText` — типы исходников. Ограничения манифеста и канонической доступности: [Activities](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Activities.md).

### Инструменты Console

| Объект | Метод | Результат |
| --- | --- | --- |
| sharpy.runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (декларации редактора) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Вызов callback — локальный инструмент, а не удалённое исполнение. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack` и доменные интерфейсы типизированы из существующих возможностей. Часть полей необязательна, потому что конкретный триггер может их не предоставлять.

Рабочее пространство `sharpy` сценария и слушатели одного запуска отделены от служебного SDK. См. [карту runtime Console](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Console.md#4-карта-ограниченных-возможностей) для точных путей и типизированной семантики событий.

### Panels

| Объект | Метод | Результат |
| --- | --- | --- |
| sharpy.panels | connect(transport, options) | PanelApp |
| | newStack(), newRow() | PanelViewBuilder |
| | getScopes(), getSensitiveScopes() | readonly массивы scope |
| | validateCapabilities(input) | PanelCapabilityManifest или null (только метаданные) |
| PanelViewBuilder | addHeading(text), addText(text), addButton(id,label,disabled?) | this |
| | addImage(url,alt), addMedia(url,label), addNode(nodeOrBuilder) | this |
| | build() | RuntimeNode |
| PanelApp | getContext() | PanelContext или null |
| | hasDeclaredScope(scope) | boolean (только декларация) |
| | render(nodeOrBuilder) | this |
| | getData<K extends BrokerScope>(scope) | Promise<ScopeResults[K]> |
| | requestHttp(url, method?, body?) | Promise<{mime,text}> |
| | close() | void |

`PanelOptions` объединяет заявленные разрешения, сеть, callbacks init/error/press. Объект приложения передаётся обоим callbacks init и press. `PanelTransport` — явная пара `postMessage/onmessage` Worker. Полный каталог скоупов: [Panels](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Panels.md).

### Bot (только Node)

| Объект/метод | Результат |
| --- | --- |
| sharpy.bot.connect(BotOptions) | BotClient (ID бота и отдельный секрет) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` содержит botId, pollAfterMs и ограниченные записи channel/config. Ошибки ответа и авторизация независимо проверяются сервером.

### Tricks (только Node)

| Объект/метод | Результат |
| --- | --- |
| sharpy.tricks.connect(config, options?) | TricksClient, привязанный к временному локальному конфигу |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Типы конфигурации и событий описаны в [Tricks](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Tricks.md). Boolean означает только принятие локального диагностического события HTTP 204.

## 9. Диагностика и миграция

[English](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/wiki/EN#9-troubleshooting-and-migration) · [Страница в репозитории](https://github.com/Sharpy-Interactive/App.Sharpy.SDK/blob/main/docs/wiki/ru/Troubleshooting.md)

| Симптом/ошибка | Что проверить |
| --- | --- |
| Не разрешается пакет/подпуть | Установите точную npm-версию; используйте NodeNext/package exports. Только установка из исходников или Git требует сборки либо проверенного prepare-скрипта. Bot/Tricks/Node намеренно не браузерные модули. |
| invalid_activity_manifest | Четыре локали, точная схема v1, вид overview, путь entrypoint, реальные UTC-даты и допустимые ID; без исполняемых дополнительных полей. |
| Активность доступна локально, но недоступна на сайте | Статус и модерация хоста, аккаунт, сезон, точная одобренная версия и runtime-возможность. Импортированный черновик не исполняется. |
| Пространство Console недоступно | Убедитесь, что реальный хост поддерживает scoped lowercase sharpy; установка SDK не меняет хост. |
| Слушатель отклонён или не вызывается | Регистрация в подходящем текущем хуке при верхнеуровневой инициализации; без постоянных слушателей, до 32 уникальных обработчиков; хост проверяет бюджет и права. |
| panel_transport_in_use | Передавайте только фактический свободный Worker transport песочницы; не используйте Window и не перезаписывайте существующий listener. |
| invalid_panel_init / invalid_panel_context | Нет протокола хоста, повтор или несовместимость; не генерируйте ложный init в production. |
| panel_not_initialized | Рендер только после onInit; close инвалидирует контекст. |
| invalid_panel_view / panel_view_child_limit | Поддерживаемые узлы, уникальные ID, лимиты текста/глубины/числа, проверенный URL ресурса; без произвольного HTML. |
| validateCapabilities возвращает null | Точные scope, высоты list/grid, канонический allowlist, обязательные обоснования чувствительных прав и отсутствие сети с ними. |
| panel_scope_denied | Скоуп не заявлен, недоступен или не поддерживается; проверьте манифест и согласие. |
| panel_network_denied | Чувствительный скоуп запрещает сеть либо runtime недоступен. |
| panel_request_denied / panel_request_unavailable | Проверьте точный проверенный адрес, метод, JSON body, жизненный цикл и лимиты 4/60. |
| invalid_panel_response / panel_request_timeout | Хост вернул несовместимые или запоздалые данные. Показывайте недоступность, не подставляйте вымышленные значения. |
| panel_closed | Close отклоняет ожидающую асинхронную работу. Открывайте заново только с новым одобренным циклом хоста. |
| panel_callback_failed | Обрабатывайте сбои асинхронных callbacks и не используйте закрытое приложение. |
| invalid_bot_credentials / server_only | Отдельный зарегистрированный секрет бота в доверенном Node-процессе, никогда из браузера. |
| bot_connector_http_401 / 403 | Отказ авторизации бота или назначения канала; используйте штатную регистрацию и проверьте текущие назначения. |
| bot_connector_http_429 | Соблюдайте троттлинг сервера и pollAfterMs. |
| invalid_bot_assignment / invalid_bot_ack | Несовпадение точного протокола; обновите согласованную пару SDK/хост вместо принятия произвольного ответа. |
| invalid_game_preview_config | Временный конфиг, выданный локально сопряжённым приложением, точные version/port/token. |
| unsupported_game_event | Только game.started, game.ended, game.achievement. |
| Tricks возвращает false | Неактивный приёмник, просроченное разрешение, исчерпание частоты/срока, неясная доставка либо отказ. Не повторяйте вслепую. |

### Миграция

Старые прототипы функциональных фабрик, пространство с заглавной буквы и неограниченные глобальные значения Console больше не относятся к публичному API. Wire-контракты хоста не изменились: схема и версия Activities остаются 1, пакеты Panel Worker, обёртки домена Console, маршруты Bot и конверты локальных событий Tricks совместимы.

Для нового кода:

1. Импортируйте lowercase `sharpy` из корня, безопасной браузерной точки входа или Node-only подпути.
2. Стройте данные Activity или представления Panel методами объекта и сериализуйте результат при необходимости.
3. Управляйте явным жизненным циклом панели или игры через `close()`.
4. Получайте данные асинхронно через те же ограниченные методы; не заменяйте своим транспортом/RPC.
5. Обновите рабочие сценарии Console на scoped lowercase свойства: `sharpy.queue.clear()`, `sharpy.storage.local.get(key)`, `sharpy.runtime.event`. Старого `Sharpy.console` и голых глобальных имён нет. Не внедряйте служебное пространство SDK в рабочий сценарий.

### Проверочный список

- Строгая компиляция TypeScript и разрешение публичных точек входа.
- Валидные и невалидные манифесты, UTC-границы, независимые копии, точные локальные декларации возможностей.
- Инициализация Worker, просроченные ответы, незаявленные scope, недопустимая сеть и закрытие с ожидающими запросами.
- Идентичность ответа Bot, список каналов, сбои частоты/ответов; без повторов и утечки секретов.
- Фиксированный loopback Tricks, точный payload, частота/sequence/срок и отсутствие произвольных событий.
- Браузерная сборка не содержит Node-only код или обработку credentials.
- Реальные тесты хоста и провайдера требуют авторизованного окружения и остаются отдельными от SDK-моков.

## Механизмы разрешений, очереди и плеера

Новые модули пакета 0.2.0. Это независимые механизмы, а не удалённые API. Импорт пакета не подключает канал и не выдаёт разрешения платформы.

### Политика разрешений

```ts
import { sharpy } from '@sharpichka/sdk';

const evidence = { author: true, suspended: false }; // доверенный снимок сервера
const sameResource = sharpy.permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const policy = sharpy.permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = sameResource
  ? sharpy.permissions.bindRoles('team', ['author', 'suspended'], evidence)
  : {};
const result = policy.explain('publish', roles, { not: 'team.suspended' });
// { allowed: true, reason: 'granted' }
```

| API | Назначение |
| --- | --- |
| `permissions.create({ roles, grants }, disabled?)` | Типизированные действия и каталог ролей; строка action или action:role через запятую только отключает права |
| `permissions.matchesScope(expected, evidence)` | Сверяет все непустые ожидаемые измерения идентичности с собственными полями доказательства |
| `permissions.bindRoles(group, names, evidence)` | Связывает только явные собственные true-флаги с полными именами ролей |
| `policy.hasRole(role, facts)` | Проверяет известную роль |
| `policy.can(action, facts, rule?)` | Булево решение |
| `policy.explain(action, facts, rule?)` | Стабильный код: granted, unknown_action, disabled, missing_grant, condition_failed |
| `policy.list()` | Новый снимок активных грантов |

Правило — имя роли или непустой объект `{all: [...]}`, `{any: [...]}` либо `{not: rule}`. Неизвестные/некорректные выражения, в том числе под отрицанием, отклоняются. Вычисление ограничено. Дополнительное правило лишь сужает существующее право, но не выдаёт новое. Для отрицания используйте полное проверенное доказательство: отсутствующий флаг считается отсутствующей ролью. Каталоги ролей платформы и серверная авторизация намеренно не входят в пакет.

### Очередь и плеер: типизированные адаптеры хоста

```ts
import { sharpy } from '@sharpichka/sdk';
import type { QueueBackend, PlayerBackend } from '@sharpichka/sdk';

function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  const queue = sharpy.queue.create(resolveQueue);
  const player = sharpy.player.create(resolvePlayer);
  return { queue, player };
}
```

Адаптер выбирается лениво на каждом вызове, чтобы хост мог поддерживать собственный авторизованный контекст.

| Метод очереди | Действие |
| --- | --- |
| `addTrack(query, options?)` | Хост определяет источник, сохраняет заказчика, заказ, владельца/контекст, отмену и документированные опции; обход проверки дубликатов/прав не принимается |
| `addExistingTrack(track, options?)` | Хост добавляет уже найденный трек с заказом и предпочтением проверки дубликатов; окончательное решение остаётся у хоста |
| `playTrack(id)`, `deleteTrack(id)`, `removeTrack(id)` | Работа с конкретным экземпляром трека в очереди |
| `skipRewardTrack()`, `skipTrack({learn}?)` | Запрос пропуска |
| `clearQueue({requireAck}?)`, `checkDuplicate(query)` | Очистка и политика дубликатов хоста |
| `shuffle()`, `playNow(track)` | Запрос операции хоста |

`sharpy.queue.createLocal({read, clear, notify})` предоставляет `length`, `getTracks()`, `clear()`, `removeTrackAt(index)`, `moveTrack(from,to)` только для локального состояния, которым владеет хост. Невалидные позиции игнорируются, снимок сохраняет ссылки на треки, мутации уведомляют подписчиков. Это не сетевой API и не слой хранения.

| Метод плеера | Действие |
| --- | --- |
| `play()`, `pause()`, `toggle()` | Воспроизведение через текущий авторизованный адаптер |
| `deleteFromHistory(id?)`, `clearHistory()` | Операции истории хоста |
| `hasPreviousTrack()`, `previous({force}?)` | Проверка и запрос навигации назад |

Подпути предоставляют именованные экспорты `permissions`, `queue` и `player`; корневой браузерный импорт и агрегат Node включают их в `sharpy`. Встроенная Консоль использует отдельный ограниченный runtime, а не эти фабрики хоста. Не передавайте привилегированный адаптер в чужой скрипт и не доверяйте ролям от клиента. Проверяйте права каждой защищённой операции на сервере; предпросмотр UI не является авторизацией.
