# Activities SDK

[← Главная документации](Home.md) · [English](../en/Activities.md)

Активности — интерактивные интерфейсы, открываемые хостом активностей сайта. SDK строит и проверяет метаданные. Он не активирует импортированный пакет и не выполняет Git-исходники.

## Создание и просмотр активности

```ts
import { sharpy } from '@sharpichka/sdk/activities';

const activity = sharpy.activities.newActivity('winter-puzzle')
  .setName({ ru: 'Зима', en: 'Winter', uk: 'Зима', be: 'Зіма' })
  .setDescription({ ru: 'Пазл', en: 'Puzzle', uk: 'Пазл', be: 'Пазл' })
  .setEntrypoint('dist/activity.js')
  .setViews(['overview', 'game'])
  .setImmersiveViews(['game'])
  .setRequiresAccount(true)
  .setPermanent()
  .build();

console.log(activity.getId(), activity.getName('ru'));
const json = JSON.stringify(activity, null, 2);
```

Для сезонной доступности используйте `setSeasonal(startsAt, endsAt)` с полуоткрытым интервалом UTC: начало включено, конец исключён. `isAvailable(account, now?)` определяет локальную доступность, но не права доступа.

`sharpy.activities.openManifest(input)` проверяет данные или выбрасывает `invalid_activity_manifest`. `tryOpenManifest(input)` возвращает null для неверного манифеста и удобен в формах. `activity.toJSON()` возвращает независимую копию: её изменение не влияет на Activity.

## Манифест v1

| Поле | Ограничения |
| --- | --- |
| `schemaVersion` | Числовой литерал 1 |
| `sdkVersion` | Строковый литерал "1" |
| `id` | ASCII slug в нижнем регистре, начинается с буквы, 1–64 символа; резервирование ID определяется хостом |
| `name` | Четыре непустые строки ru/en/uk/be, до 100 символов каждая |
| `description` | Те же четыре локали, до 1000 символов каждая |
| `entrypoint` | Относительный путь JS/ESM до 240 символов и 8 компонентов, окончание .js/.mjs; без URL, выхода из каталога, escapes и query |
| `views` | 1–32 уникальных идентификатора, `overview` обязателен |
| `immersiveViews` | Необязательное уникальное подмножество `views` |
| `requiresAccount` | Boolean |
| `availability` | `{kind:'permanent'}` или `{kind:'seasonal',startsAt,endsAt}` с реальными каноническими UTC-датами и началом раньше конца |

Разрешены только точные ключи; дополнительных исполняемых настроек нет. Не помещайте секреты в пути, строки или манифест. Управляющие и переопределяющие направление текста символы отклоняются. Поместите [пример манифеста](../../../examples/sharpy.activity.json) в корень репозитория как `sharpy.activity.json`.

## Шаблон и жизненный цикл импорта

1. Создайте проект из [Template.Sharpy.Activity](https://github.com/Sharpy-Interactive/Template.Sharpy.Activity) через **Use this template**, следуйте его README и выполните сборку в доверенном окружении разработки. Не полагайтесь на выполнение произвольных Git-скриптов сборки на хосте.
2. Закоммитьте манифест и подготовленные файлы. Укажите точную неизменяемую ревизию.
3. В процессе администратора/импорта Sharpy метаданные и идентичность источника проверяются до рассмотрения активности на модерации.
4. Черновик или импортированная запись не является публичной активацией. Исполнять импортированный код вправе только хост с принудительной изоляцией и проверенными разрешениями.
5. Текущий импорт ограничен метаданными и разрешёнными репозиториями организации. Персональный fork — рабочая область разработки, а не автоматически допустимый источник импорта.
6. Приватный каталог хоста управляет именами, зарезервированными ID, состоянием, deep links и допуском. Импортированный манифест сам по себе не заменяет существующую активность и не выдаёт право выполнения.

Разработчики доверенных встроенных модулей могут изучить тип `NativeActivityViewProps`. Он отражает контракт доверенного хоста, а не внешний интерфейс для получения данных аккаунта.

### Декларация сети (0.4.0)

`setNetwork({images: ['https://example.com/image.png'], media: [], http: [{url: 'https://example.com/api', methods: ['GET']}]})` задаёт предлагаемые белые списки на проверку; `clearNetwork()` удаляет декларацию. Если поле отсутствует, доступ запрещён по умолчанию, JSON v1 сохраняет прежний формат. `getNetwork()` возвращает защитную копию (пустые списки при отсутствии). Как у панелей: точные канонические HTTPS URL без учётных данных и фрагментов, уникальные адреса, максимум 20 на категорию, для HTTP только GET/POST. Декларация не выдаёт доступа к сети; импортируемые активности остаются метаданными до отдельного допуска хостом. Изоляция, CSP, проверка адресов и авторизация брокера обязательны.

### SDK размещённого Worker v1 (0.5.0)

Проверенный инвентарь пакета `sharpy.activity.package.json` может объявлять `runtime: sharpy.activities.worker.runtime` (точно `{kind:'hosted-worker-v1'}`). Старый манифест активности v1 не меняется. Допуск исполняемого неизменяемого артефакта определяет хост; SDK не выдаёт разрешения. Соберите один классический worker-скрипт без runtime-импортов, DOM, сети, данных аккаунта и прав на выдачу достижений.

```ts
import { sharpy, type ActivityWorkerTransport } from '@sharpichka/sdk/activities';
const port: ActivityWorkerTransport = { postMessage: message => self.postMessage(message), onmessage: null };
self.addEventListener('message', event => port.onmessage?.(event));
const worker = sharpy.activities.worker;
worker.createApp(port, {
  onInit(context, app) {
    app.render(worker.view().addHeading(context.view).addButton('start', 'Начать'));
  },
  onPress(id, app) {
    if (id === 'start') app.render(worker.view().addText('Начато'));
  },
});
```

- Хост → Worker: `{kind:'init',context:{activityId,view}}` (один раз) и `{kind:'event',id,action:'press'}`.
- Worker → хост: только `{kind:'render',view}`. Узлы: обычный текст, заголовок, колонка, строка, кнопка с необязательным disabled. Общие ограниченные правила представления панелей, без медиа, запросов и scope. Просроченные/отключённые или параллельные нажатия игнорируются; некорректная или повторная инициализация закрывает приложение. Вложение: `addNode(worker.view('row'))`.
- `getContext()` даёт неизменяемую пару activityId/view, без личности пользователя. `close()` отсоединяет локальный транспорт; хост завершает Worker. Белые списки сети в метаданных не активируют сеть в этой версии.
- `parseActivityWorkerRuntime`, `parseActivityHostMessage`, `parseActivityWorkerMessage` — валидаторы. Хост самостоятельно обеспечивает изоляцию, лимиты, модерацию, неизменяемый digest, lease и авторизацию. `isActivityAvailable(manifest, account, now?)` проверяет только общие условия по UTC. Зарезервированные имена и политика видимости относятся к приватному каталогу хоста.
