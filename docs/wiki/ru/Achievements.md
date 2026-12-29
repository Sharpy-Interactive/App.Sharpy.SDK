# SDK достижений (0.4.0)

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
