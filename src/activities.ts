import { ACTIVITY_SCOPES, SENSITIVE_ACTIVITY_SCOPES, effectiveActivityScopes, parseActivityScopes, parseActivityScopeJustifications,
  type ActivityScope, type ActivityScopeJustifications, type ActivityLaunchMode } from './activity-scopes.js';
import { ACTIVITY_ACHIEVEMENT_LIMIT, defineActivityAchievement, type AchievementDefinition } from './achievements.js';
import { parseRuntimeNetwork, type RuntimeNetwork } from './panel-wire.js';
import { SDK_VERSION, exact, isSlug, localeText, record, utcTime, LOCALES, type Locale, type LocalizedText } from './core.js';

const ACTIVITY_MANIFEST_PATH = 'sharpy.activity.json';
export const ACTIVITY_ENTRYPOINT = 'dist/worker/activity.js' as const;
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
export { ACTIVITY_ACHIEVEMENT_LIMIT } from './achievements.js';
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

/** Authoring config only. The reviewed wire format remains ISO UTC strings. */
export type ActivityDefinitionAvailability =
  | { readonly kind: 'permanent' }
  | { readonly kind: 'seasonal'; readonly startsAt: Date; readonly endsAt: Date };
export type ActivityAchievementConfig<Id extends string = string> = Omit<AchievementDefinition<Id>, 'title' | 'description'>;
export interface ActivityLocaleResource<Id extends string = string> {
  readonly locale: string;
  readonly name: string;
  readonly description: string;
  readonly achievements?: Readonly<Record<Id, { readonly title: string; readonly description: string }>>;
}
export type ActivityLocales<Id extends string = string> = Readonly<Record<Locale, ActivityLocaleResource<Id>>>;
export interface ActivityDefinition<Id extends string = string> {
  readonly id: string;
  readonly locales: ActivityLocales<Id>;
  readonly views: readonly string[];
  readonly immersiveViews?: readonly string[];
  readonly scopes: readonly ActivityScope[];
  readonly scopeJustifications?: ActivityScopeJustifications;
  readonly availability: ActivityDefinitionAvailability;
  readonly network?: ActivityNetwork;
  readonly achievements?: readonly ActivityAchievementConfig<Id>[];
}

function dateOnWire(input: unknown): string {
  // Reject lookalikes, proxies, subclasses and overridden instance methods.
  if (!(input instanceof Date) || Object.getPrototypeOf(input) !== Date.prototype || Reflect.ownKeys(input).length) {
    throw new TypeError('invalid_activity_date');
  }
  const time = Date.prototype.getTime.call(input);
  if (!Number.isFinite(time)) throw new TypeError('invalid_activity_date');
  const iso = Date.prototype.toISOString.call(new Date(time));
  // Existing manifest schema accepts 4-digit years, not extended ISO years.
  if (!utcTime(iso)) throw new RangeError('invalid_activity_date');
  return iso;
}

/** Pure local compilation of four explicitly imported resource files. No
 * filesystem access, dynamic imports, network, code execution or new scopes. */
