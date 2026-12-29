import { boundedText, copyJson, exact, record } from './core.js';

const BOT_ID = /^[a-z][a-z0-9-]{2,49}$/;
const CHANNEL = /^[a-z0-9_]{2,25}$/;
const API = 'https://api.sharpichka.ru/api/marketplace/connector/';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const BOT_EVENTS = ['connected', 'disconnected', 'joined', 'parted', 'command', 'streak', 'message', 'error', 'info', 'heartbeat'] as const;
export type BotEventKind = typeof BOT_EVENTS[number];
export type BotEvent = { kind: BotEventKind; channel?: string; detail?: string };
export interface BotConfig {
  commandPrefix: string;
  minRepetitions: number;
  minLength?: number;
  allowSameUser?: boolean;
  ignoreMentions?: boolean;
  blacklistWords?: string;
  responseEnabled?: boolean;
  customResponse?: string;
}
export interface BotAssignments {
  botId: string;
  pollAfterMs: number;
  channels: { channel: string; config: BotConfig }[];
}
export interface BotOptions {
  botId: string;
  /** A dedicated connector credential, supplied only on a trusted Node server. */
  credential: string;
  /** Used for tests or server transport instrumentation, never set from user input. */
  fetch?: typeof globalThis.fetch;
}
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const channel = (value: unknown): value is string => typeof value === 'string' && CHANNEL.test(value) && !/\s/.test(value);

function parseConfig(value: unknown): BotConfig | null {
  const item = record(value);
  if (!item || !exact(item, ['commandPrefix', 'minRepetitions'],
    ['minLength', 'allowSameUser', 'ignoreMentions', 'blacklistWords', 'responseEnabled', 'customResponse']) ||
    !boundedText(item['commandPrefix'], 3, 1) || !/^[!?.]+$/.test(item['commandPrefix']) ||
    !integer(item['minRepetitions'], 2, 20)) return null;
  if (Object.hasOwn(item, 'minLength') && !integer(item['minLength'], 1, 1000)) return null;
  for (const key of ['allowSameUser', 'ignoreMentions', 'responseEnabled']) {
    if (Object.hasOwn(item, key) && typeof item[key] !== 'boolean') return null;
  }
  if (Object.hasOwn(item, 'blacklistWords') && !boundedText(item['blacklistWords'], 1000)) return null;
  if (Object.hasOwn(item, 'customResponse') && !boundedText(item['customResponse'], 500)) return null;
  return { ...item } as unknown as BotConfig;
}
async function boundedResponse(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error('bot_connector_http_' + response.status);
  if (!response.body) throw new Error('bot_connector_response_invalid');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_RESPONSE_BYTES) throw new Error('bot_connector_response_limit');
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
    return copyJson(JSON.parse(body), MAX_RESPONSE_BYTES);
  } finally { await reader.cancel().catch(() => undefined); }
}


/** Fixed endpoint and three existing connector operations only. Server remains the authority. */
export class BotClient {
  #botId: string;
  #credential: string;
  #fetch: typeof globalThis.fetch;

  constructor(options: BotOptions) {
    const runtime = globalThis as typeof globalThis & { process?: { versions?: { node?: string } } };
    if (typeof globalThis.window !== 'undefined' || !runtime.process?.versions?.node) throw new Error('server_only');
    const { botId, credential, fetch: send = globalThis.fetch } = options;
    // Sniffer has a separate dedicated backend protocol, not this connector.
    if (!BOT_ID.test(botId) || /\s/.test(botId) || botId === 'sharpy-sniffer' ||
      !/^sharpybot_[a-f0-9]{64}$/.test(credential) || /\s/.test(credential)) throw new Error('invalid_bot_credentials');
    this.#botId = botId;
    this.#credential = credential;
    this.#fetch = send;
    Object.freeze(this);
  }

  getId(): string { return this.#botId; }
  getEventKinds(): readonly BotEventKind[] { return [...BOT_EVENTS]; }

  async #request(route: 'assignments' | 'events' | 'presence', payload?: unknown): Promise<unknown> {
    try {
      const response = await this.#fetch(API + route, {
        method: payload === undefined ? 'GET' : 'POST',
        credentials: 'omit', redirect: 'error', cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        headers: { authorization: 'Bearer ' + this.#credential, 'x-sharpy-bot-id': this.#botId,
          ...(payload === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
      return await boundedResponse(response);
    } catch (error) {
      // Never pass through provider error content, request objects or secrets.
      const message = error instanceof Error ? error.message : '';
      throw new Error(/^bot_connector_http_\d{3}$/.test(message) ? message : 'bot_connector_failed');
    }
  }

  async getAssignments(): Promise<BotAssignments> {
    const data = record(await this.#request('assignments'));
    if (!data || !exact(data, ['botId', 'pollAfterMs', 'channels']) || data['botId'] !== this.#botId ||
      !integer(data['pollAfterMs'], 1000, 3600000) || !Array.isArray(data['channels']) || data['channels'].length > 500) throw new Error('invalid_bot_assignments');
    const channels: BotAssignments['channels'] = [];
    const names = new Set<string>();
    for (const raw of data['channels']) {
      const item = record(raw);
      const config = parseConfig(item?.['config']);
      if (!item || !exact(item, ['channel', 'config']) || !channel(item['channel']) ||
        names.has(item['channel']) || !config) throw new Error('invalid_bot_assignment');
      names.add(item['channel']);
      channels.push({ channel: item['channel'], config });
    }
    return { botId: this.#botId, pollAfterMs: data['pollAfterMs'], channels };
  }

  async reportEvent(event: BotEvent): Promise<void> {
    const item = record(copyJson(event, 4096));
    if (!item || !exact(item, ['kind'], ['channel', 'detail']) || !BOT_EVENTS.some(kind => item['kind'] === kind) ||
      (Object.hasOwn(item, 'channel') && !channel(item['channel'])) ||
      (!item['channel'] && !['connected', 'disconnected', 'info', 'error'].includes(String(item['kind']))) ||
      (Object.hasOwn(item, 'detail') && !boundedText(item['detail'], 300))) throw new Error('invalid_bot_event');
    const data = record(await this.#request('events', item));
    if (!data || !exact(data, ['ok']) || data['ok'] !== true) throw new Error('invalid_bot_ack');
  }

  async updatePresence(channels: readonly string[]): Promise<number> {
    if (!Array.isArray(channels) || channels.length > 500 ||
      !Array.from(channels).every(channel) || new Set(channels).size !== channels.length) throw new Error('invalid_bot_presence');
    const payload = [...channels];
    const data = record(await this.#request('presence', { channels: payload }));
    if (!data || !exact(data, ['ok', 'channels']) || data['ok'] !== true || data['channels'] !== payload.length) throw new Error('invalid_bot_ack');
    return payload.length;
  }
}

export class BotService {
  connect(options: BotOptions): BotClient { return new BotClient(options); }
}
export default Object.freeze(new BotService());

export { MenuDispatcher, type MenuPort, type MenuRequest, type Menu, type MenuButton } from './bot-menus.js';
