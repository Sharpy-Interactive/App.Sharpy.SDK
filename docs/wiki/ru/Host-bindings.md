# Механизмы разрешений, очереди и плеера

[← Документация](Home.md) · [English](../en/Host-bindings.md)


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

Описание API декораторов 0.3.0: [Декораторы разрешений](Permission-guards.md).
