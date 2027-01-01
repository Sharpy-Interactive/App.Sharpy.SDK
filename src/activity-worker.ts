import { copyJson, exact, isSlug, record, utcTime } from './core.js';
import { defineActivityAchievement, type AchievementDefinition, type AchievementDefinitionPage, type AchievementState, type VersionedAchievementDefinition } from './achievements.js';
import { parseRuntimeNetwork, parseRuntimeView, type RuntimeNode } from './panel-wire.js';
import { parseRecapProjection, type RecapReadResult } from './recap.js';

/** Marker in the reviewed package inventory, not the legacy activity manifest.
 * Declaring it does not admit or execute the artifact. */
export type ActivityWorkerRuntime = Readonly<{ kind: 'hosted-worker-v1' }>;
export const ACTIVITY_WORKER_RUNTIME: ActivityWorkerRuntime = Object.freeze({ kind: 'hosted-worker-v1' });
export function parseActivityWorkerRuntime(value: unknown): ActivityWorkerRuntime | null {
  const marker = record(value);
  return marker && exact(marker, ['kind']) && marker['kind'] === ACTIVITY_WORKER_RUNTIME.kind ? ACTIVITY_WORKER_RUNTIME : null;
}

export type ActivityNode =
  | { type: 'text' | 'heading'; text: string }
  | { type: 'stack' | 'row'; children: ActivityNode[] }
  | { type: 'button'; id: string; label: string; disabled?: boolean }
  | { type: 'image'; url: string; alt: string };
/** An explicit, local image declaration. It is not a network permission: the
 * trusted host supplies its own independently approved, consented list. */
export interface ActivityImagePolicy { readonly images:readonly string[] }
export interface ActivityWorkerContext {
  readonly activityId: string;
  readonly view: string;
}
export type ActivityHostMessage =
  | { kind: 'init'; context: ActivityWorkerContext }
  | { kind: 'event'; id: string; action: 'press' };
/** Existing renderer message type remains compatible with render-only hosts. */
export type ActivityWorkerMessage = { kind: 'render'; view: ActivityNode };
export type ActivityWorkerOutgoingMessage = ActivityWorkerMessage | ActivityAchievementRequest | ActivityRecapRequest;

/** A page size of three bounds the worst-case four-locale definition payload
 * within the transport's 64 KiB message limit. No owner, activity, token,
 * URL, scope or write capability may be supplied by the worker. */
export const ACTIVITY_ACHIEVEMENT_PAGE_LIMIT = 3;
export const ACTIVITY_ACHIEVEMENT_PENDING_LIMIT = 4;
export const ACTIVITY_ACHIEVEMENT_REQUEST_LIMIT = 200;
export const ACTIVITY_ACHIEVEMENT_TIMEOUT_MS = 8_000;
export type ActivityAchievementRead =
  | { kind: 'achievement'; operation: 'listDefinitions'; limit: number; cursor: string | null }
  | { kind: 'achievement'; operation: 'getDefinition' | 'getState'; achievementId: string };
export type ActivityAchievementRequest = { kind: 'request'; id: string; request: ActivityAchievementRead };
export type ActivityAchievementResult = AchievementDefinitionPage | VersionedAchievementDefinition | AchievementState;
export type ActivityAchievementReply =
  | { kind: 'response'; id: string; ok: true; result: unknown }
  | { kind: 'response'; id: string; ok: false; error: 'achievement_capability_unavailable' | 'achievement_read_unavailable' };
export interface ActivityWorkerAchievementReader {
  listDefinitions(limit?: number, cursor?: string | null): Promise<AchievementDefinitionPage>;
  getDefinition(achievementId: string): Promise<VersionedAchievementDefinition>;
  getState(achievementId: string): Promise<AchievementState>;
}

/** The worker can ask only for its authenticated host's November projection.
 * No owner, period, scope, provider ID, token, URL, or arbitrary method. */
export const ACTIVITY_RECAP_SCOPE = 'music:recap:own:read' as const;
export const ACTIVITY_RECAP_REQUEST_LIMIT = 12;
export const ACTIVITY_RECAP_TIMEOUT_MS = 8_000;
export type ActivityRecapRead = { kind: 'recap'; operation: 'getCurrentSeason' };
export type ActivityRecapRequest = { kind: 'request'; id: string; request: ActivityRecapRead };
export type ActivityRecapReply =
  | { kind: 'response'; id: string; ok: true; result: unknown }
  | { kind: 'response'; id: string; ok: false; error: 'recap_capability_unavailable' | 'recap_read_unavailable' };
