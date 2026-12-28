# Security, capability boundaries and review

[Wiki home](Home.md) · [Русский](#русский)

## English

### Security model

The SDK is not the security boundary. Its checks are local defensive validation. The reviewed Sharpy host, server authorization, isolated workers, signed/immutable package versions where applicable, consent and moderation must independently enforce access.

| Boundary | SDK behavior | Host responsibility |
| --- | --- | --- |
| Activities | Strict manifest, no Git execution | Review immutable revision, admit only isolated approved executable package |
| Console | Typed declarations and finite names; local callback testing | AST interpretation, context access, authorization, quotas and sandboxed capabilities |
| Panels | One init, DTO validation, finite scope/network requests | Worker isolation, permission review, session/package leases, revocation and broker enforcement |
| Bot | Dedicated server credential; fixed routes | Per-bot authorization, active installations, rate limits |
| Tricks | Fixed local receiver; finite diagnostic events | Pairing, local consent, temporary grant, sequence and lifetime checks |

### Activity package review

An imported Git URL or metadata manifest is not a trusted package. Use immutable commit references and review content separately from listing metadata. Do not execute arbitrary repository install scripts or import mutable remote resources into the platform. Keep any host integration gated until isolation is established. An external activity may not overwrite reserved host IDs.

### Panels

Declare only exact required permissions. Public context does not grant credentials or permission to inspect arbitrary accounts. Sensitive aggregate scopes require justification and review, explicit consent, and owner-bound runtime authorization; they are not OAuth credentials. With such a scope, network is disabled. Media/network destinations require reviewed exact URLs/methods. Arbitrary live iframe or hidden code fallback must not be added.

Test responsive list/grid modes, labels, loading/error states, and close/reopen behavior. Be transparent about data and permissions. Do not use misleading UI to collect account credentials. Do not place secret values in profile labels or logs. If a browser cannot enforce isolation, do not bypass the host gate.

### Console

Use the host's wrapped capabilities only. Never call privileged methods directly or attempt to escape the interpreter. `Console.getSandboxMembers()` is a finite list for host developers, not a way to inject new services. A local helper does not establish server identity. Preview and actual execution roles must remain separate.

### Bots and game adapters

Keep dedicated bot credentials and temporary game tokens on trusted local/server processes. They are never accepted as public browser data. Rotate/revoke credentials using approved platform controls after suspected disclosure. Don't collect other users' OAuth tokens. Keep telemetry limited to allowed event types and appropriate non-sensitive details.

### Reporting issues

Prefer minimal synthetic reproductions and include the SDK version, relevant surface, actual observed error, and expected behavior. Never include a real token, cookie, personal payment data, private URL, raw production logs or an account's identifying data in a public report. Sensitive vulnerabilities should be reported via a private channel provided by the project owner.

## Русский

SDK не является границей безопасности. Истинная авторизация поступает только от платформы: модерация, подтверждённая неизменяемая версия, серверные проверки, изоляция, согласие владельца и ограниченный жизненный цикл.

- Activities: Git-импорт проверяет метаданные, но сам не выполняет код. Никаких произвольных команд сборки в доверенном серверном контексте.
- Console: конечный набор уже изолированных возможностей интерпретатора. Локальный тест не создаёт права в production.
- Panels: только точные скоупы, подтверждение пользователя, обязательное объяснение и проверка чувствительных разрешений, строгие белые списки сети.
- Bots: отдельные серверные credential на конкретного бота, проверка назначенных каналов при каждом вызове.
- Tricks: временное локальное согласие и сопряжение; только диагностические события, без исполнительных возможностей.

Подыскивайте минимальное воспроизведение проблемы на синтетических данных. Публичный отчёт не должен содержать пароли, cookies, токены, личные данные, приватные URL или необработанные логи. Чувствительные проблемы передавайте владельцу проекта через разрешённый приватный канал.
