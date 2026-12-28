# Справочник публичного API

[← Главная документации](Home.md) · [English](../en/Reference.md)

Все публичные точки входа используют пространства имён `sharpy` в нижнем регистре. Старых функциональных фабрик и экспортов пространства с заглавной буквы нет. Типы и внутренние функции анализа не являются альтернативными способами исполнения.

## Браузерный корень

`sharpy` (замороженный объект): `version` (строка протокола), `activities: ActivitiesService`, `runtime: RuntimeService`, `panels: PanelsService`. Независимые безопасные для браузера импорты предоставляют те же сервисы внутри собственного lowercase-объекта `sharpy`. Bot и Tricks имеют отдельные Node-специфичные точки входа или агрегат `@sharpichka/sdk/node`.

## Activities

| Объект | Метод | Результат |
| --- | --- | --- |
| sharpy.activities | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity или null |
| | newActivity(id: string) | ActivityBuilder |
| ActivityBuilder | setName(LocalizedText), setDescription(LocalizedText), setEntrypoint(string) | this |
| | setViews(readonly string[]), setImmersiveViews(readonly string[]) | this |
| | setRequiresAccount(boolean), setPermanent(), setSeasonal(start,end) | this |
| | build() | Activity |
| Activity | getId(), getEntrypoint() | string |
| | getName(locale?), getDescription(locale?) | string |
| | getViews(), getImmersiveViews() | копии readonly string[] |
| | requiresAccount() | boolean |
| | getAvailability() | копия ActivityAvailability |
| | isAvailable(account, now?) | boolean |
| | toJSON() | копия ActivityManifest |

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale` и `LocalizedText` — типы исходников. Ограничения манифеста и канонической доступности: [Activities](Activities.md).

## Инструменты Console

| Объект | Метод | Результат |
| --- | --- | --- |
| sharpy.runtime | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxBindings() | readonly ConsoleSandboxBinding[] |
| | getSandboxDeclarations() | string (декларации редактора) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Вызов callback — локальный инструмент, а не удалённое исполнение. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack` и доменные интерфейсы типизированы из существующих возможностей. Часть полей необязательна, потому что конкретный триггер может их не предоставлять.

Рабочее пространство `sharpy` сценария и слушатели одного запуска отделены от служебного SDK. См. [карту runtime Console](Console.md#4-карта-ограниченных-возможностей) для точных путей и типизированной семантики событий.

## Panels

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

`PanelOptions` объединяет заявленные разрешения, сеть, callbacks init/error/press. Объект приложения передаётся обоим callbacks init и press. `PanelTransport` — явная пара `postMessage/onmessage` Worker. Полный каталог скоупов: [Panels](Panels.md).

## Bot (только Node)

| Объект/метод | Результат |
| --- | --- |
| sharpy.bot.connect(BotOptions) | BotClient (ID бота и отдельный секрет) |
| BotClient.getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` содержит botId, pollAfterMs и ограниченные записи channel/config. Ошибки ответа и авторизация независимо проверяются сервером.

## Tricks (только Node)

| Объект/метод | Результат |
| --- | --- |
| sharpy.tricks.connect(config, options?) | TricksClient, привязанный к временному локальному конфигу |
| TricksClient.getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Типы конфигурации и событий описаны в [Tricks](Tricks.md). Boolean означает только принятие локального диагностического события HTTP 204.
