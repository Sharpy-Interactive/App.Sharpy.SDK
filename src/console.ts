import { LOWCODE_HOOKS, type LowCodeEvent, type LowCodeHookName } from './console-events.js';
import { DOMAIN_DTS } from './console-declarations.js';
export type { LowCodeEvent, LowCodeHookName, LowCodeEventPayloads, LowCodeEventTrack } from './console-events.js';
/**
 * @file Domain API Interfaces for Low-Code Scripting Engine
 * @description Standardized API declarations for streamer domain model in strict camelCase without backward compatibility.
 */

/**
 * Interface representing a media track in queue or playback.
 */
export interface Track {
  /** Unique system identifier of the track */
  id: string;
  /** Title of the track or video name */
  title: string;
  /** Name of the artist, channel, or video author */
  artist: string;
  /** Total duration of the track in seconds */
  durationSeconds: number;
  /** Username of the viewer who ordered this track */
  requestedBy: string;
  /** Direct web link or source URL */
  url: string;
  /** Source platform name (e.g. "youtube", "twitch", "direct") */
  platform?: string;
  /** URL of the track thumbnail or video preview picture */
  thumbnailUrl?: string;
  /** YouTube video ID if applicable */
  youtubeId?: string;
  /** Checks if track title or artist contains a substring (case-insensitive) */
  hasKeyword(keyword: string): boolean;
  /** Checks if track matches at least one keyword from list */
  hasKeywords(keywords: string[]): boolean;
  /** Skips the currently playing track with optional reason */
  skip(reason?: string): void;
  /** Rejects the track order, preventing play or queue insertion */
  reject(reason?: string): void;
  /** Explicitly approves the track and passes safety filters */
  approve(): void;
}

/**
 * Interface representing the playback track queue.
 */
export interface Queue {
  /** Number of tracks currently in queue */
  length: number;
  /** Returns number of tracks ordered by specified username */
  getUserTrackCount(username: string): number;
  /** Returns array of all tracks currently in queue */
  getTracks(): Track[];
  /** Adds a track to the end of the queue */
  addTrack(urlOrQuery: string, requesterName?: string): boolean | Promise<boolean>;
  /** Inserts a track at specific queue index */
  insertTrack(
    index: number,
    urlOrQuery: string,
    requesterName?: string,
  ): boolean | Promise<boolean>;
  /** Removes track at specific queue index */
  removeTrackAt(index: number): void;
  /** Moves track from one index to another */
  moveTrack(fromIndex: number, toIndex: number): void;
  /** Clears all tracks from queue */
  clear(): void;
  /** Shuffles queue order randomly */
  shuffle(): void;
  /** Finds all tracks in queue by specified artist name */
  findTracksByArtist(artist: string): Track[];
}

/**
 * Interface representing the audio player state and controls.
 */
export interface Player {
  /** Currently active track or null if stopped */
  currentTrack: Track | null;
  /** Indicates whether player is actively playing audio */
  isPlaying: boolean;
  /** Current volume level from 0.0 to 1.0 */
  volume: number;
  /** Indicates whether audio is muted */
  isMuted: boolean;
  /** Current playback speed rate */
  playbackRate: number;
  /** Starts or resumes audio playback */
  play(): void;
  /** Pauses audio playback */
  pause(): void;
  /** Toggles between play and pause states */
  togglePlay(): void;
  /** Sets player volume level (0.0 to 1.0) */
  setVolume(volume: number): void;
  /** Sets mute state */
  setMuted(muted: boolean): void;
  /** Seeks player position to specified seconds */
  seek(seconds: number): void;
}

/**
 * Interface representing a Twitch viewer or user executing the script.
 */
export interface User {
  /** Twitch username in lowercase */
  username: string;
  /** Display name of the user */
  displayName: string;
  /** Indicates whether user is a subscriber */
  isSub: boolean;
  /** Indicates whether user is a moderator */
  isMod: boolean;
  /** Indicates whether user is channel owner/streamer */
  isOwner: boolean;
  /** Current points or currency budget balance */
  pointsBudget: number;
  /** Returns current user points balance */
  getPoints(): number;
  /** Charges specified amount of points from user budget */
  chargePoints(amount: number): boolean;
  /** Checks if user has specific permission key */
  hasPermission(perm: string): boolean;
  /** Bans user from stream with reason and duration */
  ban(reason?: string, durationSeconds?: number): void;
  /** Timeouts user for specified seconds */
  timeout(seconds: number, reason?: string): void;
}

/**
 * Interface representing a Twitch Channel Points reward trigger.
 */
export interface Reward {
  /** Unique reward identifier */
  id: string;
  /** Title of the channel reward */
  title: string;
  /** Point cost of the reward */
  cost: number;
  /** User text input submitted with reward redemption */
  userInput: string;
  /** Accepts reward redemption */
  accept(): void;
  /** Refunds channel points with optional reason */
  refund(reason?: string): void;
  /** Reward name (same as title). */
  name?: string;
  /** What the reward is for: 'points' (site points reward), 'twitch', or the assigned action. */
  purpose?: string;
  /** Marks the redemption as done (alias of accept). */
  fulfil?(): void;
  /** Rejects the redemption and returns the points (alias of refund). */
  reject?(reason?: string): void;
}

/** Chat message that started a command script (`*.bot.js` / `*.cmd.js`). */
export interface ChatMessageContext {
  sender: { username: string; displayName: string; isOwner: boolean };
  /** Unix time in ms. */
  time: number;
  /** Full message text. */
  text: string;
  /** Command name without the prefix, e.g. "hug". */
  command: string;
  /** Text after the command. */
  argsText: string;
  /** Words after the command. */
  args: string[];
}