export interface ActivityWorkerRecapReader {
  getCurrentSeason(): Promise<RecapReadResult>;
}

const recapIdPattern = /^r-(?:[1-9]|1[0-2])$/;
const isRecapId = (value: unknown): value is string => typeof value === 'string' && recapIdPattern.test(value);
export function parseActivityRecapRequest(value: unknown): ActivityRecapRequest | null {
  const message = copyMessage(value);
  if (!message || !exact(message, ['kind', 'id', 'request']) || message['kind'] !== 'request' ||
      !isRecapId(message['id'])) return null;
  const request = record(message['request']);
  if (!request || !exact(request, ['kind', 'operation']) || request['kind'] !== 'recap' ||
      request['operation'] !== 'getCurrentSeason') return null;
  return Object.freeze({ kind: 'request', id: message['id'],
    request: Object.freeze({ kind: 'recap', operation: 'getCurrentSeason' }) });
}

export function parseActivityRecapReply(value: unknown): ActivityRecapReply | null {
  const message = copyMessage(value);
  if (message?.['kind'] !== 'response' || !isRecapId(message['id'])) return null;
  if (message['ok'] === true && exact(message, ['kind', 'id', 'ok', 'result'])) {
    return { kind: 'response', id: message['id'], ok: true, result: message['result'] };
  }
  const error = message['error'];
  if (message['ok'] === false && exact(message, ['kind', 'id', 'ok', 'error']) &&
      (error === 'recap_capability_unavailable' || error === 'recap_read_unavailable')) {
    return { kind: 'response', id: message['id'], ok: false, error };
  }
  return null;
}

function currentRecapYear(nowMs: number): number | null {
  if (!Number.isFinite(nowMs)) return null;
  const now = new Date(nowMs), year = now.getUTCFullYear();
  return now.getUTCMonth() === 10 && year >= 2027 && year <= 2099 ? year : null;
}

/** Host supplies its own clock and calls this before returning data; the worker
 * independently checks the originating season and receipt time. No optional
 * action may be advertised by this read-only wire. */
export function parseActivityRecapResult(value: unknown, nowMs: number): RecapReadResult | null {
  const year = currentRecapYear(nowMs);
  // Even out-of-season the only permissible answer is a bare unavailable DTO.
  const envelope = copyMessage(value);
  if (envelope?.['status'] === 'ready' &&
      (envelope['canCreatePlaylist'] !== false || envelope['canShareCard'] !== false)) return null;
  const projection = parseRecapProjection(value, year ?? 2027);
  if (!projection || projection.status === 'unavailable') return projection;
  if (year === null || projection.canCreatePlaylist || projection.canShareCard) return null;
  return projection;
}

/** A small host-side dispatcher. The injected gate MUST revalidate the
 * reviewed publication, account session, consent, lease and scope each time.
 * This function does not create grants or replace server authorization. */
export async function respondToActivityRecapRequest(
  raw: unknown,
  authorize: (scope: typeof ACTIVITY_RECAP_SCOPE) => boolean | Promise<boolean>,
  readSelf: () => unknown | Promise<unknown>,
  now: () => number = Date.now,
): Promise<ActivityRecapReply | null> {
  const request = parseActivityRecapRequest(raw);
  if (!request) return null;
  const denial = (): ActivityRecapReply => ({
    kind: 'response', id: request.id, ok: false, error: 'recap_capability_unavailable',
  });
  const failure = (): ActivityRecapReply => ({
    kind: 'response', id: request.id, ok: false, error: 'recap_read_unavailable',
  });
  try {
    if (await authorize(ACTIVITY_RECAP_SCOPE) !== true) return denial();
    const start = now(), year = currentRecapYear(start);
    if (year === null) return {kind:'response', id:request.id, ok:true, result:{status:'unavailable'}};
    const result = await readSelf();
    if (await authorize(ACTIVITY_RECAP_SCOPE) !== true) return denial();
    const end = now();
    if (end < start || currentRecapYear(end) !== year) return failure();
    const projection = parseActivityRecapResult(result, end);
    return projection ? {kind:'response', id:request.id, ok:true, result:projection} : failure();
  } catch { return failure(); }
}

