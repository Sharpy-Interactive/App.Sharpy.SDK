# SDK достижений (0.6.0)

`@sharpichka/sdk/achievements` — независимый каталог достижений и типизированный механизм привязки хоста, также доступный через `achievements`. SDK не выдаёт права и не хранит данные.

```ts
import achievements from '@sharpichka/sdk/achievements';

const catalog = achievements.catalog([
  achievements.newAchievement('first-run')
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
- Хост проверяет владельца, достоверность события, права, выполняет атомарное ограниченное обновление и устраняет повтор операций по operationId в области пользователя и каталога. Повтор события не увеличивает прогресс дважды. При increment хост ограничивает итог целью в транзакции. Проверки SDK не заменяют авторизацию. Не передавайте общий host-адаптер или учётные данные недоверенной активности/расширению. Разрешайте лишь конкретные команды, подтверждённые хостом и политикой доступа; клиентское заявление о завершении не доказательство.
- Состояние: `{progress:number,unlocked:boolean,unlockedAt:string|null}`, метка UTC только после разблокировки. Unlock независимо разрешает хост, никаких платформенных перечислений или сетевых запросов модуль не содержит.

См. [пример](../../../examples/achievements.mjs).

## Серверный адаптер со скоупами (0.6.0)

`achievements.connectHost(adapter)` принимает `ScopedAchievementHostAdapter`, который доверенный сервер привязывает к пространству имён активности и к авторизованному субъекту. Вызывающему коду нельзя передать произвольное пространство имён или ID пользователя. Адаптер предоставляет актуальные выданные права, не заявленные в манифесте, и в каждой атомарной операции перепроверяет согласие, доступ, владельца, проверенную версию определения, действующее правило и подтверждение события.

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
import achievements, { type ScopedAchievementHostAdapter } from '@sharpichka/sdk/achievements';

declare const trustedAdapter: ScopedAchievementHostAdapter; // реализация сервера
const host = achievements.connectHost(trustedAdapter);
const item = await host.getDefinition('first-run');
// Для регистрации определения передаём только одобренные метаданные.
await host.createDefinition(item.definition, 'provision-verified-request-42');
const state = await host.getState('first-run'); // только текущий авторизованный субъект
```

Нет методов редактирования, удаления или архивации. Один и тот же стабильный ID достижения остаётся связанным с активностью, метаданные обновляются только из проверенной новой версии репозитория. Хост возвращает актуальные метаданные и ревизию всем зрителям, не теряя прежний прогресс/награды. Перед сохранением сервер сверяет полное определение с декларативным каталогом точного актуального проверенного артефакта и привязанной активностью. Произвольные runtime-определения и изменение существующего определения запрещены; операции записи имеют ключ идемпотентности, связанный с приложением, субъектом и конкретным действием. Список поддерживает до 100 элементов и непрозрачный курсор хоста. Определения неизменяемы, методы прогресса возвращают только минимальное состояние без личности или метаданных определения. SDK отклоняет отсутствующий метод/скоуп, повреждённый или несоответствующий ответ. Хост отвечает за лимиты, фактическое правило, достоверность события, согласие и модерацию; SDK сам данные не хранит.

Локальные каталоги доступны только для чтения; доверенный скоуп-адаптер не передаётся сторонним Worker.


## Реализация условий достижений на TypeScript (0.8.0)

ID, локализованные title/description, вид прогресса и цель остаются в декларативном JSON-манифесте v2. Реализуйте ветвления в отдельном TS/JS-модуле. Свяжите проверенные метаданные с точным набором типизированных функций условий:

```ts
import achievements from '@sharpichka/sdk/achievements';
import activities from '@sharpichka/sdk/activities';
import metadata from './sharpy.activity.json' with { type: 'json' };

type Evidence = Readonly<{ finished: boolean; banned: boolean; position: number }>;
const definitions = activities.openManifest(metadata).toJSON().achievements ?? [];
const rules = achievements.createRuleCatalog<Evidence>(definitions, {
  winner: event => {
    if (!event.finished || event.banned) return false;
    return event.position === 1;
  },
});
const proposal = rules.evaluateOne('winner', {finished:true,banned:false,position:1});
```

Пример предполагает, что JSON объявляет достижение `winner`. Для каждого объявленного ID нужна ровно одна функция; дубликаты, пропущенные и лишние правила, некорректные данные отклоняются. Для статической проверки литерального объединения ID укажите второй generic-параметр; точная проверка соответствия выполняется в любом случае. `listDefinitions()` возвращает неизменяемые метаданные в порядке объявления. [Полный пример JSON](../../../examples/activity-achievements.json) и [реализация TS](../../../examples/activity-achievements.ts).

`evaluate(evidence)` возвращает неизменяемые предложения `{id,progress,completed,unlocked}`; `evaluateOne(id,evidence)` вычисляет отдельное определение. true/false соответствует цели/нулю, число должно быть конечным и в допустимых пределах (целым для счётчика). Если условие разблокировки независимо от достижения цели, верните точный объект `{progress:number,unlocked:boolean}` (например, финиш разблокирует достижение при нулевом или частичном прогрессе). false не означает отзыв или сброс: хост независимо применяет свои правила монотонного прогресса и авторизации. Некорректные результаты и исключения условий передаются вызывающему коду, ничего не начисляется. Условия должны быть чистыми и использовать явные данные. SDK не изолирует функции и не проверяет достоверность события. Предложение — не хранимый прогресс, не награда, не идентичность и не подтверждение права.

**Граница хоста:** API платформы не исполняет импортированный TS/JS репозитория. Хост проверяет неизменяемый JSON/артефакт и независимо подтверждает доверенное событие или серверное доказательство перед записью прогресса либо наградой. Результат Worker не создаёт права. Уже проверенные манифесты остаются совместимыми; требования к scope и подтверждениям не меняются.

## Чтение проверенных достижений внутри импортированного Worker (кандидат 0.11.0)

Импортированный Worker использует ограниченный `app.achievements` в обычном
жизненном цикле `activityWorker.createApp`, а не `connectScopedAchievementHost`.
`listDefinitions(3, null)` возвращает страницу определений с версиями и
`nextCursor`; `getDefinition(id)` читает одно определение, а `getState(id)`
возвращает только `progress/unlocked/unlockedAt` текущего вошедшего зрителя.
Хост самостоятельно проверяет точный артефакт и запрошенный/подтверждённый скоуп
чтения определений или своего прогресса. Гость не видит личный прогресс.
Обрабатывайте отказ (в том числе в предпросмотре и на неподдерживаемом хосте);
не выдавайте локальное вычисление правил за сохранённый результат. Доверенный
адаптер связывает только реальная закрытая серверная реализация. Эта версия не
предоставляет импортированному Worker операций записи.

См. [справочник Worker](Reference.md#worker-активности-activity-worker-кандидат-0110).
