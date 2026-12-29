# Механизмы состояния runtime (исходники 0.3.0, ещё не опубликовано)

[← Документация](Home.md) · [English](../en/Runtime-state.md)

`sharpy.state` входит в корневые браузерный и Node-импорты, также есть именованный экспорт `state` из `@sharpichka/sdk/state`. SDK содержит ограниченные алгоритмы в памяти; хост задаёт лимиты, подтверждённый контекст, часы, таймеры, долговечное хранение и авторизацию. Импорт не обращается к сети и не выдаёт права.

```ts
import { state } from '@sharpichka/sdk/state';
const cooldown = state.createCooldownStore({
  maxEntries: 100, maxSeconds: 60, overflow: 'deny',
  clock: () => Date.now(),
});
cooldown.check('channel-a', 'demo', 10, 'user-42'); // true; до истечения следующие вызовы false
```

| Фабрика | Настройки и операции |
| --- | --- |
| `createCooldownStore` | maxEntries, maxSeconds, overflow, необязательные clock и normalizeSubject; check(scope,key,seconds,subject?), remaining, reset, size |
| `createVoteStore` | минимальный/максимальный/стандартный TTL, maxPolls, лимиты участников, clock/нормализация/ошибка переполнения; cast, count, reset |
| `createRateLimiter` | maxEvents, windowMs, maxScopes, clock; tryAcquire(scope) |
| `createScheduler` | явный TimerHost, парсер длительности, границы периодов, maxJobsPerScope, обработка ошибок; every, after, cancel, cancelAll, list |
| `createDeadlineScheduler` | enabled, парсер, границы периодов, maxJobs/maxTicks, часы/ошибки; add, start, take, complete, nextDelay, cancel, cancelAll, list |

Планировщик таймеров инвалидирует отменённые callback и отклоняет бесконечные интервалы. Книга сроков не хранит callback и не запускает таймер: хост управляет исполнением и подтверждает только одно ожидающее событие. Хост обязан проверять область ресурса и полномочия. Хранилища существуют в экземпляре и не сохраняются при перезапуске. Продуктовые квоты и коды ошибок задаёт закрытая интеграция.
