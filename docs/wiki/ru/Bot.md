# Bot SDK

[← Главная документации](Home.md) · [English](../en/Bot.md)

Сервис `sharpy.bot` — Node-клиент существующего внешнего коннектора маркетплейса ботов. Он не отправляет сообщения Twitch, не выдаёт себя за пользователя, не создаёт секреты, не обращается к внутреннему Sniffer API и не администрирует каналы. Собственная интеграция бота отвечает за разрешённое подключение к платформе.

## Настройка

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

## Методы

| Метод | Результат |
| --- | --- |
| `getId()` | Настроенный ID бота (без секрета) |
| `getEventKinds()` | Допустимые имена телеметрии |
| `getAssignments()` | `{botId,pollAfterMs,channels:[{channel,config}]}` после строгой проверки ответа |
| `reportEvent(event)` | Завершается по проверенному подтверждению, иначе отклоняется |
| `updatePresence(channels)` | Число подтверждённых сервером подключённых каналов |

Типы событий: connected, disconnected, joined, parted, command, streak, message, error, info, heartbeat. Канал обязателен, кроме connected/disconnected/info/error. Имена каналов — 2–25 символов, lowercase-буквы, цифры, underscore. Необязательное detail ограничено 300 символами; не включайте чувствительные данные. Presence — уникальный список до 500 логинов.

Конфигурация назначения включает существующий префикс команды, минимальное число повторений и необязательные minLength, allowSameUser, ignoreMentions, blacklistWords, responseEnabled, customResponse. Рассматривайте конфиг как данные, не как разрешение выполнять текст или обходить политику.

## Обработка ошибок

Фиксированный HTTPS-адрес, без редиректов, cookies и автоматических повторов. HTTP-проблемы возвращаются как `bot_connector_http_STATUS` или `bot_connector_failed`, а не сырые данные поставщика. Ответы назначений и подтверждений строго проверяются и ограничиваются. Обрабатывайте ошибки; убеждайтесь в актуальном одобрении канала. Не переотправляйте многократно событие с неизвестным результатом: предыдущая операция могла уже завершиться.
