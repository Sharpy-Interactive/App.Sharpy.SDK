# Источники текстов песен

`@sharpichka/sdk/lyrics` содержит нейтральные контракты, выбор источника и
документированные адаптеры без ключей. Никаких запросов при импорте модуля.
Хост подключает только разрешённые источники и проверяет право показа.

```ts
import lyrics, { bestLyricsRepresentation } from '@sharpichka/sdk/lyrics';

const lrclib = lyrics.createLrcLibProvider({
  client: 'MyPlayer 1.0 (https://example.invalid)',
  request: (url, init) => fetch(url, init),
  authorize: recording => myRightsStore.mayDisplay(recording),
});
const boidu = lyrics.createBoiduProvider({
  request: (url, init) => fetch(url, init),
  authorize: recording => myRightsStore.mayDisplayBetterLyrics(recording),
});
const resolver = lyrics.createResolver({ providers: [lrclib, boidu] });
const result = await resolver.resolve({
  title: 'Example title', artist: 'Example artist', album: 'Example release',
  durationSeconds: 120,
}, 'auto');
if (result.status === 'found') {
  const content = bestLyricsRepresentation(result.record);
  // Безопасный парсинг данных, отображение источника, атрибуции и таймингов.
}
```

Автоматический режим пробует только зарегистрированные провайдеры и
предпочитает синхронизированный текст обычному. Явный источник не подменяется.
Сопоставляются исполнитель, название (с учётом версии/live/remix), известные
длительности и альбом; для синхронизации нельзя принимать неизвестную
длительность при известной длительности записи. У каждого запроса есть
таймаут и отмена; повторные запросы соблюдают Retry-After. Положительный
результат кэшируется только в памяти при разрешённом режиме хранения.
Для лицензированного Musixmatch и Boidu кэш отключён. Не используйте один
resolver для разных контекстов авторизации; при смене аккаунта создайте
новый, при отзыве доступа вызовите `clearCache()`.

Enhanced LRC и исходный Lyricsfile с пословной синхронизацией сохраняются.
Boidu возвращает TTML с признаком реальных таймингов span; пословные
тайминги не выдумываются. TTML/YAML нельзя вставлять как HTML или исполнять:
это данные для безопасного парсера.

## Ручной поиск и редактирование

`lrclib.search(query, signal)` использует beta v2, возвращающий только
метаданные совпадений. `lrclib.getSelection(candidate, signal)` загружает
только выбранный ID и проверяет метаданные. При недоступности beta метод
не скачивает тексты всех вариантов. Хост сохраняет текущие очищенные
поисковые запросы, единый интерфейс выбора и локализацию. Настройка
`LyricsPreference` хранит стабильный ID, а не переведённое название.

`LyricsEditDraft` описывает собственное редактирование с ожидаемой ревизией.
Сохранение и проверка прав остаются на стороне Sharpy. SDK не публикует
и не перезаписывает тексты у сторонних провайдеров.

## Статус источников на 01.01.2027

| Источник | Статус |
| --- | --- |
| LRCLIB | Официальный публичный API, идентификация приложения и лимиты. Дополнительный исходный Lyricsfile для word-sync. |
| Boidu / Better Lyrics | Публичный API только для готового кэша. Точное название, исполнитель, альбом и длительность; принимается только HIT. Без ключа, прогрева кэша и админских эндпоинтов. Независимый ID записи не выдумывается. |
| Musixmatch | Приватный адаптер официального API, необходим лицензированный полный текст, ключ, отображение копирайта и согласованного пикселя атрибуции. |
| Genius / LyricsGenius | Только метаданные и ссылка, пока не подтверждён API полного текста. |
| Unison | Для Sharpy по умолчанию недоступен: правила с 13.11.2026 исключают бизнес, разрешают подходящие открытые проекты с бесплатными текстами и обязательной атрибуцией автора и сервиса. |
| LyricsPlus, YouTube Music, NetEase, QQ Music, Kugou, Lyrics.ovh | Не подтверждён разрешённый доступ к полным текстам для Sharpy; без скрапинга и имитации клиентов. |
| LyricFind | Нужен партнёрский договор/API; адрес запроса не выдумываем. |
| Local | Собственные тексты пользователя через доверенный хост. |

Источники: [LRCLIB API](https://lrclib.net/docs), [условия LRCLIB](https://lrclib.net/terms),
[Better Lyrics API](https://docs.betterlyrics.org/reference/get-lyrics),
[авторизация Better Lyrics](https://docs.betterlyrics.org/docs/authentication),
[условия Unison](https://docs.betterlyrics.org/unison),
[официальный Musixmatch API](https://www.postman.com/musixmatch-dev/musixmatch-apis/collection/pqm8o6w/lyrics-api).
Доступность API не означает свободу использования самих текстов.
Секреты остаются в приватных интеграциях.
