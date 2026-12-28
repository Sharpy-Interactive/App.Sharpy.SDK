# Troubleshooting and OOP migration

[Wiki home](Home.md) · [Русский](#русский)

## English

| Symptom/error | What to check |
| --- | --- |
| Cannot resolve package/subpath | Build SDK first; use NodeNext/package exports. Bot/Tricks are intentionally not browser modules. |
| invalid_activity_manifest | Four locales, exact v1 schema, overview view, entrypoint path, true UTC dates, allowed IDs; no executable extra fields. |
| Activity eligible locally but unavailable on site | Host review/status, account eligibility, season, exact approved version and runtime capability. An imported draft is not executable. |
| panel_transport_in_use | Supply only the actual unused sandbox Worker transport; don't share a Window or overwrite an existing listener. |
| invalid_panel_init / invalid_panel_context | Host protocol is missing, repeated or incompatible; do not generate fake init in production. |
| panel_not_initialized | Render only after onInit; close invalidates context. |
| invalid_panel_view / panel_view_child_limit | Supported nodes, unique IDs, text/depth/count limits, reviewed asset URL; no arbitrary HTML. |
| panel_scope_denied | Declared scope missing, unavailable or unsupported; verify actual manifest and consent. |
| panel_network_denied | Sensitive scope prohibits network, or runtime is not eligible. |
| panel_request_denied / panel_request_unavailable | Check exact reviewed destination, method, JSON body, current lifecycle and 4/60 limits. |
| invalid_panel_response / panel_request_timeout | Host returned incompatible or late data. Show unavailable state rather than guessing. |
| panel_closed | Close rejects outstanding async work. Reinitialize only with a new approved host lifecycle. |
| panel_callback_failed | Catch async callback failures and avoid operating on a closed app. |
| invalid_bot_credentials / server_only | Dedicated registered bot credential in a trusted Node process; never from browser. |
| bot_connector_http_401 / 403 | Dedicated bot authorization or channel assignment denied; use approved registration and check current assignments. |
| bot_connector_http_429 | Respect server throttling and pollAfterMs. |
| invalid_bot_assignment / invalid_bot_ack | Exact protocol mismatch; update SDK/host pairing instead of accepting arbitrary responses. |
| invalid_game_preview_config | Use temporary config issued locally by the paired desktop, exact version/port/token. |
| unsupported_game_event | Only game.started, game.ended, game.achievement. |
| Tricks returns false | Receiver inactive, grant expired, rate/lifetime exhausted, uncertain delivery, or event denied. Do not retry blindly. |

### Migration

The initial prototypes exposed functional factories. The public SDK now uses service instances/classes only, without deprecated aliases. The host wire contracts did not change: Activities manifest schema/version stays 1; Panel Worker packets, Console domain wrappers, Bot routes and Tricks local event envelopes remain compatible.

For new code:
1. Import `Sharpy`, an independent browser-safe service, or one of the Node-only classes.
2. Build Activity or Panel view data through instance methods and serialize the result when needed.
3. Manage explicit panel/game lifecycle with `close()`.
4. Receive data asynchronously through the same bounded capability methods; don't replace them with custom transport/RPC.
5. Update Console host scripts to namespace all domain operations under `Sharpy.console`. Old unscoped globals are no longer supported (for example `queue.clear()` becomes `Sharpy.console.queue.clear()`). Standard host-approved language utilities remain subject to the interpreter.

### Test checklist

- Strict TypeScript compilation and public entry-point resolution.
- Valid and invalid manifests, UTC boundaries, immutable copies.
- Worker initialization, stale replies, undeclared scopes, unauthorized network and closing with requests pending.
- Bot response identity, channel list, rate/response failures; no retry or credential leakage.
- Tricks fixed loopback, exact payload, rate/sequence/expiry and no arbitrary event.
- Browser bundle verifies no Node-only capability code or credential plumbing.
- Actual host/provider tests require authorized environments and remain separate from SDK mocks.

## Русский

Используйте таблицу диагностики выше: ошибки разбиты по этапам, а не являются единым признаком сбоя.

При миграции на новый API замените прежние функциональные фабрики на сервисные объекты и классы. Не меняйте форматы манифеста, запросов и ответов хоста. Публичные старые фабрики не поддерживаются. Для сценариев Console замените обращения к старым глобальным объектам на `Sharpy.console`: например, `queue.clear()` → `Sharpy.console.queue.clear()`. Старые глобальные возможности домена удалены.

Перед публикацией проверьте типы, невалидные данные, повторное открытие, отмену, очистку контекста и отказ в лишних разрешениях. При проблеме не добавляйте прямой сетевой fallback, не обходите изоляцию, не выполняйте повтор неизвестно доставленного события. Если доступ действительно не выдан, показывайте корректное состояние недоступности.
