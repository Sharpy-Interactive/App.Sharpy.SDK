export const DOMAIN_DTS = `
/**
 * # SHARPY LOW-CODE API DECLARATIONS (api.d.ts / api.d.js)
 *
 * **[EN]** Complete API interface declarations for stream player, track queue, chat bot, sound effects, and external HTTP network requests in strict camelCase.
 * **[RU]** Декларации API для управления плеером стрима, очередью треков, чат-ботом, звуковыми эффектами и внешними HTTP-запросами в строгом camelCase.
 */

/**
 * ### Track Interface / Интерфейс Track
 *
 * **[EN]** Information object representing an ordered or currently playing media track.
 * **[RU]** Объект информации о заказанном или проигрываемом медиа-треке.
 */
declare interface Track {
  /**
   * **id**
   *
   * **[EN]** Unique system identifier of the track.
   * **[RU]** Уникальный системный идентификатор трека.
   */
  readonly id: string;

  /**
   * **title**
   *
   * **[EN]** Title of the track or video name.
   * **[RU]** Название композиции или видеоролика.
   */
  readonly title: string;

  /**
   * **artist**
   *
   * **[EN]** Name of the artist, channel, or video author.
   * **[RU]** Имя исполнителя, название канала или автора видео.
   */
  readonly artist: string;

  /**
   * **durationSeconds**
   *
   * **[EN]** Total duration of the track in seconds.
   * **[RU]** Полная длительность трека в секундах.
   */
  readonly durationSeconds: number;

  /**
   * **requestedBy**
   *
   * **[EN]** Username of the viewer who ordered this track.
   * **[RU]** Логин зрителя, оформившего заказ этого трека.
   */
  readonly requestedBy: string;

  /**
   * **url**
   *
   * **[EN]** Direct web link or source URL (YouTube, Twitch, Direct MP3).
   * **[RU]** Прямая веб-ссылка на источник (YouTube, Twitch, Direct MP3).
   */
  readonly url: string;

  /**
   * **platform**
   *
   * **[EN]** Source platform name (e.g. \`"youtube"\`, \`"twitch"\`, \`"direct"\`).
   * **[RU]** Имя платформы источника (например: \`"youtube"\`, \`"twitch"\`, \`"direct"\`).
   */
  readonly platform?: string;

  /**
   * **thumbnailUrl**
   *
   * **[EN]** URL of the track thumbnail or video preview picture.
   * **[RU]** URL обложки или картинки превью видеоролика.
   */
  readonly thumbnailUrl?: string;

  /**
   * **youtubeId**
   *
   * **[EN]** YouTube video ID (if applicable).
   * **[RU]** Идентификатор видео на YouTube (если применимо).
   */
  readonly youtubeId?: string;

  /**
   * **hasKeyword**
   *
   * **[EN]** Checks if track title or artist contains a substring (case-insensitive).
   * **[RU]** Проверяет, содержит ли название или имя артиста подстроку (без учета регистра).
   *
   * @param keyword Подстрока для поиска в названии или исполнителе
   * @returns \`true\`, если ключевое слово найдено, иначе \`false\`
   */
  hasKeyword(keyword: string): boolean;

  /**
   * **hasKeywords**
   *
   * **[EN]** Checks if track matches at least one keyword from list.
   * **[RU]** Проверяет наличие хотя бы одного ключевого слова из массива.
   *
   * @param keywords Массив подстрок для поиска
   * @returns \`true\`, если найдено хотя бы одно совпадение
   */
  hasKeywords(keywords: string[]): boolean;

  /**
   * **skip**
   *
   * **[EN]** Skips the currently playing track with optional reason in logs.
   * **[RU]** Пропускает текущий проигрываемый трек с указанием причины в логе.
   *
   * @param reason Опциональная причина пропуска
   */
  skip(reason?: string): void;

  /**
   * **reject**
   *
   * **[EN]** Rejects the track order, preventing play or queue insertion.
   * **[RU]** Отклоняет заказ трека, предотвращая его попадание в очередь или проигрывание.
   *
   * @param reason Опциональная причина отклонения
   */
  reject(reason?: string): void;

  /**
   * **approve**
   *
   * **[EN]** Explicitly approves the track and passes safety filters.
   * **[RU]** Явно одобряет трек и пропускает его через фильтры безопасности.
   */
  approve(): void;
}

/**
 * ### Queue Interface / Интерфейс Queue
 *
 * **[EN]** Controller object for managing the playback track queue.
 * **[RU]** Объект управления очередью треков воспроизведения.
 */
declare interface Queue {
  /**
   * **length**
   *
   * **[EN]** Total number of tracks currently in queue.
   * **[RU]** Общее число треков в очереди.
   */
  readonly length: number;

  /**
   * **getUserTrackCount**
   *
   * **[EN]** Returns number of tracks ordered by a specific viewer.
   * **[RU]** Возвращает количество треков, заказанных конкретным зрителем.
   *
   * @param username Логин зрителя
   * @returns Число треков в очереди от этого зрителя
   */
  getUserTrackCount(username: string): number;

  /**
   * **getTracks**
   *
   * **[EN]** Returns an array of all tracks currently in queue.
   * **[RU]** Возвращает массив всех треков, находящихся в очереди.
   *
   * @returns Массив объектов Track
   */
  getTracks(): Track[];

  /**
   * **addTrack**
   *
   * **[EN]** Adds a track to the end of the queue by URL or search query.
   * **[RU]** Добавляет трек в конец очереди по ссылке или поисковому запросу.
   *
   * @param urlOrQuery Ссылка на трек или поисковый запрос
   * @param requesterName Опциональный логин заказчика
   * @returns \`true\` при успешном добавлении
   */
  addTrack(urlOrQuery: string, requesterName?: string): boolean;

  /**
   * **insertTrack**
   *
   * **[EN]** Inserts a track at a specific index in the queue.
   * **[RU]** Вставляет трек на определенную позицию в очереди.
   *
   * @param index Порядковый индекс вставки
   * @param urlOrQuery Ссылка или запрос
   * @param requesterName Заказчик
   * @returns \`true\` при успехе
   */
  insertTrack(index: number, urlOrQuery: string, requesterName?: string): boolean;

  /**
   * **removeTrackAt**
   *
   * **[EN]** Removes the track at the specified queue index.
   * **[RU]** Удаляет трек по указанному индексу в очереди.
   *
   * @param index Индекс удаляемого трека
   */
  removeTrackAt(index: number): void;

  /**
   * **moveTrack**
   *
   * **[EN]** Moves a track from one queue position to another.
   * **[RU]** Перемещает трек из одной позиции очереди в другую.
   *
   * @param fromIndex Исходный индекс
   * @param toIndex Целевой индекс
   */
  moveTrack(fromIndex: number, toIndex: number): void;

  /**
   * **clear**
   *
   * **[EN]** Clears all tracks from the queue.
   * **[RU]** Очищает всю очередь воспроизведения.
   */
  clear(): void;

  /**
   * **shuffle**
   *
   * **[EN]** Randomly shuffles the order of tracks in the queue.
   * **[RU]** Случайным образом перемешивает порядок треков в очереди.
   */
  shuffle(): void;

  /**
   * **findTracksByArtist**
   *
   * **[EN]** Finds and returns all tracks in queue matching the artist name.
   * **[RU]** Находит и возвращает все треки в очереди по имени исполнителя.
   *
   * @param artist Имя исполнителя
   * @returns Массив найденных треков
   */
  findTracksByArtist(artist: string): Track[];
}

/**
 * ### Player Interface / Интерфейс Player
 *
 * **[EN]** Controller for the audio playback engine and stream volume.
 * **[RU]** Контроллер аудиодвижка воспроизведения и громкости трансляции.
 */
declare interface Player {
  /**
   * **currentTrack**
   *
   * **[EN]** Currently active track object or null if stopped.
   * **[RU]** Текущий активный трек или null, если плеер остановлен.
   */
  readonly currentTrack: Track | null;

  /**
   * **isPlaying**
   *
   * **[EN]** Indicates whether audio is currently playing.
   * **[RU]** Флаг активности воспроизведения аудио.
   */
  readonly isPlaying: boolean;

  /**
   * **volume**
   *
   * **[EN]** Current player volume from 0.0 to 1.0.
   * **[RU]** Текущая громкость плеера от 0.0 до 1.0.
   */
  readonly volume: number;

  /**
   * **isMuted**
   *
   * **[EN]** Indicates whether audio output is muted.
   * **[RU]** Флаг отключения звука (mute).
   */
  readonly isMuted: boolean;

  /**
   * **playbackRate**
   *
   * **[EN]** Current audio playback speed rate.
   * **[RU]** Текущая скорость воспроизведения аудио.
   */
  readonly playbackRate: number;

  /**
   * **play**
   *
   * **[EN]** Starts or resumes audio playback.
   * **[RU]** Запускает или возобновляет воспроизведение аудио.
   */
  play(): void;

  /**
   * **pause**
   *
   * **[EN]** Pauses audio playback.
   * **[RU]** Приостанавливает воспроизведение аудио.
   */
  pause(): void;

  /**
   * **togglePlay**
   *
   * **[EN]** Toggles between play and pause playback states.
   * **[RU]** Переключает между состояниями воспроизведения и паузы.
   */
  togglePlay(): void;

  /**
   * **setVolume**
   *
   * **[EN]** Sets player volume level from 0.0 to 1.0.
   * **[RU]** Устанавливает громкость плеера от 0.0 до 1.0.
   *
   * @param volume Уровень громкости (0.0 – 1.0)
   */
  setVolume(volume: number): void;

  /**
   * **setMuted**
   *
   * **[EN]** Mutes or unmutes audio output.
   * **[RU]** Отключает или включаем звук плеера.
   *
   * @param muted Флаг заглушения звука
   */
  setMuted(muted: boolean): void;

  /**
   * **seek**
   *
   * **[EN]** Seeks playback position to specified seconds.
   * **[RU]** Перематывает воспроизведение на указанную секунду.
   *
   * @param seconds Позиция в секундах
   */
  seek(seconds: number): void;
}

/**
 * ### User Interface / Интерфейс User
 *
 * **[EN]** Information object about the viewer triggering the script execution.
 * **[RU]** Объект информации о зрителе, инициировавшем выполнение скрипта.
 */
declare interface User {
  /**
   * **username**
   *
   * **[EN]** Twitch username in lowercase.
   * **[RU]** Логин пользователя в Twitch (в нижнем регистре).
   */
  readonly username: string;

  /**
   * **displayName**
   *
   * **[EN]** Original display name of the user with casing.
   * **[RU]** Оригинальное отображаемое имя пользователя.
   */
  readonly displayName: string;

  /**
   * **isSub**
   *
   * **[EN]** Indicates whether the user is a channel subscriber.
   * **[RU]** Флаг платной подписки (Subscriber) на канал.
   */
  readonly isSub: boolean;

  /**
   * **isMod**
   *
   * **[EN]** Indicates whether the user is a chat moderator.
   * **[RU]** Флаг модератора чата.
   */
  readonly isMod: boolean;

  /**
   * **isOwner**
   *
   * **[EN]** Indicates whether the user is the channel owner/streamer.
   * **[RU]** Флаг владельца канала (стримера).
   */
  readonly isOwner: boolean;

  /**
   * **pointsBudget**
   *
   * **[EN]** Current points or currency balance of the user.
   * **[RU]** Текущий баланс баллов или валюты пользователя.
   */
  readonly pointsBudget: number;

  /**
   * **getPoints**
   *
   * **[EN]** Returns the current user points balance.
   * **[RU]** Возвращает актуальный баланс баллов пользователя.
   *
   * @returns Число баллов
   */
  getPoints(): number;

  /**
   * **chargePoints**
   *
   * **[EN]** Charges specified amount of points from user budget.
   * **[RU]** Списывает указанное количество баллов с баланса пользователя.
   *
   * @param amount Количество баллов для списания
   * @returns \`true\` если списание прошло успешно
   */
  chargePoints(amount: number): boolean;

  /**
   * **hasPermission**
   *
   * **[EN]** Checks if user has specific permission key.
   * **[RU]** Проверяет наличие у пользователя определенного права доступа.
   *
   * @param perm Ключ права
   * @returns \`true\` при наличии права
   */
  hasPermission(perm: string): boolean;

  /**
   * **ban**
   *
   * **[EN]** Bans the user from the channel.
   * **[RU]** Банит пользователя на канале.
   *
   * @param reason Причина бана
   * @param durationSeconds Опциональная длительность в секундах
   */
  ban(reason?: string, durationSeconds?: number): void;

  /**
   * **timeout**
   *
   * **[EN]** Timeouts the user for specified seconds.
   * **[RU]** Отправляет пользователя в таймаут на указанное число секунд.
   *
   * @param seconds Длительность таймаута в секундах
   * @param reason Причина таймаута
   */
  timeout(seconds: number, reason?: string): void;
}

/**
 * ### Reward Interface / Интерфейс Reward
 *
 * **[EN]** Information about channel points reward redemption triggering the script.
 * **[RU]** Информация о награде за баллы канала, вызвавшей скрипт.
 */
declare interface Reward {
  /** **[EN]** Reward name. **[RU]** Название награды. */
  readonly name: string;
  /**
   * **[EN]** What the reward is for: 'points' (site points reward), 'twitch' or the assigned action.
   * **[RU]** Назначение награды: 'points' (награда за баллы сайта), 'twitch' или назначенное действие.
   */
  readonly purpose: string;
  /** **[EN]** Mark the redemption as done. **[RU]** Отметить награду выполненной. */
  fulfil(): void;
  /** **[EN]** Reject the redemption and return the points. **[RU]** Отклонить награду и вернуть баллы. */
  reject(reason?: string): void;
  /**
   * **id**
   *
   * **[EN]** Unique reward identifier.
   * **[RU]** Уникальный идентификатор награды.
   */
  readonly id: string;

  /**
   * **title**
   *
   * **[EN]** Title of the reward.
   * **[RU]** Название награды.
   */
  readonly title: string;

  /**
   * **cost**
   *
   * **[EN]** Point cost of the reward.
   * **[RU]** Стоимость награды в баллах.
   */
  readonly cost: number;

  /**
   * **userInput**
   *
   * **[EN]** Text input entered by user upon redemption.
   * **[RU]** Текст, введенный пользователем при заказе награды.
   */
  readonly userInput: string;

  /**
   * **accept**
   *
   * **[EN]** Accepts the reward redemption.
   * **[RU]** Подтверждает (принимает) награду.
   */
  accept(): void;

  /**
   * **refund**
   *
   * **[EN]** Refunds channel points with optional reason.
   * **[RU]** Возвращает баллы пользователю с опциональной причиной.
   *
   * @param reason Причина возврата баллов
   */
  refund(reason?: string): void;
}

/**
 * ### Blacklist Interface / Интерфейс Blacklist
 *
 * **[EN]** Manager for blacklisted tracks and users.
 * **[RU]** Управление черным списком треков и пользователей.
 */
declare interface Blacklist {
  /**
   * **addTrack**
   *
   * **[EN]** Adds a track URL or search query to blacklist.
   * **[RU]** Добавляет трек или поисковый запрос в черный список.
   *
   * @param urlOrQuery Ссылка или запрос трека
   * @param reason Причина внесения в блеклист
   */
  addTrack(urlOrQuery: string, reason?: string): void;

  /**
   * **addUser**
   *
   * **[EN]** Adds a username to blacklist.
   * **[RU]** Добавляет логин зрителя в черный список.
   *
   * @param username Логин пользователя
   * @param reason Причина бана
   */
  addUser(username: string, reason?: string): void;

  /**
   * **removeUser**
   *
   * **[EN]** Removes a username from blacklist.
   * **[RU]** Удаляет пользователя из черного списка.
   *
   * @param username Логин пользователя
   */
  removeUser(username: string): void;

  /**
   * **removeTrack**
   *
   * **[EN]** Removes a track from blacklist.
   * **[RU]** Удаляет трек из черного списка.
   *
   * @param idOrUrl Идентификатор или ссылка трека
   */
  removeTrack(idOrUrl: string): void;

  /**
   * **hasUser**
   *
   * **[EN]** Checks if user is blacklisted.
   * **[RU]** Проверяет, находится ли пользователь в черном списке.
   *
   * @param username Логин пользователя
   * @returns \`true\` если пользователь заблокирован
   */
  hasUser(username: string): boolean;

  /**
   * **hasTrack**
   *
   * **[EN]** Checks if track is blacklisted.
   * **[RU]** Проверяет, заблокирован ли трек.
   *
   * @param urlOrTitle Ссылка или название трека
   * @returns \`true\` если трек в блеклисте
   */
  hasTrack(urlOrTitle: string): boolean;
}

/**
 * ### Bot Interface / Интерфейс Bot
 *
 * **[EN]** Controller for chat messaging, stream title, game name, sound effects, and webhooks.
 * **[RU]** Контроллер отправки сообщений в чат, управления стримом, звуковыми эффектами и вебхуками.
 */
declare interface Bot {
  /**
   * **sendMessage**
   *
   * **[EN]** Sends a message to the Twitch stream chat.
   * **[RU]** Отправляет текстовое сообщение в чат трансляции.
   *
   * @param message Текст сообщения
   */
  sendMessage(message: string): void;

  /**
   * **sendWhisper**
   *
   * **[EN]** Sends a private whisper to a viewer.
   * **[RU]** Отправляет личное сообщение (whisper) зрителю.
   *
   * @param username Логин получателя
   * @param message Текст сообщения
   */
  sendWhisper(username: string, message: string): void;

  /**
   * **playSound**
   *
   * **[EN]** Plays a sound effect on stream.
   * **[RU]** Воспроизводит звуковой эффект на стриме.
   *
   * @param soundId Идентификатор или имя звука
   * @param volume Опциональная громкость (0.0 – 1.0)
   */
  playSound(soundId: string, volume?: number): void;

  /**
   * **notifyStreamer**
   *
   * **[EN]** Sends notification banner to streamer panel.
   * **[RU]** Отправляет всплывающее уведомление на панель стримера.
   *
   * @param message Текст уведомления
   */
  notifyStreamer(message: string): void;

  /**
   * **log**
   *
   * **[EN]** Logs message to script execution console.
   * **[RU]** Выводит сообщение в консоль выполнения скрипта.
   *
   * @param message Текст лога
   */
  log(message: string): void;

  /**
   * **isStreamOnline**
   *
   * **[EN]** Checks if stream is currently live online.
   * **[RU]** Проверяет, идет ли сейчас трансляция на канале.
   *
   * @returns \`true\` если стрим в эфире
   */
  isStreamOnline(): boolean;

  /**
   * **getStreamTitle**
   *
   * **[EN]** Returns current stream title.
   * **[RU]** Возвращает текущее название трансляции.
   *
   * @returns Название стрима
   */
  getStreamTitle(): string;

  /**
   * **setStreamTitle**
   *
   * **[EN]** Sets new stream title.
   * **[RU]** Устанавливает новое название трансляции.
   *
   * @param title Новое название стрима
   */
  setStreamTitle(title: string): void;

  /**
   * **getGameName**
   *
   * **[EN]** Returns current stream game/category name.
   * **[RU]** Возвращает текущую категорию (игру) стрима.
   *
   * @returns Название игры
   */
  getGameName(): string;

  /**
   * **setGameName**
   *
   * **[EN]** Sets stream game/category name.
   * **[RU]** Устанавливает категорию (игру) стрима.
   *
   * @param gameName Название игры
   */
  setGameName(gameName: string): void;

  /**
   * **getCategoryName**
   *
   * **[EN]** Returns current stream category name.
   * **[RU]** Возвращает название категории трансляции.
   *
   * @returns Название категории
   */
  getCategoryName(): string;

  /**
   * **setCategoryName**
   *
   * **[EN]** Sets stream category name.
   * **[RU]** Устанавливает категорию трансляции.
   *
   * @param categoryName Название категории
   */
  setCategoryName(categoryName: string): void;

  /**
   * **sendWebhook**
   *
   * **[EN]** Sends HTTP webhook request with payload.
   * **[RU]** Отправляет HTTP вебхук с переданным JSON-объектом.
   *
   * @param webhookUrl URL вебхука
   * @param payloadOrMessage Тело запроса или сообщение
   * @returns Promise с результатом запроса
   */
  sendWebhook(webhookUrl: string, payloadOrMessage: any): Promise<any>;
}

// Runtime globals are lowercase (see ASTInterpreter globalScope).
// PascalCase names above are types only, not values.
declare const track: Track;
declare const queue: Queue;
declare const player: Player;
declare const user: User;
declare const reward: Reward;
declare const blacklist: Blacklist;
declare const bot: Bot;

/** [EN] Open suggestion board API. [RU] API открытых досок предложки. */
interface Suggestions {
  getBoards(): Promise<Array<{ id: string; slug: string; title: string; kind: string }>>;
  getUrl(slug: string): string;
  getItems(slug: string): Promise<Array<{ id: string; title: string; votes: number; url: string }>>;
}
declare const suggestions: Suggestions;

/** **[EN]** Sound alerts catalogue. **[RU]** Каталог звуковых алертов. */
interface SoundPlayOptions {
  /** Громкость в процентах: 0–100. По умолчанию – громкость сохранённого звука. */
  volume?: number;
  /** Горизонтальное положение звука: -1 слева, 0 в центре, 1 справа. */
  X?: number;
  /** Вертикальное положение звука: -1 снизу, 0 в центре, 1 сверху. */
  Y?: number;
  /** Задержка запуска в миллисекундах: 0–10000. */
  delayMs?: number;
  /** Ограничение длительности в миллисекундах: 100–90000. */
  maxDurationMs?: number;
  /** Прерывать предыдущий звук; по умолчанию true. */
  interrupt?: boolean;
}
interface Sounds {
  play(name: string, options?: SoundPlayOptions): Promise<unknown>;
  playById(id: string, options?: SoundPlayOptions): Promise<unknown>;
  playByName(name: string, options?: SoundPlayOptions): Promise<unknown>;
  search(query: string, page?: number): Promise<unknown>;
  trending(...args: unknown[]): Promise<unknown>;
  detail(id: string): Promise<unknown>;
  recent(): Promise<unknown>;
  category(category: string): Promise<unknown>;
  stopAll(): void;
}

type HttpOptions = RequestInit | Record<string, string>;

/** **[EN]** Sandboxed HTTP client (also available as \`api\`). **[RU]** HTTP-клиент песочницы (также \`api\`). */
interface Http {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  get(url: string, opts?: RequestInit): Promise<Response>;
  getJson(url: string, options?: HttpOptions): Promise<unknown>;
  post(url: string, body?: unknown, opts?: RequestInit): Promise<Response>;
  postJson(url: string, body?: unknown, options?: HttpOptions): Promise<unknown>;
  put(url: string, body?: unknown, opts?: RequestInit): Promise<Response>;
  putJson(url: string, body?: unknown, options?: HttpOptions): Promise<unknown>;
  delete(url: string, opts?: RequestInit): Promise<Response>;
  deleteJson(url: string, options?: HttpOptions): Promise<unknown>;
  patch(url: string, body?: unknown, opts?: RequestInit): Promise<Response>;
  patchJson(url: string, body?: unknown, options?: HttpOptions): Promise<unknown>;
  sendWebhook(webhookUrl: string, payloadOrMessage: unknown): Promise<unknown>;
}

declare const sounds: Sounds;
declare const http: Http;
declare const api: Http;
/** **[EN]** Parameters passed by the trigger (command, hotkey, reward). **[RU]** Параметры запуска. */
declare const params: Record<string, unknown>;
/** **[EN]** Script settings. **[RU]** Настройки скрипта. */
declare const settings: Record<string, unknown>;

/** **[EN]** Track data passed to event hooks. **[RU]** Трек в событиях хуков. */
interface HookTrack {
  id: string;
  title: string;
  artist: string;
  durationSeconds: number;
  requestedBy: string;
  url: string;
  platform: string;
}

/** **[EN]** Payload of each event hook. **[RU]** Данные каждого события. */
interface HookEventMap {
  onChatMessage: {
    message: string;
    username: string;
    displayName: string;
    isOwner: boolean;
    isMod: boolean;
    isVip: boolean;
    isSub: boolean;
    isTest: boolean;
  };
  onTrackRequested: { track: HookTrack; source: string };
  onTrackStart: { track: HookTrack };
  onTrackEnd: { track: HookTrack };
  onDonation: {
    provider: string;
    username: string;
    amount: number;
    currency: string;
    message: string;
    isTest: boolean;
  };
  onRewardRedeemed: {
    rewardId: string;
    title: string;
    cost: number;
    userInput: string;
    username: string;
    displayName: string;
  };
  /** Site channel points reward bought on your channel (it waits in the reward queue). */
  onPointsRedeem: {
    redemptionId: string;
    rewardId: string;
    title: string;
    cost: number;
    userInput: string;
    username: string;
    displayName: string;
  };
}

type HookEvent = {
  [K in keyof HookEventMap]: { readonly name: K; readonly time: number; readonly data: Readonly<HookEventMap[K]> };
}[keyof HookEventMap];

/**
 * **[EN]** Event that started a hook script (file \`on<Event>.bot.js\`, e.g. \`onTrackStart.bot.js\`); null in other scripts.
 * **[RU]** Событие, запустившее скрипт-хук (файл \`on<Событие>.bot.js\`); null в остальных скриптах.
 */
declare const event: HookEvent | null;
/** **[EN]** JSON-serializable value stored in \`kv\`. **[RU]** JSON-значение для \`kv\`. */
type KvValue = string | number | boolean | null | KvValue[] | { [key: string]: KvValue };

/**
 * **[EN]** Per-app key-value storage persisted on the server (only for the app owner).
 * Limits: key ≤ 64 chars \`[A-Za-z0-9_.:-]\`, value ≤ 4 KB JSON, ≤ 100 keys per app, ≤ 50 ops per run.
 * **[RU]** Серверное хранилище ключ-значение приложения (только владелец).
 * Лимиты: ключ ≤ 64 символов \`[A-Za-z0-9_.:-]\`, значение ≤ 4 КБ JSON, ≤ 100 ключей, ≤ 50 операций за запуск.
 */
interface Kv {
  /** Normalized app id (from script path). */
  readonly app: string;
  get<T = KvValue>(key: string, fallback?: T): Promise<T>;
  set(key: string, value: KvValue): Promise<true>;
  delete(key: string): Promise<boolean>;
  /** Read-modify-write counter (not atomic). */
  increment(key: string, by?: number): Promise<number>;
  list(prefix?: string): Promise<Array<{ key: string; value: KvValue }>>;
  clear(): Promise<number>;
}

/** **[EN]** Safe helpers. **[RU]** Безопасные утилиты. */
interface Utils {
  random(min?: number, max?: number): number;
  randomInt(min: number, max: number): number;
  pick<T>(items: readonly T[]): T | undefined;
  shuffle<T>(items: readonly T[]): T[];
  /** true with the given probability in percent. */
  chance(percent: number): boolean;
  clamp(value: number, min: number, max: number): number;
  /** 75 → "1:15", 3725 → "1:02:05". */
  formatDuration(seconds: number): string;
  /** "1h30m" / "90s" / "5m" → seconds. */
  parseDuration(text: string | number): number;
  formatTime(date?: Date | number | string, withSeconds?: boolean): string;
  /** Safe interpolation: \`{user.name}\`, \`{count|0}\`. No code execution. */
  template(text: string, vars?: Record<string, unknown>): string;
  /** Russian plural: plural(5, "трек", "трека", "треков"). */
  plural(count: number, one: string, few: string, many: string): string;
  truncate(text: string, max?: number): string;
}

/** **[EN]** Cooldowns surviving script runs (per app). **[RU]** Кулдауны между запусками. */
interface Cooldown {
  /** true (and starts the cooldown) if allowed; false while active. */
  check(key: string, seconds: number): boolean;
  checkUser(key: string, username: string, seconds: number): boolean;
  /** Seconds left (0 = ready). */
  remaining(key: string, username?: string): number;
  reset(key: string, username?: string): void;
}

interface ParsedCommand {
  name: string;
  args: string[];
  rest: string;
  prefix: string;
}

/** **[EN]** Chat command parser. **[RU]** Разбор команд чата. */
interface CommandApi {
  /** "!sr lofi beats" → { name: "sr", args: ["lofi", "beats"], rest: "lofi beats" }. Quotes group args. */
  parse(text: string, prefix?: string): ParsedCommand | null;
}

/**
 * **[EN]** Rate-limited chat helpers (≤ 5 messages per run, ≤ 20 per 30 s per app).
 * **[RU]** Чат с лимитами (≤ 5 сообщений за запуск, ≤ 20 за 30 сек).
 */
interface Chat {
  send(message: string): boolean;
  /** reply("text") mentions the current user; reply("name", "text") mentions someone. */
  reply(textOrUsername: string, text?: string): boolean;
  mention(username: string): string;
  whisper(username: string, message: string): boolean;
}

interface ScheduledJobInfo {
  id: string;
  kind: 'every' | 'after';
  seconds: number;
  runs: number;
}

/**
 * **[EN]** Timers living after the script ends. Min period 10 s, max 5 jobs per app; re-running the script cancels its jobs.
 * **[RU]** Таймеры после завершения скрипта. Период ≥ 10 сек, ≤ 5 задач; перезапуск скрипта отменяет его задачи.
 */
interface Schedule {
  /** Seconds or "5m"/"1h". maxRuns = 0 → unlimited. */
  every(interval: number | string, fn: () => unknown, maxRuns?: number): string;
  after(delay: number | string, fn: () => unknown): string;
  cancel(id: string): boolean;
  cancelAll(): number;
  list(): ScheduledJobInfo[];
}

/** **[EN]** Widget/app notifications (≤ 3 per run). **[RU]** Уведомления (≤ 3 за запуск). */
interface Ui {
  toast(message: string, type?: 'info' | 'success' | 'warning' | 'error'): boolean;
}

type SandboxRole = 'viewer' | 'sub' | 'mod' | 'owner';

/** **[EN]** Role checks for the user who triggered the script. **[RU]** Проверка роли пользователя. */
interface Perms {
  role(): SandboxRole;
  has(role: SandboxRole): boolean;
  /** Throws if the user lacks the role. */
  require(role: SandboxRole, message?: string): true;
}

interface VoteResult {
  count: number;
  needed: number;
  passed: boolean;
  alreadyVoted: boolean;
}

/** **[EN]** Unique-voter polls (vote-skip etc.). **[RU]** Голосования с уникальными голосами. */
interface Votes {
  cast(key: string, needed: number, username?: string, ttlSeconds?: number): VoteResult;
  count(key: string): number;
  reset(key: string): void;
  /** Vote to skip the current track; skips when the threshold is reached. */
  skip(needed: number): VoteResult;
}

interface PointsCatalog {
  enabled: boolean;
  /** Your plural forms of the points name ("" = default). */
  names: { one: string; few: string; many: string };
  prices: Record<'skip' | 'request' | 'playNext' | 'removeTrack' | 'highlight', { enabled: boolean; cost: number }>;
  rewards: Array<{ id: string; title: string; cost: number }>;
}

/**
 * **[EN]** Site channel points of YOUR channel. The server checks everything: owner only, ≤ 30 writes/min,
 * the balance never goes below zero, one idempotency key = one change. ≤ 20 calls per run.
 * **[RU]** Баллы сайта ВАШЕГО канала. Всё проверяет сервер: только владелец, ≤ 30 изменений в минуту,
 * баланс не уходит в минус, один ключ идемпотентности = одно изменение. ≤ 20 вызовов за запуск.
 */
interface Points {
  balance(login: string): Promise<number>;
  isRegistered(login: string): Promise<boolean>;
  /** key: 1–64 chars [A-Za-z0-9_.:-]; the same key never applies twice. */
  grant(login: string, amount: number, key: string, reason?: string): Promise<{ balance: number; applied: boolean }>;
  deduct(login: string, amount: number, key: string, reason?: string): Promise<{ balance: number; applied: boolean }>;
  catalog(): Promise<PointsCatalog>;
}

declare const points: Points;
declare const kv: Kv;
declare const utils: Utils;
declare const cooldown: Cooldown;
declare const command: CommandApi;
declare const chat: Chat;
declare const schedule: Schedule;
declare const ui: Ui;
declare const perms: Perms;
declare const votes: Votes;
/**
 * **[EN]** Chat message that started a command script (\`*.bot.js\`); null in modules and rewards.
 * **[RU]** Сообщение чата, запустившее команду (\`*.bot.js\`); null в модулях и наградах.
 */
declare interface ChatMessage {
  readonly sender: { readonly username: string; readonly displayName: string; readonly isOwner: boolean };
  /** Unix ms. */
  readonly time: number;
  readonly text: string;
  /** Command without the prefix ("hug"). */
  readonly command: string;
  readonly argsText: string;
  readonly args: readonly string[];
}
declare const message: ChatMessage | null;
/** **[EN]** Pause (≤ 5 s per call, ≤ 10 s per run). **[RU]** Пауза (≤ 5 сек, ≤ 10 сек за запуск). */
declare function sleep(ms: number): Promise<void>;
/** Alias of \`sleep\`. */
declare function wait(ms: number): Promise<void>;
`;
