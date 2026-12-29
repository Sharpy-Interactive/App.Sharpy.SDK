import { ACTIVITY_SCOPES, SENSITIVE_ACTIVITY_SCOPES, effectiveActivityScopes, parseActivityScopes, parseActivityScopeJustifications,
  type ActivityScope, type ActivityScopeJustifications, type ActivityLaunchMode } from './activity-scopes.js';
import { defineActivityAchievement, type AchievementDefinition } from './achievements.js';
import { activityWorker } from './activity-worker.js';
import { parseRuntimeNetwork, type RuntimeNetwork } from './panel-wire.js';
import { SDK_VERSION, exact, isSlug, localeText, record, utcTime, type Locale, type LocalizedText } from './core.js';

const ACTIVITY_MANIFEST_PATH = 'sharpy.activity.json';
export type ActivityAvailability =
  | { kind: 'permanent' }
  | { kind: 'seasonal'; startsAt: string; endsAt: string };
export type ActivityNetwork = RuntimeNetwork;
interface ActivityManifestMetadata {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  sdkVersion: typeof SDK_VERSION;
  entrypoint: string;
  views: readonly string[];
  immersiveViews?: readonly string[];
  availability: ActivityAvailability;
  /** Declarative allowlist for host review; omission defaults to deny. */
  network?: ActivityNetwork;
}
/** An activity's icon is an inert package-relative asset, independently
 * reviewed and verified by the host inventory. Not a generic URL/asset slug. */
export type ActivityAchievementDefinition = AchievementDefinition;
export const ACTIVITY_ACHIEVEMENT_LIMIT = 100;
export function parseActivityAchievements(input: unknown): readonly ActivityAchievementDefinition[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > ACTIVITY_ACHIEVEMENT_LIMIT) return null;
  const result: ActivityAchievementDefinition[] = [];
  try {
    for (const raw of Array.from(input)) {
      const definition = defineActivityAchievement(raw as AchievementDefinition);
      if (result.some(entry => entry.id === definition.id)) return null;
      result.push(definition);
    }
  } catch { return null; }
  return Object.freeze(result);
}
export interface ActivityManifest extends ActivityManifestMetadata {
  schemaVersion: 2;
  scopes: readonly ActivityScope[];
  scopeJustifications?: ActivityScopeJustifications;
  achievements?: readonly ActivityAchievementDefinition[];
}
/** Legacy metadata is only for previously reviewed immutable records. Never
 * accept this wire format for a new package or treat it as scope evidence. */
export interface ReviewedLegacyActivityManifest extends ActivityManifestMetadata {
  schemaVersion: 1;
  requiresAccount: boolean;
}

/** Metadata import only; this does not authorize or load an executable. */
function parseMetadata(value: Record<string, unknown>): ActivityManifestMetadata | null {
  if (value['sdkVersion'] !== SDK_VERSION || !isSlug(value['id'])) return null;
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
  return { id: value['id'], name, description, sdkVersion: SDK_VERSION,
    entrypoint: path, views: allowedViews, ...(immersiveViews ? { immersiveViews } : {}),
    availability, ...(network ? { network } : {}) };
}

const metadataKeys = ['schemaVersion', 'id', 'name', 'description', 'sdkVersion', 'entrypoint', 'views', 'availability'] as const;
const optionalMetadataKeys = ['immersiveViews', 'network'] as const;
function parseActivityManifest(input: unknown): ActivityManifest | null {
  const value = record(input);
  if (!value || value['schemaVersion'] !== 2 ||
      !exact(value, [...metadataKeys, 'scopes'], [...optionalMetadataKeys, 'scopeJustifications', 'achievements'])) return null;
  const metadata = parseMetadata(value);
  const scopes = parseActivityScopes(value['scopes']);
  if (!metadata || !scopes || Object.hasOwn(value, 'scopeJustifications') && value['scopeJustifications'] === undefined) return null;
  const justifications = parseActivityScopeJustifications(value['scopeJustifications'], scopes);
  if (!justifications) return null;
  const achievements = Object.hasOwn(value, 'achievements') ? parseActivityAchievements(value['achievements']) : undefined;
  if (achievements === null || (achievements && !scopes.includes('achievements:definitions:create:activity'))) return null;
  return { schemaVersion: 2, ...metadata, scopes, ...(Object.hasOwn(value, 'scopeJustifications') ? { scopeJustifications: justifications } : {}),
    ...(achievements ? { achievements } : {}) };
}

/** Read-only metadata inspection. Host must verify previous review and exact
 * immutable record identity before calling; never use for new imports.
 * No conversion, no scopes, no renamed serialization or new authority. */