export function defineActivity<const Id extends string>(definition: ActivityDefinition<Id>): Activity {
  const input = record(definition);
  if (!input || !exact(input, ['id', 'locales', 'views', 'scopes', 'availability'],
    ['immersiveViews', 'scopeJustifications', 'network', 'achievements'])) throw new TypeError('invalid_activity_definition');
  const availability = record(input['availability']);
  if (!availability) throw new TypeError('invalid_activity_date');
  let wireAvailability: ActivityAvailability;
  if (availability['kind'] === 'permanent' && exact(availability, ['kind'])) wireAvailability = { kind: 'permanent' };
  else if (availability['kind'] === 'seasonal' && exact(availability, ['kind', 'startsAt', 'endsAt'])) {
    wireAvailability = { kind: 'seasonal', startsAt: dateOnWire(availability['startsAt']), endsAt: dateOnWire(availability['endsAt']) };
  } else throw new TypeError('invalid_activity_date');

  const resourceMap = record(input['locales']);
  if (!resourceMap || !exact(resourceMap, LOCALES)) throw new TypeError('invalid_activity_locales');
  const declared = Object.hasOwn(input, 'achievements');
  const configs = input['achievements'];
  const achievementConfigs: Record<string, unknown>[] = [];
  if (declared) {
    if (!Array.isArray(configs) || configs.length < 1 || configs.length > ACTIVITY_ACHIEVEMENT_LIMIT ||
        Object.getPrototypeOf(configs) !== Array.prototype || Reflect.ownKeys(configs).length !== configs.length + 1) {
      throw new TypeError('invalid_activity_achievements');
    }
    for (let index = 0; index < configs.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(configs, String(index));
      const config = descriptor && descriptor.enumerable && 'value' in descriptor ? record(descriptor.value) : null;
      if (!config || !exact(config, ['id', 'progress'], ['icon', 'hidden']) || !isSlug(config['id']) ||
          achievementConfigs.some(value => value['id'] === config['id'])) throw new TypeError('invalid_activity_achievements');
      achievementConfigs.push(config);
    }
  }
  const ids = achievementConfigs.map(config => config['id'] as string);
  const names: Partial<Record<Locale, string>> = {}, descriptions: Partial<Record<Locale, string>> = {};
  const achievementNames = new Map(ids.map(id => [id, {} as Partial<Record<Locale, string>>]));
  const achievementDescriptions = new Map(ids.map(id => [id, {} as Partial<Record<Locale, string>>]));
  for (const locale of LOCALES) {
    const resource = record(resourceMap[locale]);
    if (!resource || !exact(resource, ['locale','name','description'], declared ? ['achievements'] : []) || resource['locale'] !== locale ||
        typeof resource['name'] !== 'string' || typeof resource['description'] !== 'string') {
      throw new TypeError('invalid_activity_locales');
    }
    names[locale] = resource['name'];
    descriptions[locale] = resource['description'];
    if (declared) {
      const translations = record(resource['achievements']);
      if (!translations || !exact(translations, ids)) throw new TypeError('invalid_activity_achievement_locales');
      for (const id of ids) {
        const value = record(translations[id]);
        if (!value || !exact(value, ['title', 'description']) ||
            typeof value['title'] !== 'string' || typeof value['description'] !== 'string') {
          throw new TypeError('invalid_activity_achievement_locales');
        }
        achievementNames.get(id)![locale] = value['title'];
        achievementDescriptions.get(id)![locale] = value['description'];
      }
    }
  }
  // Existing wire parser remains authoritative for scope justifications,
  // network policy, locale limits, achievement icons/targets and time ordering.
  const { locales: _locales, availability: _availability, achievements: _achievements, ...metadata } = input;
  return new Activity({
    ...metadata, schemaVersion: 2, sdkVersion: SDK_VERSION, entrypoint: ACTIVITY_ENTRYPOINT, availability: wireAvailability,
    name: names, description: descriptions,
    ...(declared ? { achievements: achievementConfigs.map(config => ({
      ...config, title: achievementNames.get(config['id'] as string), description: achievementDescriptions.get(config['id'] as string),
    })) } : {}),
  });
}

/** Google Apps-style service object, metadata only, not host privileges. */
export class ActivitiesService {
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
  define = defineActivity;
}
export default Object.freeze(new ActivitiesService());

export { ACTIVITY_SCOPES, ACTIVITY_LAUNCH_SCOPES, ACHIEVEMENT_SCOPES, RECAP_SCOPES, SENSITIVE_ACTIVITY_SCOPES,
  effectiveActivityScopes, parseActivityScopes, parseActivityScopeJustifications } from './activity-scopes.js';
export type { ActivityScope, ActivityLaunchScope, ActivityLaunchMode, AchievementScope, RecapScope, ActivityScopeJustifications, SensitiveActivityScope } from './activity-scopes.js';

export { isActivityAchievementIcon } from './achievements.js';
