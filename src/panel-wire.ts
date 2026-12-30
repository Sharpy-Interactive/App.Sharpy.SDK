import { exact, utcTime, record as plainRecord } from './core.js';
import { isPanelProjectionScope, parsePanelProjection } from './panel-projections.js';
import { BROKER_SCOPES, type BrokerScope } from './panel-scopes.js';
function isBrokerScope(value: unknown): value is BrokerScope { return BROKER_SCOPES.some(scope => scope === value); }
export type RuntimeNetwork = {
  images: string[];
  media: string[];
  http: { url: string; methods: ('GET' | 'POST')[] }[];
};

export type RuntimeRequest = { kind: 'image' | 'media' | 'http'; url: string; method: 'GET' | 'POST'; body?: string };

const encoder = new TextEncoder();
const idPattern = /^[a-zA-Z0-9_-]{1,64}$/;
export function isPanelAchievementCursor(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 128 && /^[a-zA-Z0-9._:-]+$/.test(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function exactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}

function isReviewedUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.hash && url.href === value;
  } catch { return false; }
}

function reviewedUrls(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 20) return null;
  const items: unknown[] = Array.from(value);
  return items.every(isReviewedUrl) && new Set(items).size === items.length ? items : null;
}

export function parseRuntimeNetwork(value: unknown): RuntimeNetwork | null {
  const obj = plainRecord(value);
  if (!obj || !exactKeys(obj, ['images', 'media', 'http'])) return null;
  const images = reviewedUrls(obj['images']);
  const media = reviewedUrls(obj['media']);
  const rawHttp = obj['http'];
  if (!images || !media || !Array.isArray(rawHttp) || rawHttp.length > 20) return null;
  const http: RuntimeNetwork['http'] = [];
  for (const raw of rawHttp) {
    const item = plainRecord(raw);
    if (!item || !exactKeys(item, ['url', 'methods']) || !isReviewedUrl(item['url'])) return null;
    const rawMethods = item['methods'];
    if (!Array.isArray(rawMethods) || !rawMethods.length || rawMethods.length > 2) return null;
    const methods: unknown[] = Array.from(rawMethods);
    if (!methods.every((method): method is 'GET' | 'POST' => method === 'GET' || method === 'POST') ||
        new Set(methods).size !== methods.length || http.some(existing => existing.url === item['url'])) return null;
    http.push({ url: item['url'], methods });
  }
  return { images, media, http };
}

export type RuntimeNode =
  | { type: 'text' | 'heading'; text: string }
  | { type: 'stack' | 'row'; children: RuntimeNode[] }
  | { type: 'button'; id: string; label: string; disabled?: boolean }
  | { type: 'image'; url: string; alt: string }
  | { type: 'media'; url: string; label: string };

export function parseRuntimeView(value: unknown, network: RuntimeNetwork): RuntimeNode | null {
  let count = 0;
  let characters = 0;
  const buttonIds = new Set<string>();
  const stringValue = (raw: unknown, max: number): raw is string => {
    if (typeof raw !== 'string' || raw.length > max) return false;
    characters += raw.length;
    return characters <= 8000;
  };
  function parse(raw: unknown, depth: number): RuntimeNode | null {
    if (++count > 64 || depth > 6) return null;
    const node = record(raw);
    if (!node) return null;
    const type = node['type'];
    if ((type === 'text' || type === 'heading') &&
        exactKeys(node, ['type', 'text']) && stringValue(node['text'], 1000)) {
      return { type, text: node['text'] };
    }
    if (type === 'stack' || type === 'row') {
      if (!exactKeys(node, ['type', 'children']) || !Array.isArray(node['children']) || node['children'].length > 16) return null;
      const children: RuntimeNode[] = [];
      for (const entry of node['children']) {
        const child = parse(entry, depth + 1);
        if (!child) return null;
        children.push(child);
      }
      return { type, children };
    }
    if (type === 'button') {
      const id = node['id'];
      const disabled = node['disabled'];
      if (!exactKeys(node, ['type', 'id', 'label', 'disabled']) || typeof id !== 'string' ||
          !idPattern.test(id) || /\s/.test(id) || buttonIds.has(id) || !stringValue(node['label'], 128) ||
          (disabled !== undefined && typeof disabled !== 'boolean')) return null;
      buttonIds.add(id);
      return { type, id, label: node['label'], ...(disabled === undefined ? {} : { disabled }) };
    }
    if (type === 'image' && exactKeys(node, ['type', 'url', 'alt']) &&
        typeof node['url'] === 'string' && network.images.includes(node['url']) && stringValue(node['alt'], 256)) {
      return { type, url: node['url'], alt: node['alt'] };
    }
    if (type === 'media' && exactKeys(node, ['type', 'url', 'label']) &&
        typeof node['url'] === 'string' && network.media.includes(node['url']) && stringValue(node['label'], 128)) {
      return { type, url: node['url'], label: node['label'] };
    }
    return null;
  }
  return parse(value, 0);
}

export type RuntimeWorkerMessage =
  | { kind: 'render'; view: RuntimeNode }
  | { kind: 'request'; id: string; request: RuntimeRequest }
  | { kind: 'scope'; id: string; scope: BrokerScope; cursor?: string };