function readReviewedLegacyManifest(input: unknown): ReviewedLegacyActivityManifest | null {
  const value = record(input);
  if (!value || value['schemaVersion'] !== 1 ||
      !exact(value, [...metadataKeys, 'requiresAccount'], optionalMetadataKeys) || typeof value['requiresAccount'] !== 'boolean') return null;
  const metadata = parseMetadata(value);
  return metadata ? { schemaVersion: 1, ...metadata, requiresAccount: value['requiresAccount'] } : null;
}
/** Mirrors existing trusted native activity props. Never expose this to imported code. */
export interface NativeActivityViewProps {
  ownerId: string;
  view: string;
  onClose(): void;
  openView(view: string): void;
}
/** Pure availability calculation. Host policies and reserved IDs are separate. */
export function isActivityAvailable(manifest: Pick<ActivityManifest, 'scopes' | 'availability'>, account: boolean, now = Date.now()): boolean {
  if (!effectiveActivityScopes(manifest.scopes, account ? 'account' : 'guest').length) return false;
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
  getScopes(): readonly ActivityScope[] { return [...this.#manifest.scopes]; }
  getScopeJustifications(): ActivityScopeJustifications { return { ...this.#manifest.scopeJustifications }; }
  /** These definitions are frozen and only proposal metadata until reviewed. */
  getAchievements(): readonly ActivityAchievementDefinition[] { return [...(this.#manifest.achievements ?? [])]; }
  /** Declaration-derived upper bound only; reviewed grants are host policy. */
  getEffectiveScopes(mode: ActivityLaunchMode): readonly ActivityScope[] {
    return effectiveActivityScopes(this.#manifest.scopes, mode);
  }
  /** A defensive copy of the proposed allowlist; no network capability implied. */
  getNetwork(): ActivityNetwork {
    const network = this.#manifest.network;
    return network ? copyNetwork(network) : { images: [], media: [], http: [] };
  }
  getAvailability(): ActivityAvailability { return { ...this.#manifest.availability }; }
  isAvailable(account: boolean, now = Date.now()): boolean {
    return isActivityAvailable(this.#manifest, account, now);
  }
  /** Exact v2 wire schema. Return a fresh copy; no class instance crosses the network. */
  toJSON(): ActivityManifest {
    const value = this.#manifest;
    return {
      ...value,
      name: { ...value.name }, description: { ...value.description },
      views: [...value.views], ...(value.immersiveViews ? { immersiveViews: [...value.immersiveViews] } : {}),
      scopes: [...value.scopes], ...(value.scopeJustifications ? { scopeJustifications: { ...value.scopeJustifications } } : {}),
      ...(value.achievements ? { achievements: value.achievements.map(definition => ({
        ...definition, title: typeof definition.title === 'string' ? definition.title : { ...definition.title },
        description: typeof definition.description === 'string' ? definition.description : { ...definition.description },
        progress: { ...definition.progress },
      })) } : {}),
      availability: { ...value.availability }, ...(value.network ? { network: copyNetwork(value.network) } : {}),
    };
  }
}

/** Fluent local manifest builder. All inputs are validated by Activity at build(). */
export class ActivityBuilder {
  #manifest: Partial<ActivityManifest>;
  constructor(id: string) {
    this.#manifest = {
      schemaVersion: 2, sdkVersion: SDK_VERSION, id, views: ['overview'],
      scopes: ['activity:launch:account'], availability: { kind: 'permanent' },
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
  setScopes(scopes: readonly ActivityScope[]): this {
    const parsed = parseActivityScopes(scopes);
    if (!parsed) throw new Error('invalid_activity_scopes');
    this.#manifest.scopes = parsed;
    return this;
  }
  setScopeJustifications(justifications: ActivityScopeJustifications): this {
    // At build(), validate the complete set jointly with scopes.
    const value = record(justifications);
    if (!value) throw new Error('invalid_activity_scope_justifications');
    this.#manifest.scopeJustifications = { ...justifications };
    return this;
  }
  setAchievements(definitions: readonly ActivityAchievementDefinition[]): this {
    const parsed = parseActivityAchievements(definitions);
    if (!parsed) throw new Error('invalid_activity_achievements');
    this.#manifest.achievements = parsed;
    return this;
  }
  clearAchievements(): this { delete this.#manifest.achievements; return this; }
  clearScopeJustifications(): this { delete this.#manifest.scopeJustifications; return this; }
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
  readonly scopes = ACTIVITY_SCOPES;
  readonly sensitiveScopes = SENSITIVE_ACTIVITY_SCOPES;
  getEffectiveScopes = effectiveActivityScopes;
  isAvailable = isActivityAvailable;
  getManifestPath(): string { return ACTIVITY_MANIFEST_PATH; }
  openManifest(input: unknown): Activity { return new Activity(input); }
  tryOpenManifest(input: unknown): Activity | null {
    try { return this.openManifest(input); } catch { return null; }
  }
  /** The trusted host must ensure this is an already-reviewed immutable v1 record. */
  readReviewedLegacyManifest = readReviewedLegacyManifest;
  newActivity(id: string): ActivityBuilder { return new ActivityBuilder(id); }
}
export const sharpy = Object.freeze({ activities: Object.freeze(new ActivitiesService()) });

export { ACTIVITY_WORKER_RUNTIME, activityWorker, ActivityViewBuilder, ActivityWorkerApp, parseActivityWorkerRuntime, parseActivityHostMessage, parseActivityWorkerMessage } from './activity-worker.js';
export type { ActivityWorkerRuntime, ActivityNode, ActivityWorkerContext, ActivityHostMessage, ActivityWorkerMessage, ActivityWorkerTransport, ActivityWorkerOptions } from './activity-worker.js';

export { ACTIVITY_SCOPES, ACTIVITY_LAUNCH_SCOPES, ACHIEVEMENT_SCOPES, SENSITIVE_ACTIVITY_SCOPES,
  effectiveActivityScopes, parseActivityScopes, parseActivityScopeJustifications } from './activity-scopes.js';
export type { ActivityScope, ActivityLaunchScope, ActivityLaunchMode, AchievementScope, ActivityScopeJustifications, SensitiveActivityScope } from './activity-scopes.js';

export { isActivityAchievementIcon } from './achievements.js';