export interface ActivityWorkerTransport {
  postMessage(data: ActivityWorkerOutgoingMessage): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}
export interface ActivityWorkerOptions {
  readonly imagePolicy?:ActivityImagePolicy;
  onInit(context: ActivityWorkerContext, app: ActivityWorkerApp): void | Promise<void>;
  onPress?(id: string, app: ActivityWorkerApp): void | Promise<void>;
  onError?(error: Error): void;
}

const buttonId = /^[a-zA-Z0-9_-]{1,64}$/;
function isButtonId(value: unknown): value is string {
  return typeof value === 'string' && buttonId.test(value) && !/\s/.test(value);
}
function copyMessage(value: unknown): Record<string, unknown> | null {
  try { return record(copyJson(value)); } catch { return null; }
}
export function parseActivityHostMessage(value: unknown): ActivityHostMessage | null {
  const message = copyMessage(value);
  if (!message) return null;
  if (message['kind'] === 'init' && exact(message, ['kind', 'context'])) {
    const context = record(message['context']);
    if (!context || !exact(context, ['activityId', 'view']) || !isSlug(context['activityId']) || !isSlug(context['view'])) return null;
    return { kind: 'init', context: Object.freeze({ activityId: context['activityId'], view: context['view'] }) };
  }
  if (message['kind'] === 'event' && exact(message, ['kind', 'id', 'action']) && message['action'] === 'press' && isButtonId(message['id'])) {
    return { kind: 'event', id: message['id'], action: 'press' };
  }
  return null;
}
export function parseActivityAchievementReply(value: unknown): ActivityAchievementReply | null {
  const message = copyMessage(value);
  if (message?.['kind'] === 'response' && isButtonId(message['id'])) {
    if (message['ok'] === true && exact(message, ['kind', 'id', 'ok', 'result'])) {
      return { kind: 'response', id: message['id'], ok: true, result: message['result'] };
    }
    const error = message['error'];
    if (message['ok'] === false && exact(message, ['kind', 'id', 'ok', 'error']) &&
      (error === 'achievement_capability_unavailable' || error === 'achievement_read_unavailable')) {
      return { kind: 'response', id: message['id'], ok: false, error };
    }
  }
  return null;
}

/** Exact capability request parser for both the trusted host and worker SDK.
 * General HTTP, scope introspection, writes and subject selectors are denied. */
export function parseActivityAchievementRequest(value: unknown): ActivityAchievementRequest | null {
  const message = copyMessage(value);
  if (!message || !exact(message, ['kind', 'id', 'request']) || message['kind'] !== 'request' ||
      !isButtonId(message['id'])) return null;
  const request = record(message['request']);
  if (request?.['kind'] !== 'achievement') return null;
  const operation = request['operation'];
  if (operation === 'listDefinitions' && exact(request, ['kind', 'operation', 'limit', 'cursor'])) {
    const limit = request['limit'], cursor = request['cursor'];
    if (typeof limit === 'number' && Number.isSafeInteger(limit) &&
        limit >= 1 && limit <= ACTIVITY_ACHIEVEMENT_PAGE_LIMIT && (cursor === null || isSlug(cursor))) {
      return { kind: 'request', id: message['id'], request: { kind: 'achievement', operation, limit, cursor } };
    }
  }
  if ((operation === 'getDefinition' || operation === 'getState') &&
      exact(request, ['kind', 'operation', 'achievementId']) && isSlug(request['achievementId'])) {
    return { kind: 'request', id: message['id'], request: {
      kind: 'achievement', operation, achievementId: request['achievementId'],
    } };
  }
  return null;
}

function readDefinition(value: unknown, expectedId?: string): VersionedAchievementDefinition {
  const entry = record(value);
  if (!entry || !exact(entry, ['definition', 'revision']) || typeof entry['revision'] !== 'number' ||
      !Number.isSafeInteger(entry['revision']) || entry['revision'] < 1) throw Error('invalid_achievement_response');
  const definition = defineActivityAchievement(entry['definition'] as AchievementDefinition);
  if (expectedId !== undefined && definition.id !== expectedId) throw Error('invalid_achievement_response');
  return Object.freeze({ definition, revision: entry['revision'] });
}

/** Only exact public reviewed definitions or authoritative self state may
 * cross the worker boundary. Validate again against the originating request. */
