# Public API reference / Справочник API

[Wiki home](Home.md) · [Русский](#русский)

## English

All names below are object-based. The SDK has no old function-like factory exports. Types and internal parsing helpers are not alternative public execution routes.

### Root namespace

`Sharpy` (frozen object): `version` (protocol string), `activities: ActivitiesService`, `console: ConsoleService`, `panels: PanelsService`. Independent browser-safe service instances: `Activities`, `Console`, `Panels`. Bot and Tricks have separate Node-only package entry points.

### Activities

| Object | Method | Return |
| --- | --- | --- |
| ActivitiesService | getManifestPath() | string |
| | openManifest(input: unknown) | Activity |
| | tryOpenManifest(input: unknown) | Activity or null |
| | newActivity(id: string) | ActivityBuilder |
| ActivityBuilder | setName(LocalizedText), setDescription(LocalizedText), setEntrypoint(string) | this |
| | setViews(readonly string[]), setImmersiveViews(readonly string[]) | this |
| | setRequiresAccount(boolean), setPermanent(), setSeasonal(start,end) | this |
| | build() | Activity |
| Activity | getId(), getEntrypoint() | string |
| | getName(locale?), getDescription(locale?) | string |
| | getViews(), getImmersiveViews() | readonly string[] copies |
| | requiresAccount() | boolean |
| | getAvailability() | ActivityAvailability copy |
| | isAvailable(account, now?) | boolean |
| | toJSON() | ActivityManifest copy |

`ActivityManifest`, `ActivityAvailability`, `NativeActivityViewProps`, `Locale`, and `LocalizedText` are source types. Manifest and canonical availability constraints: [Activities](Activities.md).

### Console

| Object | Method | Return |
| --- | --- | --- |
| ConsoleService | getHookNames() | readonly LowCodeHookName[] |
| | getSandboxMembers() | readonly ConsoleSandboxMember[] |
| | getSandboxDeclarations() | string (editor declarations) |
| | newScript(callback) | ConsoleScript<R> |
| ConsoleScript<R> | run(Readonly<ConsoleContext>) | R |

Callback running is local tooling, not remote execution. `ConsoleContext`, `LowCodeEvent`, `LowCodeHookName`, `LowCodeEventPayloads`, `LowCodeEventTrack`, and domain interfaces are typed from existing capabilities. Some fields are optional because a trigger may not provide them.

### Panels

| Object | Method | Return |
| --- | --- | --- |
| PanelsService | connect(transport, options) | PanelApp |
| | newStack(), newRow() | PanelViewBuilder |
| | getScopes(), getSensitiveScopes() | readonly scope arrays |
| PanelViewBuilder | addHeading(text), addText(text), addButton(id,label,disabled?) | this |
| | addImage(url,alt), addMedia(url,label), addNode(nodeOrBuilder) | this |
| | build() | RuntimeNode |
| PanelApp | getContext() | PanelContext or null |
| | hasDeclaredScope(scope) | boolean (declaration only) |
| | render(nodeOrBuilder) | this |
| | getData<K extends BrokerScope>(scope) | Promise<ScopeResults[K]> |
| | requestHttp(url, method?, body?) | Promise<{mime,text}> |
| | close() | void |

`PanelOptions` combines declared permissions, network, init/error/press callbacks. The application object is supplied in both init and press callbacks. `PanelTransport` is the worker's explicit `postMessage/onmessage` pair. Full scope list: [Panels](Panels.md).

### Bot (Node-only)

| Class / method | Return |
| --- | --- |
| new SharpyBot(BotOptions) | instance using bot ID and dedicated credential |
| getId() | string |
| getEventKinds() | readonly BotEventKind[] |
| getAssignments() | Promise<BotAssignments> |
| reportEvent(BotEvent) | Promise<void> |
| updatePresence(readonly string[]) | Promise<number> |

`BotAssignments` contains botId, pollAfterMs and bounded channel/config entries. Error responses and authorization are enforced independently by the server.

### Tricks (Node-only)

| Class / method | Return |
| --- | --- |
| new SharpyTricks(config, options?) | instance bound to temporary local config |
| getSupportedEvents() | readonly GameEvent[] |
| reportStarted(), reportEnded(), reportAchievement() | Promise<boolean> |
| reportEvent(GameEvent) | Promise<boolean> |
| close() | void |

Config and event types are documented in [Tricks](Tricks.md). The boolean means HTTP 204 accepted local diagnostic event only.

## Русский

Таблицы выше представляют полный публичный объектный API текущего SDK. Сервисы из `Sharpy` используются как статические точки входа, а `Activity`, `ActivityBuilder`, `PanelApp`, `PanelViewBuilder`, `ConsoleScript`, `SharpyBot`, `SharpyTricks` — как объекты с собственным состоянием.

Методы строителей возвращают `this` для цепочек. Читающие методы возвращают копии либо проверенный неизменяемый контекст. Сетевые действия асинхронны. Локальное наличие типа/метода не подтверждает права на операцию в production. Старые функциональные фабрики убраны из публичных экспортов.
