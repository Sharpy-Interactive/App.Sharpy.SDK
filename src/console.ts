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
  track: ['Track', ['track']],
  queue: ['Queue', ['queue']],
  player: ['Player', ['player']],
  user: ['User', ['user']],
  reward: ['Reward', ['reward']],
  blacklist: ['Blacklist', ['blacklist']],
  bot: ['Bot', ['bot']],
  suggestions: ['Suggestions', ['suggestions']],
  sounds: ['Sounds', ['sounds']],
  http: ['Http', ['http']],
  points: ['Points', ['points']],
  kv: ['Kv', ['storage', 'local']],
  utils: ['Utils', ['utils']],
  cooldown: ['Cooldown', ['cooldown']],
  command: ['CommandApi', ['command']],
  chat: ['Chat', ['chat']],
  schedule: ['Schedule', ['schedule']],
  ui: ['Ui', ['ui']],
  perms: ['Perms', ['perms']],
  votes: ['Votes', ['votes']],
  params: ['Record<string, unknown>', ['runtime', 'params']],
  settings: ['Record<string, unknown>', ['runtime', 'settings']],
  event: ['HookEvent | null', ['runtime', 'event']],
  message: ['ChatMessage | null', ['runtime', 'message']],
  sleep: ['(ms: number) => Promise<void>', ['runtime', 'sleep']],
  t: ['(key: string, params?: Record<string, string | number>) => string', ['runtime', 't']],
} as const;
export type ConsoleSandboxSource = keyof typeof CONSOLE_SANDBOX_TYPES;
export type ConsoleSandboxBinding = { readonly source: ConsoleSandboxSource; readonly path: readonly string[] };
/** Virtual module names are resolved only by a trusted hosted Console interpreter. */
export type ConsoleSandboxModule = { readonly specifier: string; readonly path: readonly string[] };
const CONSOLE_SANDBOX_SOURCES = Object.keys(CONSOLE_SANDBOX_TYPES) as ConsoleSandboxSource[];
const CONSOLE_SANDBOX_ROOTS = [...new Set(CONSOLE_SANDBOX_SOURCES.map(source => CONSOLE_SANDBOX_TYPES[source][1][0]))];

function declarationLines(prefix: readonly string[] = [], level = 1): string[] {
  const groups = new Set<string>();
  const lines: string[] = [];
  const pad = '  '.repeat(level);
  for (const source of CONSOLE_SANDBOX_SOURCES) {
    const [type, path] = CONSOLE_SANDBOX_TYPES[source];
    if (prefix.some((segment, i) => segment !== path[i])) continue;
    const name = path[prefix.length];
    if (!name) continue;
    if (path.length === prefix.length + 1) lines.push(pad + 'readonly ' + name + ': ' + type + ';');
    else if (!groups.has(name)) {
      groups.add(name);
      lines.push(pad + 'readonly ' + name + ': {', ...declarationLines([...prefix, name], level + 1), pad + '};');
    }
  }
  if (prefix.length === 1 && prefix[0] === 'runtime') {
    for (const hook of LOWCODE_HOOKS) {
      lines.push(pad + 'readonly ' + hook + ': HookListener<"' + hook + '">;');
    }
  }
  return lines;
}
function moduleDeclaration(root: string): string {
  const direct = CONSOLE_SANDBOX_SOURCES.find(source => {
    const path = CONSOLE_SANDBOX_TYPES[source][1];
    return path.length === 1 && path[0] === root;
  });
  const type = direct ? CONSOLE_SANDBOX_TYPES[direct][0] : '{\n' + declarationLines([root], 2).join('\n') + '\n  }';
  return 'declare module "@sharpichka/sdk/' + root + '" {\n  const value: ' + type + ';\n  export default value;\n}';
}
const SANDBOX_DECLARATIONS = DOMAIN_DTS +
  '\n/** Per-run hook listener. Registration never persists beyond this script run. */\n' +
  'type HookCallback<K extends keyof HookEventMap> = (event: Extract<HookEvent, { name: K }>) => unknown | Promise<unknown>;\n' +
  'interface HookListener<K extends keyof HookEventMap> {\n' +
  '  addListener(callback: HookCallback<K>): void;\n' +
  '  removeListener(callback: HookCallback<K>): void;\n' +
  '  hasListener(callback: HookCallback<K>): boolean;\n}\n' +
  CONSOLE_SANDBOX_ROOTS.map(moduleDeclaration).join('\n') + '\n';

export class RuntimeService {
  getSandboxBindings(): readonly ConsoleSandboxBinding[] {
    return CONSOLE_SANDBOX_SOURCES.map(source => ({ source, path: [...CONSOLE_SANDBOX_TYPES[source][1]] }));
  }
  getSandboxModules(): readonly ConsoleSandboxModule[] {
    return CONSOLE_SANDBOX_ROOTS.map(root => ({ specifier: '@sharpichka/sdk/' + root, path: [root] }));
  }
  getSandboxDeclarations(): string { return SANDBOX_DECLARATIONS; }

  getHookNames(): readonly LowCodeHookName[] { return [...LOWCODE_HOOKS]; }
  newScript<R>(script: (context: Readonly<ConsoleContext>) => R): ConsoleScript<R> {
    return new ConsoleScript(script);
  }
}
export default Object.freeze(new RuntimeService());