export function parseActivityAchievementResult(request: ActivityAchievementRead, value: unknown): ActivityAchievementResult | null {
  try {
    const item = copyMessage(value);
    if (!item) return null;
    if (request.operation === 'getDefinition') return readDefinition(item, request.achievementId);
    if (request.operation === 'getState') {
      if (!exact(item, ['progress', 'unlocked', 'unlockedAt']) || typeof item['progress'] !== 'number' ||
          !Number.isFinite(item['progress']) || item['progress'] < 0 ||
          item['progress'] > Number.MAX_SAFE_INTEGER || typeof item['unlocked'] !== 'boolean' ||
          (item['unlocked'] ? !utcTime(item['unlockedAt']) : item['unlockedAt'] !== null)) return null;
      return Object.freeze({ progress: item['progress'], unlocked: item['unlocked'], unlockedAt: item['unlockedAt'] as string | null });
    }
    if (request.operation !== 'listDefinitions' || !exact(item, ['items', 'nextCursor']) ||
        !Array.isArray(item['items']) || item['items'].length > request.limit ||
        (item['nextCursor'] !== null && !isSlug(item['nextCursor']))) return null;
    const items = item['items'].map(entry => readDefinition(entry));
    const ids = items.map(entry => entry.definition.id);
    // Cursor is a slug owned by this reviewed catalog; require a forward page.
    if (new Set(ids).size !== ids.length ||
        (item['nextCursor'] !== null && (!ids.length || item['nextCursor'] !== ids.at(-1))) ||
        ids.some((id, index) => id <= (index ? ids[index - 1]! : request.cursor ?? ''))) return null;
    return Object.freeze({ items: Object.freeze(items), nextCursor: item['nextCursor'] as string | null });
  } catch { return null; }
}

function isActivityNode(node: RuntimeNode): node is ActivityNode {
  if (node.type === 'media') return false;
  return node.type === 'stack' || node.type === 'row' ? node.children.every(isActivityNode) : true;
}
/** Activity image view syntax has its own strict declaration shape. Neither
 * full panel network policies nor caller-supplied media/HTTP fields are valid. */
export function parseActivityImagePolicy(value: unknown): ActivityImagePolicy | null {
  const policy=copyMessage(value);
  if(!policy||!exact(policy,['images']))return null;
  const network=parseRuntimeNetwork({images:policy['images'],media:[],http:[]});
  if(!network)return null;
  // This is a safe client-side subset, not an SSRF/public-address decision.
  if(network.images.some(url=>{
    const authority=url.slice(8).split(/[/?]/,1)[0]??'';
    const host=new URL(url).hostname;
    return authority.includes(':')||authority.includes('%')||!host.includes('.')||/^[0-9.]+$/.test(host)||
      /(?:^|\.)(?:localhost|local|internal|test|invalid|example|onion|home|lan|arpa|corp|intranet)$/.test(host)||
      host==='sharpichka.ru'||host.endsWith('.sharpichka.ru');
  }))return null;
  return Object.freeze({images:Object.freeze([...network.images])});
}
const denyImages=Object.freeze({images:Object.freeze([] as string[])});
function imagePolicyOrThrow(input:ActivityImagePolicy|undefined):ActivityImagePolicy {
  if(input===undefined)return denyImages;
  const policy=parseActivityImagePolicy(input);
  if(!policy)throw Error('invalid_activity_image_policy');
  return policy;
}
/** Reuse the reviewed bounded view parser with an explicit image-only list.
 * No request, scope, media or arbitrary executable messages. The default
 * is deny-all, including every image node. */
export function parseActivityWorkerMessage(value: unknown,imagePolicy?:ActivityImagePolicy): ActivityWorkerMessage | null {
  const policy=imagePolicy===undefined?denyImages:parseActivityImagePolicy(imagePolicy);
  if(!policy)return null;
  const message = copyMessage(value);
  if (!message || !exact(message, ['kind', 'view']) || message['kind'] !== 'render') return null;
  const node = parseRuntimeView(message['view'], { images: [...policy.images], media: [], http: [] });
  return node && isActivityNode(node) ? { kind: 'render', view: node } : null;
}

/** Extract only currently enabled button IDs from a validated render tree. */
function activeButtons(node: ActivityNode): Set<string> {
  const buttons = new Set<string>();
  function visit(value: ActivityNode): void {
    if (value.type === 'button' && !value.disabled) buttons.add(value.id);
    else if (value.type === 'stack' || value.type === 'row') value.children.forEach(visit);
  }
  visit(node);
  return buttons;
}

