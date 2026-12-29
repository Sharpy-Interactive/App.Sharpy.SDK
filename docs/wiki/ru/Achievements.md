# SDK достижений (0.6.0)

`@sharpichka/sdk/achievements` — независимый каталог достижений и типизированный механизм привязки хоста, также доступный через `sharpy.achievements`. SDK не выдаёт права и не хранит данные.

```ts
import { sharpy } from '@sharpichka/sdk';
const catalog = sharpy.achievements.catalog([
  sharpy.achievements.newAchievement('first-run')
    .title({ en: 'First run', ru: 'Первый забег' })
    .description('Finish a run')
    .counter(1).icon('run-badge').build(),
] as const);
const definition = catalog.getDefinition('first-run');
```

- `define({ id, title, description, progress, icon?, hidden? })` — декларативный аналог билдера. ID и ключи иконок — slug, тексты обычные, английский обязателен для объекта переводов, `localize` использует его при отсутствии локали. `hidden` влияет только на отображение, не на доступ.
- `counter(target)` принимает положительные безопасные целые числа; `threshold(target)` поддерживает дробные значения. Прогресс от нуля до цели.
- `catalog.list()` и `getDefinition(id)` возвращают неизменяемые метаданные.
- `catalog.read({ getState })` предоставляет только `getAchievement(id)` (definition + state), `getProgress(id)`, `isUnlocked(id)`. Отказ хоста не превращается в выдуманное состояние.
- `catalog.connectHost(adapter)` предназначен исключительно для доверенного кода хоста/сервера. Опциональные методы адаптера `setProgress(id,value,operationId)`, `increment(id,amount,operationId)`, `unlock(id,operationId)` возвращают актуальное состояние хоста. Отсутствующий метод выдаёт AchievementCapabilityError. Достижение цели само по себе не выдаёт награду.
- Хост проверяет владельца, достоверность события, права, выполняет атомарное ограниченное обновление и устраняет повтор операций по operationId в области пользователя и каталога. Повтор события не увеличивает прогресс дважды. При increment хост ограничивает итог целью в транзакции. Проверки SDK не заменяют авторизацию. Не передавайте общий host-адаптер или учётные данные недоверенной активности/расширению. Разрешайте лишь конкретные команды, подтверждённые хостом и политикой доступа; клиентское заявление о завершении не доказательство.
- Состояние: `{progress:number,unlocked:boolean,unlockedAt:string|null}`, метка UTC только после разблокировки. Unlock независимо разрешает хост, никаких платформенных перечислений или сетевых запросов модуль не содержит.

См. [пример](../../../examples/achievements.mjs).

## Серверный адаптер со скоупами (0.6.0)

`sharpy.achievements.connectHost(adapter)` принимает `ScopedAchievementHostAdapter`, который доверенный сервер привязывает к пространству имён активности и к авторизованному субъекту. Вызывающему коду нельзя передать произвольное пространство имён или ID пользователя. Адаптер предоставляет актуальные выданные права, не заявленные в манифесте, и в каждой атомарной операции перепроверяет согласие, доступ, владельца, проверенную версию определения, действующее правило и подтверждение события.

| Скоуп | Методы фасада | Требуется пояснение |
| --- | --- | --- |
| `achievements:definitions:read:activity` | getDefinition(id), listDefinitions(limit?, cursor?) | Нет, публичные метаданные активности |
| `achievements:definitions:create:activity` | createDefinition(definition, operationId) | Да |
| `achievements:progress:read:self` | getState(id) или субъект self | Нет, только аккаунт |
| `achievements:progress:write:self` | setProgress / increment(id, self, value, operationId) | Да |
| `achievements:progress:read:authorized` | getState(id, authorized subject) | Да |
| `achievements:progress:write:authorized` | setProgress / increment(id, authorized subject, value, operationId) | Да |
| `achievements:unlock` | unlock(id, subject, evidence, operationId) | Да |
| `achievements:grant` | grant(id, subject, evidence, operationId) | Да |
| `achievements:revoke` | revoke(id, subject, evidence, operationId) | Да |

Только чтение определений текущей активности доступно гостю. Глобальный `achievements:definitions:read:all` предназначен исключительно для отдельно авторизованной панели; в манифесте активности и в этом фасаде он недопустим. Все остальные скоупы требуют запуск с аккаунтом. Субъект `{ kind: 'authorized', reference: 'opaque-host-reference' }` — непрозрачная ссылка, а не ID пользователя; сервер независимо проверяет её подлинность, срок и применимость к данной операции. Для unlock/grant/revoke необходимо также подтверждение `{receipt:'opaque-server-receipt'}`, проверяемое сервером, а при обращении к другому субъекту требуется и скоуп записи разрешённого прогресса. Произвольная строка подтверждения, заявление клиента или манифест не дают права на выдачу/отзыв.

```ts
import { sharpy, type ScopedAchievementHostAdapter } from '@sharpichka/sdk';
declare const trustedAdapter: ScopedAchievementHostAdapter; // реализация сервера
const host = sharpy.achievements.connectHost(trustedAdapter);
const item = await host.getDefinition('first-run');
// Для регистрации определения передаём только одобренные метаданные.
await host.createDefinition(item.definition, 'provision-verified-request-42');
const state = await host.getState('first-run'); // только текущий авторизованный субъект
```

Нет методов редактирования, удаления или архивации. Один и тот же стабильный ID достижения остаётся связанным с активностью, метаданные обновляются только из проверенной новой версии репозитория. Хост возвращает актуальные метаданные и ревизию всем зрителям, не теряя прежний прогресс/награды. Создание регистрирует определение из проверенного содержимого активности; операции записи имеют ключ идемпотентности, связанный с приложением, субъектом и конкретным действием. Список поддерживает до 100 элементов и непрозрачный курсор хоста. Определения неизменяемы, методы прогресса возвращают только минимальное состояние без личности или метаданных определения. SDK отклоняет отсутствующий метод/скоуп, повреждённый или несоответствующий ответ. Хост отвечает за лимиты, фактическое правило, достоверность события, согласие и модерацию; SDK сам данные не хранит.

Прежний `catalog.connectHost(adapter)` остаётся локальной утилитой для доверенного кода, не заменяет авторизацию. Ни один доверенный адаптер не передаётся сторонним Worker.
