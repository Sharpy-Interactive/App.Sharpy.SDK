import { copyJson, exact, isSlug, record } from './core.js';
import { parseRuntimeNetwork, parseRuntimeView, type RuntimeNode } from './panel-wire.js';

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
export type ActivityWorkerMessage = { kind: 'render'; view: ActivityNode };
export interface ActivityWorkerTransport {
  postMessage(data: ActivityWorkerMessage): void;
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
 * DOM access, network transport or entitlement methods are provided here. */
export class ActivityWorkerApp {
  #port: ActivityWorkerTransport;
  #options: ActivityWorkerOptions;
  #imagePolicy:ActivityImagePolicy;
  #context: ActivityWorkerContext | null = null;
  #buttons = new Set<string>();
  #closed = false;
  #handling = false;

  constructor(port: ActivityWorkerTransport, options: ActivityWorkerOptions) {
    if (port.onmessage !== null) throw new Error('activity_transport_in_use');
    if (typeof options.onInit !== 'function') throw new TypeError('activity_init_required');
    this.#port = port;
    this.#options = { ...options };
    this.#imagePolicy=imagePolicyOrThrow(options.imagePolicy);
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
    if (this.#port.onmessage === this.#receive) this.#port.onmessage = null;
  }
  #fail(error: Error): void {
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
