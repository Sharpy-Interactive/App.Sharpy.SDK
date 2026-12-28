# Tricks SDK

[Wiki home](Home.md) · [Русский](#русский)

## English

This is a Node implementation of the existing Universal Game SDK v1 local diagnostic protocol. It does not install a game plugin or activate real game or hardware effects.

### Pairing and use

1. Pair the desktop app using the normal Sharpy Chaos Tricks workflow.
2. Explicitly enable the short-lived Universal SDK diagnostic receiver in the trusted desktop app.
3. Obtain the temporary configuration object with exactly `version: 1`, `port` and `token`. Keep it local, never paste it into a web page, Git repository or public issue.
4. Pass that configuration to the SDK within a local Node game adapter. The game adapter must use its own authorized API to determine the events.

```ts
import { SharpyTricks } from '@sharpichka/sdk/tricks';

const tricks = new SharpyTricks(configFromDesktop);
// When the authorized game client reports the start:
const written = await tricks.reportStarted();
```

`reportStarted()`, `reportEnded()` and `reportAchievement()` send only the corresponding known event. `reportEvent(kind)` accepts exactly those three event selectors. The returned boolean indicates whether the local receiver returned HTTP 204. It is not an attestation of real gameplay, settlement of a payment, or execution of a physical effect.

### Protocol and limits

- Fixed local endpoint on `127.0.0.1` with the authorized port. Remote host, path override, redirects, commands and arbitrary payloads are not supported.
- Exactly four fields in the request: version, increasing sequence, event and auth object with temporary token. The receiver separately rejects expired, revoked or replayed values.
- Valid ports 1–65535 and token exactly 64 lowercase hex characters.
- At most one event per second and 64 accepted client attempts (failed calls consume their interval/sequence). No automatic retry.
- Maximum client lifetime 180 seconds; receiver authorization may expire earlier.
- Local HTTP timeout 1.5 seconds, no cookies or browser Origin.

`getSupportedEvents()` returns the three finite names; `close()` invalidates the client and clears its local token. The paired desktop must independently stop/revoke its receiver. The SDK cannot disarm or control game processes, hardware or OS commands.

## Русский

Tricks SDK предназначен только для локального диагностического API сопряжённого приложения Chaos Tricks, а не для произвольного выполнения команд в игре. Вручную включите Universal SDK в приложении и передайте выданную временную конфигурацию доверенному Node-адаптеру.

`reportStarted()`, `reportEnded()`, `reportAchievement()` отправляют строго ограниченные факты событий. Получение HTTP 204 означает запись в локальный журнал, а не выполненный эффект. Действия с оборудованием, процессами, памятью, файлами или произвольными командами отсутствуют.

Запросы ограничены локальным адресом, одним событием в секунду, 64 попытками и 180 секундами. Ошибочная доставка не повторяется автоматически. `close()` завершает объект на стороне SDK; остановить или отозвать локальный приёмник может само приложение. См. [пример](../../examples/tricks.ts).
