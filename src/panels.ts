import type { PanelAchievementDisplay, PanelCardDisplay, PanelRaceResult, PanelRaceHistory, PanelMetric } from './panel-projections.js';
export type { PanelAchievementDisplay, PanelCardDisplay, PanelRaceResult, PanelRaceHistory, PanelMetric, PanelMetricId } from './panel-projections.js';
import { copyJson, exact, boundedText, record } from './core.js';
import { BROKER_SCOPES, PANEL_SCOPES, SENSITIVE_BROKER_SCOPES, type BrokerScope, type PanelContextScope, type SensitiveRationale } from './panel-scopes.js';
import { isPanelAchievementCursor, parseRuntimeNetwork, parseWorkerMessage, runtimeHttpResponse, runtimeScopeResponse, allowedRuntimeRequest, type RuntimeNetwork, type RuntimeNode } from './panel-wire.js';
export type { BrokerScope, PanelContextScope, SensitiveScope, SensitiveRationale } from './panel-scopes.js';
export type { RuntimeNetwork, RuntimeNode } from './panel-wire.js';

export interface PanelContext {
  readonly layoutMode: 'grid' | 'list';
  readonly theme?: 'light' | 'dark';
  readonly locale?: string;
  readonly profile?: { readonly login: string };
  /** Optional verified host snapshot. Missing grants are not assumed for an
   * explicitly grant-aware host; the broker still revalidates every request. */
  readonly grantedScopes?: readonly PanelContextScope[];
}
export interface PanelTransport {
  postMessage(data: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}
export interface ScopeResults {
  'profile:connected-platforms:read': { platforms: ('twitch' | 'kick' | 'discord' | 'vk')[] };
  'playlists:public:count:read': { count: number };
  'achievements:showcase:count:read': { count: number };
  'achievements:definitions:read:all': { items: { id: string; title: string; description: string }[]; nextCursor: string | null };
  'achievements:progress:read:profile': { items: { id: string; unlockedAt: string | null }[] };
  'cards:showcase:count:read': { count: number };
  'blog:posts:public:count:read': { count: number };
  'blog:posts:public:titles:read': { items: { title: string }[] };
  'catalog:extensions:public:read': { total: number; items: { title: string; description: string }[] };
  'playlists:owner:count:read': { count: number };
  'blog:drafts:count:read': { count: number };
  'premium:own:read': { active: boolean };
  'achievements:public:read': { items: PanelAchievementDisplay[] };
  'cards:showcase:read': { items: PanelCardDisplay[] };
  'cards:showcase:own:read': { items: PanelCardDisplay[]; visible: boolean };
  'sbr:leaderboard:read': { result: PanelRaceResult | null };
  'sbr:history:read': { runs: PanelRaceHistory[] };
  'profile:statistics:read': { metrics: PanelMetric[] };
  'profile:statistics:own:read': { metrics: PanelMetric[] };
}

/** The capability-related part of existing reviewed panel metadata, not an authorization grant. */
export interface PanelCapabilityManifest {
  permissions: readonly PanelContextScope[];
  runtime: {
    network: RuntimeNetwork;
    panelHeights: { list: number; grid: number };
  };
  sensitiveRationales: readonly SensitiveRationale[];
}
function validateCapabilities(input: unknown): PanelCapabilityManifest | null {
  let manifest: Record<string, unknown> | null;
  try { manifest = record(copyJson(input)); } catch { return null; }
  if (!manifest || !exact(manifest, ['permissions', 'runtime'], ['sensitiveRationales'])) return null;
  const rawScopes = manifest['permissions'];
  if (!Array.isArray(rawScopes) || rawScopes.length > PANEL_SCOPES.length ||
    new Set(rawScopes).size !== rawScopes.length ||
    !rawScopes.every(scope => PANEL_SCOPES.some(known => known === scope))) return null;
  const permissions = rawScopes as PanelContextScope[];
  const runtime = record(manifest['runtime']);
  if (!runtime || !exact(runtime, ['network', 'panelHeights'])) return null;
  const network = parseRuntimeNetwork(runtime['network']);
  const heights = record(runtime['panelHeights']);
  const validHeight = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 200 && value <= 720;
  if (!network || !heights || !exact(heights, ['list', 'grid']) ||
    !validHeight(heights['list']) || !validHeight(heights['grid'])) return null;
  const sensitive = SENSITIVE_BROKER_SCOPES.filter(scope => permissions.includes(scope));
  const rawNotes = manifest['sensitiveRationales'] ?? [];
  if (!Array.isArray(rawNotes) || rawNotes.length !== sensitive.length) return null;
  const notes: SensitiveRationale[] = [];
  for (const scope of sensitive) {
    const matches = rawNotes.map(record).filter(note => note?.['scope'] === scope);
    const note = matches[0];
    if (matches.length !== 1 || !note || !exact(note, ['scope', 'reason', 'where'])) return null;
    const reason = note['reason'];
    const where = note['where'];
    if (typeof reason !== 'string' || typeof where !== 'string' ||
      !reason.trim() || !where.trim() || reason.trim().length > 600 || where.trim().length > 600 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(reason + where)) return null;
    notes.push({ scope, reason: reason.trim(), where: where.trim() });
  }
  // Existing sensitive runtime explicitly denies all network calls.
  if (sensitive.length && (network.http.length || network.images.length || network.media.length)) return null;
  return { permissions: [...permissions], runtime: { network, panelHeights: { list: heights['list'], grid: heights['grid'] } }, sensitiveRationales: notes };
}
export interface PanelOptions {
  permissions: readonly PanelContextScope[];
  network: RuntimeNetwork;
  onInit(context: PanelContext, app: PanelApp): void | Promise<void>;
  onPress?(id: string, app: PanelApp): void | Promise<void>;
  onError?(error: Error): void;
}
type Pending = { resolve(value: unknown): void; reject(error: Error): void; scope?: BrokerScope; timer: ReturnType<typeof setTimeout> };
const wireId = /^[a-zA-Z0-9_-]{1,64}$/;

function parseContext(input: unknown, permissions: readonly PanelContextScope[]): PanelContext | null {
  const value = record(input);
  if (!value || !exact(value, ['layoutMode'], ['theme', 'locale', 'profile', 'grantedScopes']) ||
    (value['layoutMode'] !== 'grid' && value['layoutMode'] !== 'list')) return null;
  const result: { layoutMode: 'grid' | 'list'; theme?: 'light' | 'dark'; locale?: string; profile?: { login: string }; grantedScopes?: readonly PanelContextScope[] } = { layoutMode: value['layoutMode'] };
  if (Object.hasOwn(value, 'theme')) {
    if (!permissions.includes('ui:theme:read') || (value['theme'] !== 'light' && value['theme'] !== 'dark')) return null;
    result.theme = value['theme'];
  }
  if (Object.hasOwn(value, 'locale')) {
    if (!permissions.includes('ui:locale:read') || !boundedText(value['locale'], 32, 1)) return null;
    result.locale = value['locale'];
  }
  if (Object.hasOwn(value, 'profile')) {
    const profile = record(value['profile']);
    if (!permissions.includes('profile:public:read') || !profile || !exact(profile, ['login']) ||
      !boundedText(profile['login'], 80, 1)) return null;
    result.profile = Object.freeze({ login: profile['login'] });
  }
  if (Object.hasOwn(value, 'grantedScopes')) {
    const grants = value['grantedScopes'];
    if (!Array.isArray(grants) || new Set(grants).size !== grants.length ||
        !grants.every(scope => permissions.some(permission => permission === scope))) return null;
    if ((result.theme !== undefined && !grants.includes('ui:theme:read')) ||
        (result.locale !== undefined && !grants.includes('ui:locale:read')) ||
        (result.profile !== undefined && !grants.includes('profile:public:read'))) return null;
    result.grantedScopes = Object.freeze([...grants] as PanelContextScope[]);
  }
  return Object.freeze(result);
}


/** A local fluent builder; nodes are validated again by the host protocol on render(). */
export class PanelViewBuilder {
  #type: 'stack' | 'row';
  #children: RuntimeNode[] = [];
  constructor(type: 'stack' | 'row' = 'stack') { this.#type = type; }
  addHeading(text: string): this { return this.addNode({ type: 'heading', text }); }
  addText(text: string): this { return this.addNode({ type: 'text', text }); }
  addButton(id: string, label: string, disabled = false): this {
    return this.addNode({ type: 'button', id, label, ...(disabled ? { disabled } : {}) });
  }
  addImage(url: string, alt: string): this { return this.addNode({ type: 'image', url, alt }); }
  addMedia(url: string, label: string): this { return this.addNode({ type: 'media', url, label }); }
  addNode(node: RuntimeNode | PanelViewBuilder): this {
    if (this.#children.length >= 16) throw new Error('panel_view_child_limit');
    this.#children.push(node instanceof PanelViewBuilder ? node.build() : copyJson(node) as RuntimeNode);
    return this;
  }
  build(): RuntimeNode {
    return copyJson({ type: this.#type, children: this.#children }) as RuntimeNode;
  }
}

/** Install only inside the reviewed classic worker. Review and consent remain authoritative.
 * Never attach to Window or an arbitrary parent iframe. One init, no wildcard target origins. */
export class PanelApp {
  #port: PanelTransport;
  #permissions: readonly PanelContextScope[];
  #network: RuntimeNetwork;
  #onInit: PanelOptions['onInit'];
  #onPress: PanelOptions['onPress'];
  #onError: PanelOptions['onError'];
  #context: PanelContext | null = null;
  #disposed = false;
  #sequence = 0;
  #buttons = new Set<string>();
  #pending = new Map<string, Pending>();

  constructor(port: PanelTransport, options: PanelOptions) {
    if (port.onmessage !== null) throw new Error('panel_transport_in_use');
    const permissions = [...options.permissions];
    const network = parseRuntimeNetwork(copyJson(options.network));
    if (!network || new Set(permissions).size !== permissions.length ||
      !permissions.every(scope => PANEL_SCOPES.includes(scope))) throw new Error('invalid_panel_manifest');
    this.#port = port;
    this.#permissions = permissions;
    this.#network = network;
    this.#onInit = options.onInit;
    this.#onPress = options.onPress;
    this.#onError = options.onError;
    port.onmessage = this.#receive;
    Object.freeze(this);
  }

  getContext(): PanelContext | null { return this.#disposed ? null : this.#context; }
  /** The host may omit this snapshot for older brokers; never infer sensitive
   * authorization without an explicit grant-aware host. */
  hasGrantedScope(scope: PanelContextScope): boolean {
    return this.#context?.grantedScopes?.includes(scope) === true;
  }
  /** This checks the declared local scope, not the current server-side grant. */
  hasDeclaredScope(scope: PanelContextScope): boolean { return this.#permissions.includes(scope); }

  render(view: RuntimeNode | PanelViewBuilder): this {
    if (!this.#context || this.#disposed) throw new Error('panel_not_initialized');
    const node = view instanceof PanelViewBuilder ? view.build() : view;
    const message = parseWorkerMessage(copyJson({ kind: 'render', view: node }), this.#network);
    if (!message || message.kind !== 'render') throw new Error('invalid_panel_view');
    const next = new Set<string>();
    function collect(item: RuntimeNode) {
      if (item.type === 'button' && !item.disabled) next.add(item.id);
      else if (item.type === 'row' || item.type === 'stack') item.children.forEach(collect);
    }
    collect(message.view);
    this.#port.postMessage(message);
    this.#buttons = next;
    return this;
  }

  getData<K extends BrokerScope>(scope: K, ...options: K extends 'achievements:definitions:read:all' ? [options?: { cursor?: string }] : []): Promise<ScopeResults[K]> {
    if (!BROKER_SCOPES.includes(scope) || !this.hasDeclaredScope(scope) ||
        (this.#context?.grantedScopes !== undefined && !this.hasGrantedScope(scope))) return Promise.reject(new Error('panel_scope_denied'));
    const raw = options[0];
    const page = raw === undefined ? undefined : record(raw);
    if (options.length > 1 || (options.length && scope !== 'achievements:definitions:read:all') ||
        (raw !== undefined && (!page || !exact(page, [], ['cursor']) || (Object.hasOwn(page, 'cursor') && !isPanelAchievementCursor(page['cursor']))))) {
      return Promise.reject(new Error('panel_scope_request_invalid'));
    }
    const cursor = page?.['cursor'];
    return this.#send({ kind: 'scope', scope, ...(typeof cursor === 'string' ? { cursor } : {}) }, scope) as Promise<ScopeResults[K]>;
  }

  requestHttp(url: string, method: 'GET' | 'POST' = 'GET', body?: string): Promise<{ mime: 'application/json' | 'text/plain'; text: string }> {
    if (this.#permissions.some(scope => SENSITIVE_BROKER_SCOPES.some(sensitive => sensitive === scope))) return Promise.reject(new Error('panel_network_denied'));
    return this.#send({ kind: 'request', request: { kind: 'http', url, method, ...(body === undefined ? {} : { body }) } }) as Promise<{ mime: 'application/json' | 'text/plain'; text: string }>;
  }

  close(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#context = null;
    this.#buttons.clear();
    if (this.#port.onmessage === this.#receive) this.#port.onmessage = null;
    for (const waiter of this.#pending.values()) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('panel_closed'));
    }
    this.#pending.clear();
  }

  #fail(error: Error): void {
    this.close();
    this.#onError?.(error);
  }

  #invoke(callback: () => void | Promise<void>): void {
    try {
      void Promise.resolve(callback()).catch(() => this.#fail(new Error('panel_callback_failed')));
    } catch { this.#fail(new Error('panel_callback_failed')); }
  }

  #receive = (event: { data: unknown }): void => {
    if (this.#disposed) return;
    let message: Record<string, unknown> | null;
    try { message = record(copyJson(event.data, 1024 * 1024)); } catch { message = null; }
    if (!message) return this.#fail(new Error('invalid_panel_message'));
    if (message['kind'] === 'init') {
      if (this.#context || !exact(message, ['kind', 'context'])) return this.#fail(new Error('invalid_panel_init'));
      const context = parseContext(message['context'], this.#permissions);
      if (!context) return this.#fail(new Error('invalid_panel_context'));
      this.#context = context;
      this.#invoke(() => this.#onInit(context, this));
      return;
    }
    if (!this.#context) return this.#fail(new Error('panel_not_initialized'));
    if (message['kind'] === 'event') {
      const id = message['id'];
      if (exact(message, ['kind', 'id', 'action']) && typeof id === 'string' &&
        wireId.test(id) && message['action'] === 'press' && this.#buttons.has(id)) this.#invoke(() => this.#onPress?.(id, this));
      return;
    }
    if (message['kind'] !== 'response' || typeof message['id'] !== 'string') return this.#fail(new Error('invalid_panel_message'));
    const waiter = this.#pending.get(message['id']);
    // Duplicate and late replies may never settle a newer request.
    if (!waiter) return;
    this.#pending.delete(message['id']);
    clearTimeout(waiter.timer);
    if (message['ok'] === false && exact(message, ['kind', 'id', 'ok', 'error'])) {
      waiter.reject(new Error('panel_request_denied'));
      return;
    }
    const result = message['ok'] === true && exact(message, ['kind', 'id', 'ok', 'result'])
      ? waiter.scope ? runtimeScopeResponse(message['result'], waiter.scope) : runtimeHttpResponse(message['result'])
      : null;
    if (result === null) waiter.reject(new Error('invalid_panel_response'));
    else waiter.resolve(result);
  };

  #send(payload: Record<string, unknown>, scope?: BrokerScope): Promise<unknown> {
    if (this.#disposed || !this.#context || this.#pending.size >= 4 || this.#sequence >= 60) return Promise.reject(new Error('panel_request_unavailable'));
    const id = 'sdk-' + ++this.#sequence;
    const message = parseWorkerMessage({ ...payload, id }, this.#network);
    if (!message || (message.kind === 'request' && !allowedRuntimeRequest(message.request, this.#network))) return Promise.reject(new Error('panel_request_denied'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error('panel_request_timeout'));
      }, 10000);
      this.#pending.set(id, { resolve, reject, timer, ...(scope ? { scope } : {}) });
      try { this.#port.postMessage(message); } catch { clearTimeout(timer); this.#pending.delete(id); reject(new Error('panel_transport_failed')); }
    });
  }
}

export class PanelsService {
  connect(port: PanelTransport, options: PanelOptions): PanelApp { return new PanelApp(port, options); }
  newStack(): PanelViewBuilder { return new PanelViewBuilder('stack'); }
  newRow(): PanelViewBuilder { return new PanelViewBuilder('row'); }
  /** Validate local capability metadata only. The server independently reviews and grants it. */
  validateCapabilities(input: unknown): PanelCapabilityManifest | null { return validateCapabilities(input); }
  getScopes(): readonly PanelContextScope[] { return [...PANEL_SCOPES]; }
  getSensitiveScopes(): readonly BrokerScope[] { return [...SENSITIVE_BROKER_SCOPES]; }
}
export default Object.freeze(new PanelsService());
