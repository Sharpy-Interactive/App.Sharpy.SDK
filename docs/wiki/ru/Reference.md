# Справочник публичного API

[← Главная документации](Home.md) · [English](../en/Reference.md)

Независимые подпути экспортируют default-сервис и необходимые именованные типы и примитивы. Корневого агрегата нет. Bot и Tricks доступны только в Node. Общие типы импортируются из `@sharpichka/sdk/types`; Worker активностей — из `@sharpichka/sdk/activity-worker`. Виртуальные модули Console отличаются от npm-подпутей. Все пути ниже имеют префикс `@sharpichka/sdk/`.

## Activities

| Объект | Метод | Результат |
| --- | --- | --- |
| activities | getManifestPath() | string |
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

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale` и `LocalizedText` — типы исходников. Ограничения манифеста и канонической доступности: [Activities](Activities.md).

## Словарь оверлеев активностей (`activity-overlay`)

| Метод | Результат |
| --- | --- |
| `isAnchorId(unknown)` | boolean (только семантическое имя) |
| `parseEffect(unknown)` | ActivityEffectCommand или null |
| `parseGesture(unknown)` | ActivityGesture или null |
| `quantizePoint(x, y)` | ActivityGesturePoint или null (нормализованные доли; 16×16) |

См. [контракт оверлеев и границы доверия](Activities.md#семантический-словарь-оверлеев-080). API для доступа к DOM, транспорту, разрешениям или проверки доверенности событий отсутствует.

## Операции активностей (`activity-operations`)

| Метод | Результат |
| --- | --- |
| `bind<Contracts>(namespace, handlers)` | ActivityOperationsClient<Contracts> |
| `getNamespace()` | string |
| `invoke(operation, input)` | Promise типизированного результата выбранной операции |

См. [доверенные операции активности](Activities.md#доверенные-операции-активности-080). Сервис является локальным белым списком, а не транспортом или публичной исполняемой возможностью.

## Инструменты Console

| Объект | Метод | Результат |
| --- | --- | --- |
| runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (декларации редактора) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Вызов callback — локальный инструмент, а не удалённое исполнение. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack` и доменные интерфейсы типизированы из существующих возможностей. Часть полей необязательна, потому что конкретный триггер может их не предоставлять.

Рабочее пространство `sharpy` сценария и слушатели одного запуска отделены от служебного SDK. См. [карту runtime Console](Console.md#4-карта-ограниченных-возможностей) для точных путей и типизированной семантики событий.

## Panels

| Объект | Метод | Результат |
| --- | --- | --- |
| panels | connect(transport, options) | PanelApp |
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

`PanelOptions` объединяет заявленные разрешения, сеть, callbacks init/error/press. Объект приложения передаётся обоим callbacks init и press. `PanelTransport` — явная пара `postMessage/onmessage` Worker. Полный каталог скоупов: [Panels](Panels.md).

## Bot (только Node)

| Объект/метод | Результат |
| --- | --- |
| botSdk.connect(BotOptions) | BotClient (ID бота и отдельный секрет) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` содержит botId, pollAfterMs и ограниченные записи channel/config. Ошибки ответа и авторизация независимо проверяются сервером.

## Tricks (только Node)

| Объект/метод | Результат |
| --- | --- |
| tricksSdk.connect(config, options?) | TricksClient, привязанный к временному локальному конфигу |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Типы конфигурации и событий описаны в [Tricks](Tricks.md). Boolean означает только принятие локального диагностического события HTTP 204.

## Механизмы разрешений, очереди и плеера

Новые модули пакета 0.2.0. Это независимые механизмы, а не удалённые API. Импорт пакета не подключает канал и не выдаёт разрешения платформы.

### Политика разрешений

```ts
import permissions from '@sharpichka/sdk/permissions';

const evidence = { author: true, suspended: false }; // доверенный снимок сервера
const sameResource = permissions.matchesScope(
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
  { subjectId: 'demo-user', ownerId: 'demo-owner' },
);
const policy = permissions.create({
  roles: ['team.author', 'team.suspended'],
  grants: { publish: ['team.author'] },
});
const roles = sameResource
  ? permissions.bindRoles('team', ['author', 'suspended'], evidence)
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
import queueSdk, { type QueueBackend } from '@sharpichka/sdk/queue';
import playerSdk, { type PlayerBackend } from '@sharpichka/sdk/player';

function bindHost<Track, Requester, Order, Owner>(
  resolveQueue: () => QueueBackend<Track, Requester, Order, Owner>,
  resolvePlayer: () => PlayerBackend,
) {
  const queue = queueSdk.create(resolveQueue);
  const player = playerSdk.create(resolvePlayer);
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

`queueSdk.createLocal({read, clear, notify})` предоставляет `length`, `getTracks()`, `clear()`, `removeTrackAt(index)`, `moveTrack(from,to)` только для локального состояния, которым владеет хост. Невалидные позиции игнорируются, снимок сохраняет ссылки на треки, мутации уведомляют подписчиков. Это не сетевой API и не слой хранения.

| Метод плеера | Действие |
| --- | --- |
| `play()`, `pause()`, `toggle()` | Воспроизведение через текущий авторизованный адаптер |
| `deleteFromHistory(id?)`, `clearHistory()` | Операции истории хоста |
| `hasPreviousTrack()`, `previous({force}?)` | Проверка и запрос навигации назад |

Импортируйте default-сервисы из `@sharpichka/sdk/permissions`, `@sharpichka/sdk/queue` и `@sharpichka/sdk/player`. Встроенная Консоль использует отдельный ограниченный runtime. Не передавайте привилегированный адаптер в чужой скрипт и не доверяйте ролям от клиента. Проверяйте права каждой защищённой операции на сервере; предпросмотр не является авторизацией.
