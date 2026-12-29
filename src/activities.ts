import { activityWorker } from './activity-worker.js';
import { parseRuntimeNetwork, type RuntimeNetwork } from './panel-wire.js';
import { SDK_VERSION, exact, isSlug, localeText, record, utcTime, type Locale, type LocalizedText } from './core.js';

const ACTIVITY_MANIFEST_PATH = 'sharpy.activity.json';
export type ActivityAvailability =
  | { kind: 'permanent' }
  | { kind: 'seasonal'; startsAt: string; endsAt: string };
export type ActivityNetwork = RuntimeNetwork;
export interface ActivityManifest {
  schemaVersion: 1;
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  sdkVersion: typeof SDK_VERSION;
  entrypoint: string;
  views: readonly string[];
  immersiveViews?: readonly string[];
  requiresAccount: boolean;
  availability: ActivityAvailability;
  /** Declarative allowlist for host review; omission defaults to deny. */
  network?: ActivityNetwork;
}

/** Metadata import only; this does not authorize or load an executable. */
function parseActivityManifest(input: unknown): ActivityManifest | null {
  const value = record(input);
  if (!value || !exact(value, ['schemaVersion', 'id', 'name', 'description', 'sdkVersion',
    'entrypoint', 'views', 'requiresAccount', 'availability'], ['immersiveViews', 'network']) ||
    value['schemaVersion'] !== 1 || value['sdkVersion'] !== SDK_VERSION || !isSlug(value['id']) ||
    typeof value['requiresAccount'] !== 'boolean') return null;
  const name = localeText(value['name'], 100);
  const description = localeText(value['description'], 1000);
  const path = value['entrypoint'];
  if (!name || !description || typeof path !== 'string' || path.length > 240 ||
    !/^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:js|mjs)$/.test(path) ||
    /\s/.test(path) || path.split('/').length > 8) return null;
  function views(input: unknown, min: number): string[] | null {
    if (!Array.isArray(input) || input.length < min || input.length > 32 ||
      !Array.from(input).every(isSlug) || new Set(input).size !== input.length) return null;
    return [...input] as string[];
  }
  const allowedViews = views(value['views'], 1);
  const immersiveViews = value['immersiveViews'] === undefined ? undefined : views(value['immersiveViews'], 0);
  if (!allowedViews || !allowedViews.includes('overview') || immersiveViews === null || immersiveViews?.some(view => !allowedViews.includes(view))) return null;
  const network = Object.hasOwn(value, 'network') ? parseRuntimeNetwork(value['network']) : undefined;
  if (network === null) return null;
  const raw = record(value['availability']);
  let availability: ActivityAvailability;
  if (raw?.['kind'] === 'permanent' && exact(raw, ['kind'])) availability = { kind: 'permanent' };
  else if (raw?.['kind'] === 'seasonal' && exact(raw, ['kind', 'startsAt', 'endsAt']) &&
    utcTime(raw['startsAt']) && utcTime(raw['endsAt']) && Date.parse(raw['startsAt']) < Date.parse(raw['endsAt'])) {
    availability = { kind: 'seasonal', startsAt: raw['startsAt'], endsAt: raw['endsAt'] };
  } else return null;
  return { schemaVersion: 1, id: value['id'], name, description, sdkVersion: SDK_VERSION,
    entrypoint: path, views: allowedViews, ...(immersiveViews ? { immersiveViews } : {}),
    requiresAccount: value['requiresAccount'], availability, ...(network ? { network } : {}) };
}
/** Mirrors existing trusted native activity props. Never expose this to imported code. */
export interface NativeActivityViewProps {
  ownerId: string;
  view: string;
  onClose(): void;
  openView(view: string): void;
}
/** Pure availability calculation. Host policies and reserved IDs are separate. */
export function isActivityAvailable(manifest: Pick<ActivityManifest, 'requiresAccount' | 'availability'>, account: boolean, now = Date.now()): boolean {
  if (manifest.requiresAccount && !account) return false;
  const availability = manifest.availability;
  return availability.kind === 'permanent' ||
    (Date.parse(availability.startsAt) <= now && now < Date.parse(availability.endsAt));
}

function copyNetwork(network: ActivityNetwork): ActivityNetwork {
  return { images: [...network.images], media: [...network.media],
    http: network.http.map(item => ({ url: item.url, methods: [...item.methods] })) };
}

