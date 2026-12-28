# Sharpy SDK — Developer Wiki

[English](#english) · [Русский](#русский)

## English

The SDK offers typed, object-oriented service objects for the Sharpy developer platform. A service object is a convenient client-side abstraction: it never replaces host authorization or moderation.

Choose the surface:

| Guide | What it covers |
| --- | --- |
| [Getting started](Getting-started.md) | Node, TypeScript, repository installation, build, first imports |
| [Activities SDK](Activities.md) | Fluent activity manifest builder, exact Git package metadata, season windows |
| [Console SDK](Console.md) | Typed script context, hook catalog, sandbox declarations, local testing |
| [Panels SDK](Panels.md) | Worker handshake, view builder, scopes, broker lifecycle |
| [Bot SDK](Bot.md) | Dedicated Node connector, assignment polling, presence, event reporting |
| [Tricks SDK](Tricks.md) | Local desktop pairing and bounded game telemetry |
| [Security and review](Security.md) | Trust boundaries, scope consent, immutable revisions, author responsibilities |
| [API reference](Reference.md) | Public classes, service methods, result types |
| [Troubleshooting and migration](Troubleshooting.md) | Known errors, testing, migration to object-oriented API |

### Status

Package version 0.1.0; manifest/protocol version 1. SDK tests are not proof that a live provider, game, or browser sandbox is available. The module-specific pages explain which integration is available and which requires future host support.

## Русский

SDK предоставляет типизированные объектно-ориентированные сервисы для разработчиков Sharpy. Сервисные объекты упрощают работу с API, но не заменяют авторизацию, модерацию или изоляцию основного приложения.

| Раздел | Содержание |
| --- | --- |
| [Быстрый старт](Getting-started.md#русский) | Node, TypeScript, подключение репозитория, импорты |
| [Activities SDK](Activities.md#русский) | Конструктор манифеста активности, GMT/UTC-расписание, импорт Git |
| [Console SDK](Console.md#русский) | Хуки, типы сценариев, справочник возможностей интерпретатора |
| [Panels SDK](Panels.md#русский) | Worker, конструктор интерфейса, разрешения, запросы |
| [Bot SDK](Bot.md#русский) | Серверный коннектор, назначения, события и присутствие бота |
| [Tricks SDK](Tricks.md#русский) | Локальное сопряжение и диагностические игровые события |
| [Безопасность и модерация](Security.md#русский) | Границы ответственности, ревью, согласие |
| [Справочник API](Reference.md#русский) | Классы, методы и типы результатов |
| [Ошибки и миграция](Troubleshooting.md#русский) | Решение проблем, переход на объектный стиль |

Версия пакета 0.1.0, версия манифеста и протокола 1. Результаты SDK-тестов не означают, что конкретная интеграция уже развернута на production. Смотрите статус каждого SDK.
