# Panels SDK

[Wiki home](Home.md) · [Русский](#русский)

## English

Panel Worker packages run only under the host's reviewed isolation mechanism. Bundle your Worker into a classic JavaScript file. Keep the exact declared permissions, network allowlist, source digest, and reviewed panel heights in the panel package metadata. The SDK is a worker-side client, not the sandbox itself.

### Connect and render

```ts
import { Panels, type PanelTransport } from '@sharpichka/sdk/panels';

const panel = Panels.connect(self as unknown as PanelTransport, {
  permissions: ['profile:public:read', 'playlists:public:count:read'],
  network: { images: [], media: [], http: [] },
  onInit(context, app) {
    app.render(Panels.newStack()
      .addHeading(context.profile?.login ?? 'Guest')
      .addButton('count', 'Count playlists'));
  },
  async onPress(id, app) {
    if (id !== 'count') return;
    try {
      const result = await app.getData('playlists:public:count:read');
      app.render(Panels.newStack().addText(String(result.count)));
    } catch {
      app.render(Panels.newStack().addText('Unavailable'));
    }
  },
});
```

[Complete worker example](../../examples/panel-worker.ts). `PanelViewBuilder` supports `newStack()` and `newRow()` from the service, then fluent `addHeading(text)`, `addText(text)`, `addButton(id,label,disabled?)`, `addImage(url,alt)`, `addMedia(url,label)`, and `addNode(nested)`. `build()` returns a copy in the existing protocol. Use unique button IDs and supply accessible labels.

The tree has a maximum of 64 nodes, depth 6, 16 children per group, 8000 accumulated text characters, 1000 characters for text and headings, 128 for button/labels, 256 for image alt. Further host serialization/size limits may be stricter. Arbitrary HTML, raw links, script nodes and custom components are not part of this protocol.

### Context and scopes

`app.getContext()` contains validated `layoutMode` ('list' or 'grid') and only context fields granted by the host. Missing fields are omitted. `hasDeclaredScope()` checks your declaration, not the current authenticated grant. `Panels.getScopes()` and `getSensitiveScopes()` support local manifest tooling.

| Scope | Data |
| --- | --- |
| `profile:public:read` | `context.profile.login` |
| `ui:theme:read` | `context.theme` |
| `ui:locale:read` | `context.locale` |
| `profile:connected-platforms:read` | up to four public platform names |
| `playlists:public:count:read` | public playlist count |
| `achievements:showcase:count:read` | showcase achievement count |
| `cards:showcase:count:read` | showcase card count |
| `blog:posts:public:count:read` | public post count |
| `blog:posts:public:titles:read` | up to five public post titles |
| `catalog:extensions:public:read` | total and up to five public listing titles/descriptions |
| `playlists:owner:count:read` | sensitive owner-only aggregate playlist count |
| `blog:drafts:count:read` | sensitive owner-only aggregate draft count |

Sensitive scopes require a developer explanation of why and where the data is used, moderator approval, the exact version's consent, and owner context. The SDK never gives email, tokens, private messages, arbitrary contacts, or private playlist contents. Public aggregate scopes are not carte blanche OAuth scopes.

### Host broker

`app.getData(scope)` sends a request to the reviewed host. The request ID is bound to the exact response scope. Responses with extra fields or a different scope fail. Pending broker calls are limited to four and a maximum of 60 attempts in a lifecycle. Local timeout is 10 seconds.

`app.requestHttp(url, method='GET', body?)` only permits exact canonical HTTPS URLs and reviewed GET/POST methods. Body, when present, must be a JSON string ≤16 KiB for POST. Valid response is `{mime:'application/json'|'text/plain',text:string}` bounded to 512 KiB. No direct fetch fallback. A runtime with any sensitive scope cannot make network calls.

Images/media must use exact URLs declared in their own network arrays. The host resolves them through its reviewed broker, not arbitrary developer DOM or network capabilities.

### Handshake and lifecycle

- The trusted sandbox sends one `init` with bounded context. A second init or malformed context closes the client.
- Rendering sends `{kind:'render',view:...}`; a button press is accepted only if it matches an enabled rendered button ID.
- Requests use `kind:'scope'` or `'request'` and unique IDs.
- The host responds with `kind:'response'`, ID, success and bounded result or denial.
- Late or duplicate replies are ignored. `close()` detaches the callback and rejects pending requests.
- The host owns session revocation, visibility policy, lease renewal, package validation and Worker termination. SDK close is not an authoritative revocation or host-side security action.

## Русский

SDK панели работает внутри выданного хостом проверенного Worker. Скомпилируйте исходник в один classic JavaScript Worker, подготовьте манифест с указанными разрешениями, точными сетевыми адресами и высотами панели. Не подключайте SDK к произвольному окну.

`Panels.connect(transport, options)` возвращает `PanelApp`. В обработчики `onInit(context, app)` и `onPress(id, app)` приходит тот же объект. `Panels.newStack()`/ `newRow()` создаёт строитель интерфейса. Добавляйте элементы цепочкой вызовов, затем передайте строитель в `app.render()`.

Из контекста доступны только разрешённые layout, тема, локаль и публичный логин. Для остальных данных используются конечные скоупы из таблицы. Чувствительные скоупы требуют обязательного объяснения разработчика, модерации, согласия пользователя и серверной проверки владельца; с ними сетевые вызовы запрещены.

`getData(scope)` получает строго типизированный ответ брокера. `requestHttp()` поддерживает только заявленные точные HTTPS URL и методы GET/POST. Прямых запросов в сеть, произвольных iframe и HTML нет. До четырёх одновременных запросов, до 60 попыток за сессию. При закрытии `app.close()` завершает локальные ожидания; принудительное завершение Worker принадлежит хосту.