/** A host-side view session for the exact hosted-worker-v1 wire. This is a
 * local protocol state machine, not a sandbox, lease or authorization layer.
 * Construct only after independent host admission of a reviewed artifact;
 * the host must terminate its isolated transport when receive() fails, and
 * recheck the session lease and authorization before every message/event. */
export class ActivityWorkerViewSession {
  #context: ActivityWorkerContext;
  #imagePolicy:ActivityImagePolicy;
  #state: 'waiting' | 'started' | 'closed' = 'waiting';
  #buttons = new Set<string>();

  constructor(context: ActivityWorkerContext,imagePolicy?:ActivityImagePolicy) {
    const message = parseActivityHostMessage({ kind: 'init', context });
    if (!message || message.kind !== 'init') throw new Error('invalid_activity_context');
    this.#context = message.context;
    this.#imagePolicy=imagePolicyOrThrow(imagePolicy);
    Object.freeze(this);
  }
  /** Emit one immutable context, never a user ID, token or scope grant. */
  getInitMessage(): Extract<ActivityHostMessage, { kind: 'init' }> {
    if (this.#state === 'closed') throw new Error('activity_session_closed');
    if (this.#state === 'started') {
      this.close();
      throw new Error('duplicate_activity_init');
    }
    this.#state = 'started';
    return { kind: 'init', context: this.#context };
  }
  /** A null return means no render may enter the host UI. Fail closed even
   * on well-formed messages sent before initialization. */
  receive(value: unknown): ActivityNode | null {
    if (this.#state !== 'started') {
      this.close();
      return null;
    }
    const message = parseActivityWorkerMessage(value,this.#imagePolicy);
    if (!message) {
      this.close();
      return null;
    }
    this.#buttons = activeButtons(message.view);
    return message.view;
  }
  /** Only the most recently accepted render can authorize button routing.
   * A host must still validate its own authorization and rate limits. */
  press(id: string): Extract<ActivityHostMessage, { kind: 'event' }> | null {
    return this.#state === 'started' && this.#buttons.has(id)
      ? { kind: 'event', id, action: 'press' } : null;
  }
  isClosed(): boolean { return this.#state === 'closed'; }
  close(): void {
    this.#state = 'closed';
    this.#buttons.clear();
  }
}

export class ActivityViewBuilder {
  #layout: 'stack' | 'row';
  #children: ActivityNode[] = [];
  #imagePolicy:ActivityImagePolicy;
  constructor(layout: 'stack' | 'row' = 'stack',imagePolicy?:ActivityImagePolicy) {
    if (layout !== 'stack' && layout !== 'row') throw new TypeError('invalid_activity_layout');
    this.#layout = layout;
    this.#imagePolicy=imagePolicyOrThrow(imagePolicy);
  }
  addHeading(text: string): this { return this.addNode({ type: 'heading', text }); }
  addText(text: string): this { return this.addNode({ type: 'text', text }); }
  addButton(id: string, label: string, disabled = false): this {
    return this.addNode({ type: 'button', id, label, ...(disabled ? { disabled } : {}) });
  }
  addImage(url:string,alt:string):this {return this.addNode({type:'image',url,alt});}
  addNode(node: ActivityNode | ActivityViewBuilder): this {
    const message = parseActivityWorkerMessage({ kind: 'render', view: node instanceof ActivityViewBuilder ? node.build() : node },this.#imagePolicy);
    if (!message) throw new Error('invalid_activity_view');
    if (this.#children.length >= 16) throw new Error('activity_view_child_limit');
    this.#children.push(message.view);
    return this;
  }
  build(): ActivityNode {
    const message = parseActivityWorkerMessage({ kind: 'render', view: { type: this.#layout, children: this.#children } },this.#imagePolicy);
    if (!message) throw new Error('invalid_activity_view');
    return message.view;
  }
}

/** Install only within a host-admitted worker transport. No credentials,
 * DOM access, raw network transport or entitlement writes are provided here.
 * Achievement reads are only a narrow request to the trusted lease-bound host. */
export class ActivityWorkerApp {
  #port: ActivityWorkerTransport;
  #options: ActivityWorkerOptions;
  #imagePolicy:ActivityImagePolicy;
  #context: ActivityWorkerContext | null = null;
  #buttons = new Set<string>();
  #closed = false;
  #handling = false;
  #requestSequence = 0;
  #recapSequence = 0;
  #recapPending: {
    id: string; expectedYear: number;
    resolve: (value: RecapReadResult) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
  } | null = null;
  #pending = new Map<string, {
    request: ActivityAchievementRead;
    resolve: (value: ActivityAchievementResult) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
  }>();
  readonly achievements: ActivityWorkerAchievementReader;
  readonly recap: ActivityWorkerRecapReader;

  constructor(port: ActivityWorkerTransport, options: ActivityWorkerOptions) {
    if (port.onmessage !== null) throw new Error('activity_transport_in_use');
    if (typeof options.onInit !== 'function') throw new TypeError('activity_init_required');
    this.#port = port;
    this.#options = { ...options };
    this.#imagePolicy=imagePolicyOrThrow(options.imagePolicy);
    this.achievements = Object.freeze({
      listDefinitions: (limit = ACTIVITY_ACHIEVEMENT_PAGE_LIMIT, cursor: string | null = null) =>
        this.#read({ kind: 'achievement', operation: 'listDefinitions', limit, cursor }) as Promise<AchievementDefinitionPage>,
      getDefinition: (achievementId: string) =>
        this.#read({ kind: 'achievement', operation: 'getDefinition', achievementId }) as Promise<VersionedAchievementDefinition>,
      getState: (achievementId: string) =>
        this.#read({ kind: 'achievement', operation: 'getState', achievementId }) as Promise<AchievementState>,
    });
    this.recap = Object.freeze({
      getCurrentSeason: (...args: []) => args.length === 0
        ? this.#readRecap() : Promise.reject(new Error('invalid_recap_request')),
    });
    port.onmessage = this.#receive;
    Object.freeze(this);
  }
  getContext(): ActivityWorkerContext | null { return this.#closed ? null : this.#context; }
  render(view: ActivityNode | ActivityViewBuilder): this {
    if (!this.#context || this.#closed) throw new Error('activity_not_initialized');
    const message = parseActivityWorkerMessage({ kind: 'render', view: view instanceof ActivityViewBuilder ? view.build() : view },this.#imagePolicy);
    if (!message) throw new Error('invalid_activity_view');
    const buttons = activeButtons(message.view);
    this.#port.postMessage(message);
    this.#buttons = buttons;
    return this;
  }
  close(): void {
    if (this.#closed) return;
    this.#closed = true;
    this.#context = null;
    this.#buttons.clear();
    for (const pending of this.#pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('activity_session_closed'));
    }
    this.#pending.clear();
    if (this.#recapPending) {
      clearTimeout(this.#recapPending.timeout);
      this.#recapPending.reject(new Error('activity_session_closed'));
      this.#recapPending = null;
    }
    if (this.#port.onmessage === this.#receive) this.#port.onmessage = null;
  }
  #readRecap(): Promise<RecapReadResult> {
    if (!this.#context || this.#closed) return Promise.reject(new Error('activity_not_initialized'));
    const year = currentRecapYear(Date.now());
    if (year === null) return Promise.resolve(Object.freeze({ status: 'unavailable' }));
    if (this.#recapPending || this.#recapSequence >= ACTIVITY_RECAP_REQUEST_LIMIT)
      return Promise.reject(new Error('recap_request_limit'));
    const id = 'r-' + (++this.#recapSequence);
    const message = parseActivityRecapRequest({kind:'request', id, request:{kind:'recap', operation:'getCurrentSeason'}});
    if (!message) return Promise.reject(new Error('invalid_recap_request'));
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.#recapPending = null;
        reject(new Error('recap_read_unavailable'));
      }, ACTIVITY_RECAP_TIMEOUT_MS);
      this.#recapPending = {id, expectedYear:year, resolve, reject, timeout};
      try { this.#port.postMessage(message); }
      catch {
        clearTimeout(timeout);
        this.#recapPending = null;
        reject(new Error('recap_read_unavailable'));
      }
    });
  }

  #replyRecap(message: ActivityRecapReply): void {
    const pending = this.#recapPending;
    if (!pending || pending.id !== message.id) return this.#fail(new Error('invalid_recap_reply'));
    clearTimeout(pending.timeout);
    this.#recapPending = null;
    if (!message.ok) {
      pending.reject(new Error(message.error));
      return;
    }
    const now = Date.now();
    const result = parseActivityRecapResult(message.result, now);
    if (!result || (result.status === 'ready' &&
        (result.year !== pending.expectedYear || currentRecapYear(now) !== pending.expectedYear))) {
      pending.reject(new Error('invalid_recap_reply'));
      this.#fail(new Error('invalid_recap_reply'));
      return;
    }
    pending.resolve(result);
  }

  #read(request: ActivityAchievementRead): Promise<ActivityAchievementResult> {
    if (!this.#context || this.#closed) return Promise.reject(new Error('activity_not_initialized'));
    if (this.#pending.size >= ACTIVITY_ACHIEVEMENT_PENDING_LIMIT ||
        this.#requestSequence >= ACTIVITY_ACHIEVEMENT_REQUEST_LIMIT) return Promise.reject(new Error('achievement_request_limit'));
    const id = 'a-' + (++this.#requestSequence);
    const message = parseActivityAchievementRequest({ kind: 'request', id, request });
    if (!message) return Promise.reject(new Error('invalid_achievement_request'));
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error('achievement_read_unavailable'));
      }, ACTIVITY_ACHIEVEMENT_TIMEOUT_MS);
      this.#pending.set(id, { request: message.request, resolve, reject, timeout });
      try { this.#port.postMessage(message); }
      catch {
        clearTimeout(timeout);
        this.#pending.delete(id);
        reject(new Error('achievement_read_unavailable'));
      }
    });
  }
  #reply(message: ActivityAchievementReply): void {
    const pending = this.#pending.get(message.id);
    if (!pending) return this.#fail(new Error('invalid_achievement_reply'));
    this.#pending.delete(message.id);
    clearTimeout(pending.timeout);
    if (!message.ok) {
      pending.reject(new Error(message.error));
      return;
    }
    const value = parseActivityAchievementResult(pending.request, message.result);
    if (!value) {
      pending.reject(new Error('invalid_achievement_reply'));
      this.#fail(new Error('invalid_achievement_reply'));
      return;
    }
    pending.resolve(value);
  }
  #fail(error: Error): void {
    if (this.#closed) return;
    this.close();
    this.#options.onError?.(error);
  }
  #invoke(callback: () => void | Promise<void>): void {
    this.#handling = true;
    try {
      void Promise.resolve(callback()).then(
        () => { this.#handling = false; },
        () => this.#fail(new Error('activity_callback_failed')),
      );
    } catch { this.#fail(new Error('activity_callback_failed')); }
  }
  #receive = (event: { data: unknown }): void => {
    if (this.#closed) return;
    const recapReply = parseActivityRecapReply(event.data);
    if (recapReply) {
      if (!this.#context) return this.#fail(new Error('activity_not_initialized'));
      this.#replyRecap(recapReply);
      return;
    }
    const reply = parseActivityAchievementReply(event.data);
    if (reply) {
      if (!this.#context) return this.#fail(new Error('activity_not_initialized'));
      this.#reply(reply);
      return;
    }
    const message = parseActivityHostMessage(event.data);
    if (!message) return this.#fail(new Error('invalid_activity_host_message'));
    if (message.kind === 'init') {
      if (this.#context) return this.#fail(new Error('duplicate_activity_init'));
      this.#context = message.context;
      this.#invoke(() => this.#options.onInit(message.context, this));
      return;
    }
    if (!this.#context) return this.#fail(new Error('activity_not_initialized'));
    // Ignore stale/disabled buttons and concurrent presses rather than queue
    // unbounded callbacks. Host-side admission and limits remain authoritative.
    if (!this.#handling && this.#buttons.has(message.id)) this.#invoke(() => this.#options.onPress?.(message.id, this));
  };
}

const activityWorker = Object.freeze({
  runtime: ACTIVITY_WORKER_RUNTIME,
  view: (layout: 'stack' | 'row' = 'stack',imagePolicy?:ActivityImagePolicy) => new ActivityViewBuilder(layout,imagePolicy),
  createApp: (port: ActivityWorkerTransport, options: ActivityWorkerOptions) => new ActivityWorkerApp(port, options),
  createViewSession: (context: ActivityWorkerContext,imagePolicy?:ActivityImagePolicy) => new ActivityWorkerViewSession(context,imagePolicy),
});

export default activityWorker;
