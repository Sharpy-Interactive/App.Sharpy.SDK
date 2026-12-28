import { exact, record } from './core.js';

const GAME_EVENTS = ['game.started', 'game.ended', 'game.achievement'] as const;
export type GameEvent = typeof GAME_EVENTS[number];
export interface GamePreviewConfig { version: 1; port: number; token: string }
function parseGamePreviewConfig(input: unknown): GamePreviewConfig | null {
  const item = record(input);
  if (!item || !exact(item, ['version', 'port', 'token']) || item['version'] !== 1 ||
    typeof item['port'] !== 'number' || !Number.isInteger(item['port']) || item['port'] < 1 || item['port'] > 65535 ||
    typeof item['token'] !== 'string' || item['token'].length !== 64 || !/^[a-f0-9]{64}$/.test(item['token'])) return null;
  return { version: 1, port: item['port'], token: item['token'] };
}
export interface GamePreviewOptions {
  /** Test-only transport override. Fixed loopback URL is still constructed internally. */
  fetch?: typeof globalThis.fetch;
  now?: () => number;
}

/** Native Universal SDK v1 diagnostic telemetry. Accepted = local journal append only. */
export class TricksClient {
  #config: GamePreviewConfig;
  #fetch: typeof globalThis.fetch;
  #now: () => number;
  #started: number;
  #sequence = 0;
  #last = -Infinity;
  #closed = false;
  #busy = false;

  /** Takes a temporary config issued by the paired desktop. Never supply browser/user data. */
  constructor(config: unknown, options: GamePreviewOptions = {}) {
    const runtime = globalThis as typeof globalThis & { process?: { versions?: { node?: string } } };
    if (typeof globalThis.window !== 'undefined' || !runtime.process?.versions?.node) throw new Error('server_only');
    const checked = parseGamePreviewConfig(config);
    if (!checked) throw new Error('invalid_game_preview_config');
    this.#config = checked;
    this.#fetch = options.fetch ?? globalThis.fetch;
    this.#now = options.now ?? (() => performance.now());
    this.#started = this.#now();
    if (!Number.isFinite(this.#started)) throw new Error('invalid_game_preview_clock');
    Object.freeze(this);
  }

  getSupportedEvents(): readonly GameEvent[] { return [...GAME_EVENTS]; }
  reportStarted(): Promise<boolean> { return this.reportEvent('game.started'); }
  reportEnded(): Promise<boolean> { return this.reportEvent('game.ended'); }
  reportAchievement(): Promise<boolean> { return this.reportEvent('game.achievement'); }

  async reportEvent(event: GameEvent): Promise<boolean> {
    if (!GAME_EVENTS.includes(event)) throw new Error('unsupported_game_event');
    const tick = this.#now();
    if (this.#closed || this.#busy || this.#sequence >= 64 || !Number.isFinite(tick) || tick < this.#started ||
      tick - this.#started >= 180000 || tick - this.#last < 1000) return false;
    this.#busy = true;
    this.#last = tick;
    const body = JSON.stringify({ version: 1, sequence: ++this.#sequence, event, auth: { token: this.#config.token } });
    try {
      const response = await this.#fetch('http://127.0.0.1:' + this.#config.port + '/sdk/v1/events', {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { 'content-type': 'application/json', connection: 'close' },
        signal: AbortSignal.timeout(1500), body,
      });
      // No retries and no response body/credentials are exposed.
      await response.body?.cancel().catch(() => undefined);
      return !this.#closed && response.status === 204;
    } catch { return false; }
    finally { this.#busy = false; }
  }

  close(): void {
    this.#closed = true;
    this.#config.token = '';
  }
}

export class TricksService {
  connect(config: unknown, options?: GamePreviewOptions): TricksClient { return new TricksClient(config, options); }
}
export const sharpy = Object.freeze({ tricks: Object.freeze(new TricksService()) });