export function parseWorkerMessage(value: unknown, network: RuntimeNetwork): RuntimeWorkerMessage | null {
  const message = record(value);
  if (!message) return null;
  if (message['kind'] === 'render' && exactKeys(message, ['kind', 'view'])) {
    const view = parseRuntimeView(message['view'], network);
    return view ? { kind: 'render', view } : null;
  }
  const id = message['id'];
  if (message['kind'] === 'scope' && typeof id === 'string' && idPattern.test(id) && !/\s/.test(id) && isBrokerScope(message['scope'])) {
    const scope = message['scope'];
    const cursor = message['cursor'];
    if (scope === 'achievements:definitions:read:all') {
      if (!exact(message, ['kind', 'id', 'scope'], ['cursor']) ||
          (Object.hasOwn(message, 'cursor') && !isPanelAchievementCursor(cursor))) return null;
      return { kind: 'scope', id, scope, ...(typeof cursor === 'string' ? { cursor } : {}) };
    }
    return exact(message, ['kind', 'id', 'scope']) ? { kind: 'scope', id, scope } : null;
  }
  if (message['kind'] !== 'request' || !exactKeys(message, ['kind', 'id', 'request']) ||
      typeof id !== 'string' || !idPattern.test(id) || /\s/.test(id)) return null;
  const request = record(message['request']);
  if (!request || !exactKeys(request, ['kind', 'url', 'method', 'body']) ||
      request['kind'] !== 'http' || typeof request['url'] !== 'string' ||
      (request['method'] !== 'GET' && request['method'] !== 'POST')) return null;
  const body = request['body'];
  if (body !== undefined && (request['method'] !== 'POST' || typeof body !== 'string' || encoder.encode(body).length > 16 * 1024)) return null;
  if (typeof body === 'string') {
    try { JSON.parse(body); } catch { return null; }
  }
  const method = request['method'];
  return {
    kind: 'request', id,
    request: { kind: 'http', url: request['url'], method, ...(typeof body === 'string' ? { body } : {}) },
  };
}

export function allowedRuntimeRequest(request: RuntimeRequest, network: RuntimeNetwork): boolean {
  if (request.kind === 'image' || request.kind === 'media') {
    return request.method === 'GET' && request.body === undefined &&
      (request.kind === 'image' ? network.images : network.media).includes(request.url);
  }
  return network.http.some(item => item.url === request.url && item.methods.includes(request.method));
}

export function runtimeHttpResponse(value: unknown): { mime: string; text: string } | null {
  const obj = record(value);
  return obj && (obj['mime'] === 'application/json' || obj['mime'] === 'text/plain') &&
    typeof obj['text'] === 'string' && encoder.encode(obj['text']).length <= 512 * 1024
    ? { mime: obj['mime'], text: obj['text'] } : null;
}

/** Validate exact bounded response shape before crossing the worker port. */
export function runtimeScopeResponse(value: unknown, scope: BrokerScope): object | null {
  const envelope = record(value);
  if (!envelope || !exactKeys(envelope, ['scope', 'data']) || envelope['scope'] !== scope) return null;
  const data = record(envelope['data']);
  if (!data) return null;
  if (scope === 'premium:own:read') return Object.hasOwn(data, 'active') && exactKeys(data, ['active']) && typeof data['active'] === 'boolean' ? { active: data['active'] } : null;
  if (isPanelProjectionScope(scope)) return parsePanelProjection(scope, data);
  const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
  const bounded = (value: unknown, length: number): value is string => typeof value === 'string' && value.length <= length;
  if (scope === 'profile:connected-platforms:read') {
    const platforms = data['platforms'];
    return exactKeys(data, ['platforms']) && Array.isArray(platforms) && platforms.length <= 4 && new Set(platforms).size === platforms.length && platforms.every(value => typeof value === 'string' && ['twitch', 'kick', 'discord', 'vk'].includes(value)) ? { platforms: [...platforms] } : null;
  }
  if (scope === 'blog:posts:public:titles:read' || scope === 'catalog:extensions:public:read') {
    const catalog = scope === 'catalog:extensions:public:read';
    const items = data['items'];
    const total = data['total'];
    if (!exactKeys(data, catalog ? ['total', 'items'] : ['items']) || (catalog && !count(total)) || !Array.isArray(items) || items.length > 5) return null;
    const result = [];
    for (const raw of items) {
      const item = record(raw);
      if (!item || !exactKeys(item, catalog ? ['title', 'description'] : ['title']) || !bounded(item['title'], catalog ? 80 : 160) || (catalog && !bounded(item['description'], 300))) return null;
      result.push({ title: item['title'], ...(catalog ? { description: item['description'] } : {}) });
    }
    return { ...(catalog ? { total } : {}), items: result };
  }
  if (scope === 'achievements:definitions:read:all' || scope === 'achievements:progress:read:profile') {
    const definitions = scope === 'achievements:definitions:read:all';
    const items = data['items'], nextCursor = data['nextCursor'];
    if (!exact(data, definitions ? ['items', 'nextCursor'] : ['items']) ||
        (definitions && nextCursor !== null && !isPanelAchievementCursor(nextCursor)) ||
        !Array.isArray(items) || items.length > 50) return null;
    const ids = new Set<string>();
    const result = [];
    for (const raw of Array.from(items)) {
      const item = plainRecord(raw);
      if (!item || !exact(item, definitions ? ['id', 'title', 'description'] : ['id', 'unlockedAt']) || !isPanelAchievementCursor(item['id']) ||
          ids.has(item['id'])) return null;
      ids.add(item['id']);
      if (definitions) {
        const title = item['title'], description = item['description'];
        if (!bounded(title, 120) || !title.trim() || !bounded(description, 1000) ||
            /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(title + description)) return null;
        result.push({ id: item['id'], title, description });
      } else {
        const unlockedAt = item['unlockedAt'];
        if (unlockedAt !== null && !utcTime(unlockedAt)) return null;
        result.push({ id: item['id'], unlockedAt });
      }
    }
    return definitions ? { items: result, nextCursor } : { items: result };
  }
  return exactKeys(data, ['count']) && count(data['count']) ? { count: data['count'] } : null;
}