/** Immutable validated metadata. Creating an Activity never runs its entrypoint. */
export class Activity {
  #manifest: ActivityManifest;
  constructor(input: unknown) {
    const manifest = parseActivityManifest(input);
    if (!manifest) throw new Error('invalid_activity_manifest');
    this.#manifest = manifest;
    Object.freeze(this);
  }
  getId(): string { return this.#manifest.id; }
  getName(locale: Locale = 'en'): string { return this.#manifest.name[locale]; }
  getDescription(locale: Locale = 'en'): string { return this.#manifest.description[locale]; }
  getEntrypoint(): string { return this.#manifest.entrypoint; }
  getViews(): readonly string[] { return [...this.#manifest.views]; }
  getImmersiveViews(): readonly string[] { return [...(this.#manifest.immersiveViews ?? [])]; }
  requiresAccount(): boolean { return this.#manifest.requiresAccount; }
  /** A defensive copy of the proposed allowlist; no network capability implied. */
  getNetwork(): ActivityNetwork {
    const network = this.#manifest.network;
    return network ? copyNetwork(network) : { images: [], media: [], http: [] };
  }
  getAvailability(): ActivityAvailability { return { ...this.#manifest.availability }; }
  isAvailable(account: boolean, now = Date.now()): boolean {
    return isActivityAvailable(this.#manifest, account, now);
  }
  /** Exact v1 wire schema. Return a fresh copy; no class instance crosses the network. */
  toJSON(): ActivityManifest {
    const value = this.#manifest;
    return {
      ...value,
      name: { ...value.name }, description: { ...value.description },
      views: [...value.views], ...(value.immersiveViews ? { immersiveViews: [...value.immersiveViews] } : {}),
      availability: { ...value.availability }, ...(value.network ? { network: copyNetwork(value.network) } : {}),
    };
  }
}

/** Fluent local manifest builder. All inputs are validated by Activity at build(). */
export class ActivityBuilder {
  #manifest: Partial<ActivityManifest>;
  constructor(id: string) {
    this.#manifest = {
      schemaVersion: 1, sdkVersion: SDK_VERSION, id, views: ['overview'],
      requiresAccount: true, availability: { kind: 'permanent' },
    };
  }
  setName(name: LocalizedText): this { this.#manifest.name = { ...name }; return this; }
  setDescription(description: LocalizedText): this { this.#manifest.description = { ...description }; return this; }
  setEntrypoint(entrypoint: string): this { this.#manifest.entrypoint = entrypoint; return this; }
  setViews(views: readonly string[]): this { this.#manifest.views = [...views]; return this; }
  setImmersiveViews(views: readonly string[]): this { this.#manifest.immersiveViews = [...views]; return this; }
  setNetwork(network: ActivityNetwork): this {
    const parsed = parseRuntimeNetwork(network);
    if (!parsed) throw new Error('invalid_activity_network');
    this.#manifest.network = parsed;
    return this;
  }
  clearNetwork(): this { delete this.#manifest.network; return this; }
  setRequiresAccount(required: boolean): this { this.#manifest.requiresAccount = required; return this; }
  setPermanent(): this { this.#manifest.availability = { kind: 'permanent' }; return this; }
  setSeasonal(startsAt: string, endsAt: string): this {
    this.#manifest.availability = { kind: 'seasonal', startsAt, endsAt };
    return this;
  }
  build(): Activity { return new Activity(this.#manifest); }
}

/** Google Apps-style service object, metadata only, not host privileges. */
export class ActivitiesService {
  readonly worker = activityWorker;
  isAvailable = isActivityAvailable;
  getManifestPath(): string { return ACTIVITY_MANIFEST_PATH; }
  openManifest(input: unknown): Activity { return new Activity(input); }
  tryOpenManifest(input: unknown): Activity | null {
    try { return this.openManifest(input); } catch { return null; }
  }
  newActivity(id: string): ActivityBuilder { return new ActivityBuilder(id); }
}
export const sharpy = Object.freeze({ activities: Object.freeze(new ActivitiesService()) });

export { ACTIVITY_WORKER_RUNTIME, activityWorker, ActivityViewBuilder, ActivityWorkerApp, parseActivityWorkerRuntime, parseActivityHostMessage, parseActivityWorkerMessage } from './activity-worker.js';
export type { ActivityWorkerRuntime, ActivityNode, ActivityWorkerContext, ActivityHostMessage, ActivityWorkerMessage, ActivityWorkerTransport, ActivityWorkerOptions } from './activity-worker.js';
