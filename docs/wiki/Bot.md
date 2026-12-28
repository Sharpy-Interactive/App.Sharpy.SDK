# Bot SDK

[Wiki home](Home.md) · [Русский](#русский)

## English

`SharpyBot` is a Node-only client for the existing external bot marketplace connector. It cannot send Twitch messages, impersonate users, create credentials, access internal Sniffer APIs, or administer channels. Your bot integration is responsible for its own authorized platform connection.

### Setup

1. Register the external bot through the Sharpy marketplace workflow.
2. Keep the issued bot ID and dedicated secret in server-side configuration. Do not reuse a viewer OAuth token or an internal bot token.
3. Use a reviewed, fixed SDK version in the trusted Node process.
4. Poll active assignments at the interval returned by the server, and join only the approved channels using your own authorized platform API.

```ts
import { SharpyBot } from '@sharpichka/sdk/bot';

const bot = new SharpyBot({
  botId: process.env.SHARPY_BOT_ID ?? '',
  credential: process.env.SHARPY_BOT_CREDENTIAL ?? '',
});
const assignments = await bot.getAssignments();
const allowed = new Set(assignments.channels.map(item => item.channel));
await bot.updatePresence(joinedChannels.filter(name => allowed.has(name)));
```

Both constructor fields are validated. ID is 3–50 characters, starts with a lowercase ASCII letter, uses lowercase letters/digits/hyphens, and cannot be the reserved Sniffer ID. Connector credential format is `sharpybot_` followed by 64 lowercase hex characters; don't log or expose the value. The SDK stores it in a private field and only sends it to the fixed Sharpy connector.

### Methods

| Method | Result |
| --- | --- |
| `getId()` | configured bot ID (no credential) |
| `getEventKinds()` | allowed telemetry names |
| `getAssignments()` | `{botId,pollAfterMs,channels:[{channel,config}]}` after strict response validation |
| `reportEvent(event)` | resolves on verified acknowledgement, otherwise rejects |
| `updatePresence(channels)` | number of reported joined channels acknowledged by server |

Event kinds: connected, disconnected, joined, parted, command, streak, message, error, info, heartbeat. A channel is required except for connected/disconnected/info/error. Channel names are lowercase alphanumeric/underscore, 2–25 characters. Optional detail is limited to 300 chars; do not include sensitive data. Presence is a unique list of up to 500 channel logins.

Assignment config includes the existing command prefix, minimum repetitions and optional minLength, allowSameUser, ignoreMentions, blacklistWords, responseEnabled, customResponse. Treat config as data. It is not a license to execute text or bypass policy.

### Error handling

Fixed HTTPS destination, no redirects, no cookies, no automatic retries. HTTP problems become `bot_connector_http_STATUS` or `bot_connector_failed`, not raw provider data. Assignment/ack responses are exact-validated and bounded. Catch failures; check that a channel is currently approved. Do not resend an uncertain event repeatedly; the previous action may already have succeeded.

## Русский

`SharpyBot` работает только в доверенном Node.js процессе. Зарегистрируйте внешнего бота штатным способом, храните отдельный секрет коннектора на сервере и не передавайте его в браузере.

`getAssignments()` возвращает подтверждённые назначения этого бота и интервал опроса. Подключайте каналы через собственную разрешённую интеграцию. Передавайте в `updatePresence()` только реально подключенные каналы из текущих назначений. `reportEvent()` принимает конечный каталог событий, приведённый в таблице, и опциональные небольшие диагностические данные. Доступ проверяет сервер при каждом запросе.

Не отправляйте токены в логи или публичные Issues. Не пытайтесь использовать коннектор для чужих каналов или встроенных служебных ботов. SDK не повторяет запросы сам; при неясной доставке сначала уточните состояние. Пример: [bot.ts](../../examples/bot.ts).
