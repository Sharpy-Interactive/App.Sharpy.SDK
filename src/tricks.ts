import { exact, record } from './core.js';

export const GAME_EVENTS = ['game.started', 'game.ended', 'game.achievement'] as const;
export type GameEvent = typeof GAME_EVENTS[number];
export interface GamePreviewConfig { version: 1; port: number; token: string }
export function parseGamePreviewConfig(input: unknown): GamePreviewConfig | null {
  const item = record(input);
  if (!item || !exact(item, ['version', 'port', 'token']) || item.version !== 1 ||
    typeof item.port !== 'number' || !Number.isInteger(item.port) || item.port < 1 || item.port > 65535 ||
    typeof item.token !== 'string' || item.token.length !== 64 || !/^[a-f0-9]{64}$/.test(item.token)) return null;
  return { version: 1, port: item.port, token: item.token };
}
export interface GamePreviewOptions {
  /** Test-only transport override. Fixed loopback URL is still constructed internally. */
  fetch?: typeof globalThis.fetch;
  now?: () => number;
}
/** Native Universal SDK v1, diagnostic telemetry only. Not a game identity attestation.
 * Accepted = journal append, never execution of game commands or hardware output. */
export function createGamePreview(config: GamePreviewConfig, options: GamePreviewOptions = {}) {
  const runtime = globalThis as typeof globalThis & { process?: { versions?: { node?: string } } };
  if (typeof globalThis.window !== 'undefined' || !runtime.process?.versions?.node) throw new Error('server_only');
  const checked = parseGamePreviewConfig(config);
  if (!checked) throw new Error('invalid_game_preview_config');
  const send = options.fetch ?? globalThis.fetch;
  const now = options.now ?? (() => performance.now());
  const started = now();
  let sequence = 0;
  let last = -Infinity;
  let closed = false;
  let busy = false;
  return Object.freeze({
    async emit(event: GameEvent): Promise<boolean> {
      if (!GAME_EVENTS.includes(event)) throw new Error('unsupported_game_event');
      const tick = now();
      if (closed || busy || sequence >= 64 || !Number.isFinite(tick) || tick < started ||
        tick - started >= 180000 || tick - last < 1000) return false;
      busy = true;
      last = tick;
      const body = JSON.stringify({ version: 1, sequence: ++sequence, event, auth: { token: checked.token } });
      try {
        const response = await send('http://127.0.0.1:' + checked.port + '/sdk/v1/events', {
          method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
          headers: { 'content-type': 'application/json', connection: 'close' },
          signal: AbortSignal.timeout(1500), body,
        });
        // No retries and no response body/credentials are exposed.
        await response.body?.cancel().catch(() => undefined);
        return !closed && response.status === 204;
      } catch { return false; }
      finally { busy = false; }
    },
    dispose(): void { closed = true; },
  });
}
