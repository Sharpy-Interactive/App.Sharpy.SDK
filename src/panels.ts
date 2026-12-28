import { copyJson, exact, boundedText, record } from './core.js';
import { BROKER_SCOPES, PANEL_SCOPES, SENSITIVE_BROKER_SCOPES, type BrokerScope, type PanelContextScope } from './panel-scopes.js';
import { parseRuntimeNetwork, parseWorkerMessage, runtimeHttpResponse, runtimeScopeResponse, allowedRuntimeRequest, type RuntimeNetwork, type RuntimeNode } from './panel-wire.js';
export { BROKER_SCOPES, PANEL_SCOPES, PANEL_CONTEXT_SCOPES, SENSITIVE_BROKER_SCOPES } from './panel-scopes.js';
export type { BrokerScope, PanelContextScope, SensitiveScope, SensitiveRationale } from './panel-scopes.js';
export type { RuntimeNetwork, RuntimeNode } from './panel-wire.js';

export interface PanelContext {
  readonly layoutMode: 'grid' | 'list';
  readonly theme?: 'light' | 'dark';
  readonly locale?: string;
  readonly profile?: { readonly login: string };
}
export interface PanelTransport {
  postMessage(data: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}
export interface ScopeResults {
  'profile:connected-platforms:read': { platforms: ('twitch' | 'kick' | 'discord' | 'vk')[] };
  'playlists:public:count:read': { count: number };
  'achievements:showcase:count:read': { count: number };
  'cards:showcase:count:read': { count: number };
  'blog:posts:public:count:read': { count: number };
  'blog:posts:public:titles:read': { items: { title: string }[] };
  'catalog:extensions:public:read': { total: number; items: { title: string; description: string }[] };
  'playlists:owner:count:read': { count: number };
  'blog:drafts:count:read': { count: number };
}
export interface PanelOptions {
  permissions: readonly PanelContextScope[];
  network: RuntimeNetwork;
  onInit(context: PanelContext): void;
  onPress?(id: string): void;
  onError?(error: Error): void;
}
type Pending = { resolve(value: unknown): void; reject(error: Error): void; scope?: BrokerScope; timer: ReturnType<typeof setTimeout> };
const wireId = /^[a-zA-Z0-9_-]{1,64}$/;

function parseContext(input: unknown, permissions: readonly PanelContextScope[]): PanelContext | null {
  const value = record(input);
  if (!value || !exact(value, ['layoutMode'], ['theme', 'locale', 'profile']) ||
    (value.layoutMode !== 'grid' && value.layoutMode !== 'list')) return null;
  const result: { layoutMode: 'grid' | 'list'; theme?: 'light' | 'dark'; locale?: string; profile?: { login: string } } = { layoutMode: value.layoutMode };
  if (Object.hasOwn(value, 'theme')) {
    if (!permissions.includes('ui:theme:read') || (value.theme !== 'light' && value.theme !== 'dark')) return null;
    result.theme = value.theme;
  }
  if (Object.hasOwn(value, 'locale')) {
    if (!permissions.includes('ui:locale:read') || !boundedText(value.locale, 32, 1)) return null;
    result.locale = value.locale;
  }
  if (Object.hasOwn(value, 'profile')) {
    const profile = record(value.profile);
    if (!permissions.includes('profile:public:read') || !profile || !exact(profile, ['login']) ||
      !boundedText(profile.login, 80, 1)) return null;
    result.profile = Object.freeze({ login: profile.login });
  }
  return Object.freeze(result);
}

/** Install only inside the reviewed classic worker. Host review and consent remain authoritative.
 * Never attach to Window or an arbitrary parent iframe. One init, no wildcard target origins. */
export function createPanelSdk(port: PanelTransport, options: PanelOptions) {
  if (port.onmessage !== null) throw new Error('panel_transport_in_use');
  const permissions = [...options.permissions];
  const network = parseRuntimeNetwork(copyJson(options.network));
  if (!network || new Set(permissions).size !== permissions.length ||
    !permissions.every(scope => PANEL_SCOPES.includes(scope))) throw new Error('invalid_panel_manifest');
  let ready = false;
  let disposed = false;
  let sequence = 0;
  let buttons = new Set<string>();
  const pending = new Map<string, Pending>();
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    buttons.clear();
    if (port.onmessage === receive) port.onmessage = null;
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('panel_closed'));
    }
    pending.clear();
  };
  function fail(error: Error) {
    dispose();
    options.onError?.(error);
  }
  function receive(event: { data: unknown }) {
    if (disposed) return;
    let message: Record<string, unknown> | null;
    try { message = record(copyJson(event.data, 1024 * 1024)); } catch { message = null; }
    if (!message) return fail(new Error('invalid_panel_message'));
    if (message.kind === 'init') {
      if (ready || !exact(message, ['kind', 'context'])) return fail(new Error('invalid_panel_init'));
      const context = parseContext(message.context, permissions);
      if (!context) return fail(new Error('invalid_panel_context'));
      ready = true;
      options.onInit(context);
      return;
    }
    if (!ready) return fail(new Error('panel_not_initialized'));
    if (message.kind === 'event') {
      if (exact(message, ['kind', 'id', 'action']) && typeof message.id === 'string' &&
        wireId.test(message.id) && message.action === 'press' && buttons.has(message.id)) options.onPress?.(message.id);
      return;
    }
    if (message.kind !== 'response' || typeof message.id !== 'string') return fail(new Error('invalid_panel_message'));
    const waiter = pending.get(message.id);
    // Duplicate and late replies may never settle a newer request.
    if (!waiter) return;
    pending.delete(message.id);
    clearTimeout(waiter.timer);
    if (message.ok === false && exact(message, ['kind', 'id', 'ok', 'error'])) {
      waiter.reject(new Error('panel_request_denied'));
      return;
    }
    const result = message.ok === true && exact(message, ['kind', 'id', 'ok', 'result'])
      ? waiter.scope ? runtimeScopeResponse(message.result, waiter.scope) : runtimeHttpResponse(message.result)
      : null;
    if (result === null) waiter.reject(new Error('invalid_panel_response'));
    else waiter.resolve(result);
  }
  port.onmessage = receive;
  const send = (payload: Record<string, unknown>, scope?: BrokerScope): Promise<unknown> => {
    if (disposed || !ready || pending.size >= 4 || sequence >= 60) return Promise.reject(new Error('panel_request_unavailable'));
    const id = 'sdk-' + ++sequence;
    const message = parseWorkerMessage({ ...payload, id }, network);
    if (!message || (message.kind === 'request' && !allowedRuntimeRequest(message.request, network))) return Promise.reject(new Error('panel_request_denied'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('panel_request_timeout'));
      }, 10000);
      pending.set(id, { resolve, reject, timer, ...(scope ? { scope } : {}) });
      try { port.postMessage(message); } catch { clearTimeout(timer); pending.delete(id); reject(new Error('panel_transport_failed')); }
    });
  };
  return Object.freeze({
    render(view: RuntimeNode): void {
      if (!ready || disposed) throw new Error('panel_not_initialized');
      const message = parseWorkerMessage(copyJson({ kind: 'render', view }), network);
      if (!message || message.kind !== 'render') throw new Error('invalid_panel_view');
      const next = new Set<string>();
      function collect(node: RuntimeNode) {
        if (node.type === 'button' && !node.disabled) next.add(node.id);
        else if (node.type === 'row' || node.type === 'stack') node.children.forEach(collect);
      }
      collect(message.view);
      port.postMessage(message);
      buttons = next;
    },
    scope<K extends BrokerScope>(scope: K): Promise<ScopeResults[K]> {
      if (!BROKER_SCOPES.includes(scope) || !permissions.includes(scope)) return Promise.reject(new Error('panel_scope_denied'));
      return send({ kind: 'scope', scope }, scope) as Promise<ScopeResults[K]>;
    },
    http(url: string, method: 'GET' | 'POST' = 'GET', body?: string): Promise<{ mime: 'application/json' | 'text/plain'; text: string }> {
      if (permissions.some(scope => SENSITIVE_BROKER_SCOPES.some(sensitive => sensitive === scope))) return Promise.reject(new Error('panel_network_denied'));
      return send({ kind: 'request', request: { kind: 'http', url, method, ...(body === undefined ? {} : { body }) } }) as Promise<{ mime: 'application/json' | 'text/plain'; text: string }>;
    },
    dispose,
  });
}