/**
 * Interface representing blacklist rules for users and tracks.
 */
export interface Blacklist {
  /** Adds a track URL or search query to blacklist */
  addTrack(urlOrQuery: string, reason?: string): void;
  /** Adds a username to blacklist */
  addUser(username: string, reason?: string): void;
  /** Removes a username from blacklist */
  removeUser(username: string): void;
  /** Removes a track ID or URL from blacklist */
  removeTrack(idOrUrl: string): void;
  /** Checks if user is blacklisted */
  hasUser(username: string): boolean;
  /** Checks if track is blacklisted */
  hasTrack(urlOrTitle: string): boolean;
}

/**
 * Interface representing the Twitch chat bot and stream controller.
 */
export interface Bot {
  /** Sends a message to the Twitch stream chat */
  sendMessage(message: string): void;
  /** Sends a whisper to a specific viewer */
  sendWhisper(username: string, message: string): void;
  /** Sends notification banner to streamer panel */
  notifyStreamer(message: string): void;
  /** Logs message to script console */
  log(message: string): void;
  /** Checks if stream is currently online */
  isStreamOnline(): boolean;
  /** Returns current stream title */
  getStreamTitle(): string;
  /** Sets new stream title */
  setStreamTitle(title: string): void;
  /** Returns current stream game/category name */
  getGameName(): string;
  /** Sets stream game/category name */
  setGameName(gameName: string): void;
  /** Returns current stream category name */
  getCategoryName(): string;
  /** Sets stream category name */
  setCategoryName(categoryName: string): void;
  /** Sends HTTP webhook request with payload */
  sendWebhook(webhookUrl: string, payloadOrMessage: unknown): Promise<unknown>;
}

/** Read-only suggestion API available to streamer low-code scripts. */
export interface SuggestionsApi {
  getBoards(): Promise<Array<{ id: string; slug: string; title: string; kind: string }>>;
  getUrl(slug: string): string;
  getItems(slug: string): Promise<Array<{ id: string; title: string; votes: number; url: string }>>;
}

/**
 * Domain execution context passed to low-code scripts.
 */
export interface ConsoleContext {
  track?: Track | undefined;
  queue?: Queue | undefined;
  player?: Player | undefined;
  user?: User | undefined;
  reward?: Reward | undefined;
  blacklist?: Blacklist | undefined;
  bot?: Bot | undefined;
  suggestions?: SuggestionsApi | undefined;
  params: Record<string, unknown>;
  settings?: Record<string, unknown>;
  /** Event that triggered a hook script (`on<Event>.bot.js`); absent otherwise. */
  event?: LowCodeEvent | undefined;
  /** Chat message of a command script; absent in other scripts. */
  message?: ChatMessageContext | undefined;
  t?: (key: string, params?: Record<string, string | number>) => string;
}



/** Offline developer helper. Uses the caller's supplied context only; no remote executor. */
export class ConsoleScript<R> {
  #script: (context: Readonly<ConsoleContext>) => R;
  constructor(script: (context: Readonly<ConsoleContext>) => R) {
    if (typeof script !== 'function') throw new TypeError('invalid_console_script');
    this.#script = script;
  }
  run(context: Readonly<ConsoleContext>): R { return this.#script(context); }
}
/** Host may bind only these already sandbox-wrapped capabilities. No host identities or raw services. */

const CONSOLE_SANDBOX_TYPES = {
  track: 'Track', queue: 'Queue', player: 'Player', user: 'User', reward: 'Reward',
  blacklist: 'Blacklist', bot: 'Bot', suggestions: 'Suggestions',
  params: 'Record<string, unknown>', settings: 'Record<string, unknown>',
  event: 'HookEvent | null', message: 'ChatMessage | null', sounds: 'Sounds',
  http: 'Http', api: 'Http', points: 'Points', kv: 'Kv', utils: 'Utils',
  cooldown: 'Cooldown', command: 'CommandApi', chat: 'Chat', schedule: 'Schedule',
  ui: 'Ui', perms: 'Perms', votes: 'Votes',
  sleep: '(ms: number) => Promise<void>', wait: '(ms: number) => Promise<void>',
  t: '(key: string, params?: Record<string, string | number>) => string',
} as const;
export type ConsoleSandboxMember = keyof typeof CONSOLE_SANDBOX_TYPES;
const CONSOLE_SANDBOX_MEMBERS = Object.keys(CONSOLE_SANDBOX_TYPES) as ConsoleSandboxMember[];

const SANDBOX_DECLARATIONS = DOMAIN_DTS + '\n/** Hosted script capabilities. No unscoped domain values or functions. */\n' +
  'declare const Sharpy: { readonly console: {\n' +
  CONSOLE_SANDBOX_MEMBERS.map(member => '  readonly ' + member + ': ' +
    CONSOLE_SANDBOX_TYPES[member] + ';').join('\n') +
  '\n} };\n';

export class ConsoleService {
  getSandboxMembers(): readonly ConsoleSandboxMember[] { return [...CONSOLE_SANDBOX_MEMBERS]; }
  getSandboxDeclarations(): string { return SANDBOX_DECLARATIONS; }

  getHookNames(): readonly LowCodeHookName[] { return [...LOWCODE_HOOKS]; }
  newScript<R>(script: (context: Readonly<ConsoleContext>) => R): ConsoleScript<R> {
    return new ConsoleScript(script);
  }
}
export const Console = Object.freeze(new ConsoleService());
