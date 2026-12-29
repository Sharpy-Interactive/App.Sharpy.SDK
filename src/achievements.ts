import { ACHIEVEMENT_SCOPES, isAchievementScope, type AchievementScope } from './activity-scopes.js';
import { boundedText, exact, isSlug, LOCALES, record, utcTime, type Locale } from './core.js';

/** Inert relative image asset names from a reviewed package, not arbitrary URLs. */
export function isActivityAchievementIcon(input: unknown): input is string {
  return typeof input === 'string' && input.length <= 240 && input.split('/').length <= 8 &&
    /^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:png|jpe?g|webp)$/i.test(input) &&
    !/\s/.test(input);
}
/** Display strings are plain text. English is the required fallback. */
export type AchievementText = string | Readonly<{ en: string } & Partial<Record<Exclude<Locale, 'en'>, string>>>;
export type AchievementProgress = Readonly<{ kind: 'counter' | 'threshold'; target: number }>;
export interface AchievementDefinition<Id extends string = string> {
  readonly id: Id;
  readonly title: AchievementText;
  readonly description: AchievementText;
  /** A host-resolved asset slug or inert package-relative image path; no remote URL. */
  readonly icon?: string;
  readonly hidden?: boolean;
  readonly progress: AchievementProgress;
}

/** State is authoritative host data, not a local entitlement. */
export interface AchievementState {
  readonly progress: number;
  readonly unlocked: boolean;
  readonly unlockedAt: string | null;
}

export interface AchievementReadAdapter<Id extends string = string> {
  getState(id: Id): Promise<AchievementState>;
}

export class AchievementCapabilityError extends Error {
  constructor(public readonly capability: AchievementScope) {
    super('achievement_capability_unavailable');
    this.name = 'AchievementCapabilityError';
  }
}

function text(value: unknown, maximum: number): AchievementText {
  const valid = (item: unknown): item is string =>
    boundedText(item, maximum, 1) && item.trim().length > 0 && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(item);
  if (valid(value)) return value.trim();
  const localized = record(value);
  if (!localized || !exact(localized, ['en'], LOCALES.filter(locale => locale !== 'en')) ||
    !Object.values(localized).every(valid)) throw new TypeError('invalid_achievement_text');
  const result: { en: string } & Partial<Record<Exclude<Locale, 'en'>, string>> = { en: (localized['en'] as string).trim() };
  for (const locale of LOCALES) {
    if (locale !== 'en' && valid(localized[locale])) result[locale] = localized[locale].trim();
  }
  return Object.freeze(result);
}

export function localizeAchievementText(value: AchievementText, locale: Locale): string {
  return typeof value === 'string' ? value : value[locale] ?? value.en;
}

function progressDefinition(value: unknown): AchievementProgress {
  const item = record(value);
  if (!item || !exact(item, ['kind', 'target'])) throw new TypeError('invalid_achievement_progress');
  const kind = item['kind'];
  const target = item['target'];
  if ((kind !== 'counter' && kind !== 'threshold') || typeof target !== 'number' ||
    !Number.isFinite(target) || target <= 0 || target > Number.MAX_SAFE_INTEGER ||
    (kind === 'counter' && !Number.isSafeInteger(target))) throw new RangeError('invalid_achievement_target');
  return Object.freeze({ kind, target });
}

export function defineAchievement<const Id extends string>(definition: AchievementDefinition<Id>): AchievementDefinition<Id> {
  const item = record(definition);
  if (!item || !exact(item, ['id', 'title', 'description', 'progress'], ['icon', 'hidden']) || !isSlug(item['id']) ||
    (Object.hasOwn(item, 'icon') && !isSlug(item['icon']) && !isActivityAchievementIcon(item['icon'])) ||
    (Object.hasOwn(item, 'hidden') && typeof item['hidden'] !== 'boolean')) throw new TypeError('invalid_achievement_definition');
  return Object.freeze({
    id: definition.id,
    title: text(item['title'], 120),
    description: text(item['description'], 1000),
    progress: progressDefinition(item['progress']),
    ...(definition.icon !== undefined ? { icon: definition.icon } : {}),
    ...(definition.hidden !== undefined ? { hidden: definition.hidden } : {}),
  });
}

export function defineActivityAchievement<const Id extends string>(definition: AchievementDefinition<Id>): AchievementDefinition<Id> {
  const validated = defineAchievement(definition);
  const canonicalText = (value: AchievementText): boolean => typeof value === 'string'
    ? value === value.trim() : Object.values(value).every(item => item === item.trim());
  if (!canonicalText(definition.title) || !canonicalText(definition.description)) throw new TypeError('invalid_achievement_text');
  if (validated.icon !== undefined && !isActivityAchievementIcon(validated.icon)) throw new TypeError('invalid_activity_achievement_icon');
  return validated;
}

export class AchievementBuilder<Id extends string> {
  private name: AchievementText | undefined;
  private details: AchievementText | undefined;
  private rule: AchievementProgress | undefined;
  private asset: string | undefined;
  private concealed: boolean | undefined;
  constructor(private readonly id: Id) {
    if (!isSlug(id)) throw new TypeError('invalid_achievement_id');
  }
  title(value: AchievementText): this { this.name = text(value, 120); return this; }
  description(value: AchievementText): this { this.details = text(value, 1000); return this; }
  counter(target: number): this { this.rule = progressDefinition({ kind: 'counter', target }); return this; }
  threshold(target: number): this { this.rule = progressDefinition({ kind: 'threshold', target }); return this; }
  icon(value: string): this {
    if (!isSlug(value) && !isActivityAchievementIcon(value)) throw new TypeError('invalid_achievement_icon');
    this.asset = value;
    return this;
  }
  hidden(value = true): this { this.concealed = value; return this; }
  build(): AchievementDefinition<Id> {
    if (this.name === undefined || this.details === undefined || this.rule === undefined) throw new TypeError('incomplete_achievement_definition');
    return defineAchievement({ id: this.id, title: this.name, description: this.details, progress: this.rule,
      ...(this.asset === undefined ? {} : { icon: this.asset }),
      ...(this.concealed === undefined ? {} : { hidden: this.concealed }),
    });
  }
}

function checkedProgress(value: unknown, rule: AchievementProgress): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 ||
    value > rule.target ||
    (rule.kind === 'counter' && !Number.isSafeInteger(value))) throw new RangeError('invalid_achievement_progress');
  return value;
}

function checkedState(value: unknown, rule: AchievementProgress): AchievementState {
  const data = record(value);
  if (!data || !exact(data, ['progress', 'unlocked', 'unlockedAt']) || typeof data['unlocked'] !== 'boolean' ||
    (data['unlocked'] ? !utcTime(data['unlockedAt']) : data['unlockedAt'] !== null)) throw new TypeError('invalid_achievement_state');
  return Object.freeze({ progress: checkedProgress(data['progress'], rule), unlocked: data['unlocked'],
    unlockedAt: data['unlockedAt'] as string | null });
}

function checkedOperationId(value: string): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128 ||
    !/^[a-zA-Z0-9._:-]+$/.test(value)) throw new TypeError('invalid_achievement_operation_id');
  return value;
}

export function createAchievementCatalog<const Id extends string>(definitions: readonly AchievementDefinition<Id>[]) {
  if (!Array.isArray(definitions) || definitions.length > 10000) throw new RangeError('invalid_achievement_catalog');
  const entries = new Map<Id, AchievementDefinition<Id>>();
  for (const item of definitions) {
    const definition = defineAchievement<Id>(item);
    if (entries.has(definition.id)) throw new TypeError('duplicate_achievement_id');
    entries.set(definition.id, definition);
  }
  const list = Object.freeze([...entries.values()]);
  function getDefinition(id: Id): AchievementDefinition<Id> {
    const definition = entries.get(id);
    if (!definition) throw new RangeError('unknown_achievement_id');
    return definition;
  }

  function read(adapter: AchievementReadAdapter<Id>) {
    if (typeof adapter?.getState !== 'function') throw new TypeError('achievement_read_adapter_required');
    async function getAchievement(id: Id) {
      const definition = getDefinition(id);
      const state = checkedState(await adapter.getState(id), definition.progress);
      return Object.freeze({ definition, state });
    }
    return Object.freeze({
      getAchievement,
      async getProgress(id: Id): Promise<number> { return (await getAchievement(id)).state.progress; },
      async isUnlocked(id: Id): Promise<boolean> { return (await getAchievement(id)).state.unlocked; },
    });
  }

  return Object.freeze({ getDefinition, list: () => list, read });
}

/** Typed rule implementation supplied by reviewed local TS/JS. Its result
 * is a proposal, never a receipt, identity, durable progress or award. */
export type AchievementConditionResult = Readonly<{ progress: number; unlocked: boolean }>;
export type AchievementCondition<Evidence> = (evidence: Readonly<Evidence>) => number | boolean | AchievementConditionResult;

export interface AchievementProgressProposal<Id extends string = string> {
  readonly id: Id;
  readonly progress: number;
  readonly completed: boolean;
  /** Independent proposed unlock; false is never a revocation command. */
  readonly unlocked: boolean;
}

export const ACTIVITY_ACHIEVEMENT_LIMIT = 100;

/** Bind reviewed declarative definitions to local implementation functions.
 * No generated-only metadata requirement or repository code execution in API.
 * Purity and evidence validity are the reviewed caller's responsibilities. */
export function createRuleCatalog<Evidence, const Id extends string = string>(
  metadata: readonly AchievementDefinition<Id>[],
  rules: Readonly<Record<NoInfer<Id>, AchievementCondition<Evidence>>>,
) {
  if (!Array.isArray(metadata) || metadata.length < 1 || metadata.length > ACTIVITY_ACHIEVEMENT_LIMIT) {
    throw new RangeError('invalid_activity_achievement_catalog');
  }
  const entries = new Map<Id, { readonly definition: AchievementDefinition<Id>; readonly calculate: AchievementCondition<Evidence> }>();
  const ruleMap = record(rules);
  if (!ruleMap) throw new TypeError('invalid_achievement_rules');
  const definitions = Object.freeze(Array.from<AchievementDefinition<Id>>(metadata).map(item => defineActivityAchievement<Id>(item)));
  const ids = definitions.map(definition => definition.id);
  if (new Set(ids).size !== ids.length) throw new TypeError('duplicate_achievement_id');
  if (!exact(ruleMap, ids) || !Object.values(ruleMap).every(value => typeof value === 'function')) {
    throw new TypeError('invalid_achievement_rules');
  }
  for (const definition of definitions) {
    entries.set(definition.id, Object.freeze({ definition, calculate: rules[definition.id] }));
  }
  function evaluateOne(id: Id, evidence: Readonly<Evidence>): AchievementProgressProposal<Id> {
    const entry = entries.get(id);
    if (!entry) throw new RangeError('unknown_achievement_id');
    const calculate = entry.calculate;
    const proposed = calculate(evidence);
    const explicit = typeof proposed === 'object' && proposed !== null ? record(proposed) : null;
    if (typeof proposed === 'object' &&
        (!explicit || !exact(explicit, ['progress', 'unlocked']) || typeof explicit['unlocked'] !== 'boolean')) {
      throw new TypeError('invalid_achievement_condition_result');
    }
    const progress = checkedProgress(
      explicit ? explicit['progress'] :
        proposed === true ? entry.definition.progress.target : proposed === false ? 0 : proposed,
      entry.definition.progress,
    );
    const completed = progress === entry.definition.progress.target;
    return Object.freeze({ id, progress, completed, unlocked: explicit ? explicit['unlocked'] as boolean : completed });
  }
  return Object.freeze({
    listDefinitions: (): readonly AchievementDefinition<Id>[] => definitions,
    evaluateOne,
    evaluate: (evidence: Readonly<Evidence>): readonly AchievementProgressProposal<Id>[] =>
      Object.freeze(definitions.map(({ id }) => evaluateOne(id, evidence))),
  });
}

/** A server-bound namespace is implicit. Never accept a raw account ID;
 * cross-user access uses a host-issued opaque authorization reference. */
export type AchievementSubject = Readonly<{ kind: 'self' } | { kind: 'authorized'; reference: string }>;
export interface VersionedAchievementDefinition<Id extends string = string> {
  readonly definition: AchievementDefinition<Id>;
  readonly revision: number;
}
export interface AchievementDefinitionPage {
  readonly items: readonly VersionedAchievementDefinition[];
  readonly nextCursor: string | null;
}
export interface AchievementAuthorityEvidence {
  /** Opaque host-issued receipt, independently verified against current
   * namespace, subject, operation, rule and server-side evidence. */
  readonly receipt: string;
}
export interface ScopedAchievementHostAdapter {
  /** Trusted adapter's current effective grants, NOT a developer manifest.
   * Authorization must also be rechecked atomically by every host operation. */
  effectiveScopes(): readonly AchievementScope[];
  getDefinition?(id: string): Promise<VersionedAchievementDefinition>;
  listDefinitions?(limit: number, cursor: string | null): Promise<AchievementDefinitionPage>;
  /** Register only a declaration matching the exact currently reviewed
   * artifact catalog in the bound activity namespace. The host verifies
   * the full definition and version before any persistence; callers cannot
   * create arbitrary runtime definitions or update existing metadata. */
  createDefinition?(definition: AchievementDefinition, operationId: string): Promise<VersionedAchievementDefinition>;
  getState?(id: string, subject: AchievementSubject): Promise<AchievementState>;
  setProgress?(id: string, subject: AchievementSubject, value: number, operationId: string): Promise<AchievementState>;
  increment?(id: string, subject: AchievementSubject, amount: number, operationId: string): Promise<AchievementState>;
  unlock?(id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string): Promise<AchievementState>;
  grant?(id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string): Promise<AchievementState>;
  revoke?(id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string): Promise<AchievementState>;
}

function checkedId(value: unknown): string {
  if (!isSlug(value)) throw new TypeError('invalid_achievement_id');
  return value;
}
function checkedRevision(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new RangeError('invalid_achievement_revision');
  return value;
}
function checkedReference(value: unknown): string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 512 || !/^[a-zA-Z0-9._:-]+$/.test(value)) {
    throw new TypeError('invalid_achievement_reference');
  }
  return value;
}
function checkedSubject(value: unknown): AchievementSubject {
  const subject = record(value);
  if (subject?.['kind'] === 'self' && exact(subject, ['kind'])) return Object.freeze({ kind: 'self' });
  if (subject?.['kind'] === 'authorized' && exact(subject, ['kind', 'reference'])) {
    return Object.freeze({ kind: 'authorized', reference: checkedReference(subject['reference']) });
  }
  throw new TypeError('invalid_achievement_subject');
}
function checkedEvidence(value: unknown): AchievementAuthorityEvidence {
  const evidence = record(value);
  if (!evidence || !exact(evidence, ['receipt'])) throw new TypeError('invalid_achievement_evidence');
  return Object.freeze({ receipt: checkedReference(evidence['receipt']) });
}
function checkedScopedDefinition(value: unknown, id?: string): VersionedAchievementDefinition {
  const item = record(value);
  if (!item || !exact(item, ['definition', 'revision'])) {
    throw new TypeError('invalid_achievement_definition_state');
  }
  const definition = defineActivityAchievement(item['definition'] as AchievementDefinition);
  if (id !== undefined && definition.id !== id) throw new TypeError('invalid_achievement_definition_id');
  return Object.freeze({ definition, revision: checkedRevision(item['revision']) });
}
function checkedScopedProgress(value: unknown, increment = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER ||
      (increment && value <= 0)) throw new RangeError('invalid_achievement_progress');
  return value;
}
function checkedScopedState(value: unknown): AchievementState {
  // Host enforces the stored definition's counter/threshold rule and target.
  // Never return definition metadata or arbitrary identity fields through a progress API.
  const item = record(value);
  if (!item || !exact(item, ['progress', 'unlocked', 'unlockedAt']) || typeof item['unlocked'] !== 'boolean' ||
      (item['unlocked'] ? !utcTime(item['unlockedAt']) : item['unlockedAt'] !== null)) throw new TypeError('invalid_achievement_state');
  return Object.freeze({ progress: checkedScopedProgress(item['progress']), unlocked: item['unlocked'], unlockedAt: item['unlockedAt'] as string | null });
}

/** Server-facing client. Binding an adapter does not authorize or persist
 * anything. Imported workers must never receive this trusted adapter.
 * Every write is idempotent by operationId. Updated metadata comes only
 * from new reviewed repository versions, resolved by the host using the
 * stable activity namespace and definition ID. No edit/archive/delete RPC. */
export function connectScopedAchievementHost(adapter: ScopedAchievementHostAdapter) {
  if (typeof adapter?.effectiveScopes !== 'function') throw new TypeError('achievement_scoped_adapter_required');
  function authorize(scope: AchievementScope): void {
    const scopes = adapter.effectiveScopes();
    if (!Array.isArray(scopes) || !Array.from(scopes).every(isAchievementScope) ||
        new Set(scopes).size !== scopes.length || !scopes.includes(scope)) throw new AchievementCapabilityError(scope);
  }
  function missing(scope: AchievementScope): never { throw new AchievementCapabilityError(scope); }
  function progressScope(subject: AchievementSubject, write: boolean): AchievementScope {
    return write ? subject.kind === 'self' ? 'achievements:progress:write:self' : 'achievements:progress:write:authorized'
      : subject.kind === 'self' ? 'achievements:progress:read:self' : 'achievements:progress:read:authorized';
  }
  async function getDefinition(id: string): Promise<VersionedAchievementDefinition> {
    const scope = 'achievements:definitions:read:activity';
    authorize(scope); const checked = checkedId(id);
    return checkedScopedDefinition(await (adapter.getDefinition ? adapter.getDefinition(checked) : missing(scope)), checked);
  }
  async function listDefinitions(limit = 50, cursor: string | null = null): Promise<AchievementDefinitionPage> {
    const scope = 'achievements:definitions:read:activity';
    authorize(scope);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new RangeError('invalid_achievement_limit');
    const page = record(await (adapter.listDefinitions ? adapter.listDefinitions(limit, cursor === null ? null : checkedReference(cursor)) : missing(scope)));
    if (!page || !exact(page, ['items', 'nextCursor']) || !Array.isArray(page['items']) || page['items'].length > limit) {
      throw new TypeError('invalid_achievement_page');
    }
    const items = Array.from(page['items']).map(item => checkedScopedDefinition(item));
    if (new Set(items.map(item => item.definition.id)).size !== items.length) throw new TypeError('duplicate_achievement_id');
    return Object.freeze({ items: Object.freeze(items), nextCursor: page['nextCursor'] === null ? null : checkedReference(page['nextCursor']) });
  }
  async function createDefinition(definition: AchievementDefinition, operationId: string): Promise<VersionedAchievementDefinition> {
    const scope = 'achievements:definitions:create:activity';
    authorize(scope); const checked = defineActivityAchievement(definition);
    return checkedScopedDefinition(await (adapter.createDefinition ? adapter.createDefinition(checked, checkedOperationId(operationId)) : missing(scope)), checked.id);
  }
  async function getState(id: string, subject: AchievementSubject = { kind: 'self' }): Promise<AchievementState> {
    const target = checkedSubject(subject), scope = progressScope(target, false);
    authorize(scope);
    return checkedScopedState(await (adapter.getState ? adapter.getState(checkedId(id), target) : missing(scope)));
  }
  async function setProgress(id: string, subject: AchievementSubject, value: number, operationId: string): Promise<AchievementState> {
    const target = checkedSubject(subject), scope = progressScope(target, true);
    authorize(scope);
    return checkedScopedState(await (adapter.setProgress ? adapter.setProgress(checkedId(id), target, checkedScopedProgress(value), checkedOperationId(operationId)) : missing(scope)));
  }
  async function increment(id: string, subject: AchievementSubject, amount: number, operationId: string): Promise<AchievementState> {
    const target = checkedSubject(subject), scope = progressScope(target, true);
    authorize(scope);
    return checkedScopedState(await (adapter.increment ? adapter.increment(checkedId(id), target, checkedScopedProgress(amount, true), checkedOperationId(operationId)) : missing(scope)));
  }
  async function changeAward(scope: 'achievements:unlock' | 'achievements:grant' | 'achievements:revoke',
    method: 'unlock' | 'grant' | 'revoke', id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string): Promise<AchievementState> {
    const target = checkedSubject(subject);
    authorize(scope);
    // Award authority does not imply access to another person's progress.
    if (target.kind === 'authorized') authorize('achievements:progress:write:authorized');
    const action = adapter[method];
    if (!action) return missing(scope);
    const state = checkedScopedState(await action.call(adapter, checkedId(id), target, checkedEvidence(evidence), checkedOperationId(operationId)));
    if (state.unlocked !== (method !== 'revoke')) throw new TypeError('invalid_achievement_award_result');
    return state;
  }
  return Object.freeze({ getDefinition, listDefinitions, createDefinition, getState,
    setProgress, increment,
    unlock: (id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string) => changeAward('achievements:unlock', 'unlock', id, subject, evidence, operationId),
    grant: (id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string) => changeAward('achievements:grant', 'grant', id, subject, evidence, operationId),
    revoke: (id: string, subject: AchievementSubject, evidence: AchievementAuthorityEvidence, operationId: string) => changeAward('achievements:revoke', 'revoke', id, subject, evidence, operationId),
  });
}

const achievements = Object.freeze({
  define: defineAchievement,
  newAchievement: <const Id extends string>(id: Id) => new AchievementBuilder(id),
  catalog: createAchievementCatalog,
  createRuleCatalog,
  localize: localizeAchievementText,
  scopes: ACHIEVEMENT_SCOPES,
  connectHost: connectScopedAchievementHost,
});


export { ACHIEVEMENT_SCOPES } from './activity-scopes.js';
export type { AchievementScope } from './activity-scopes.js';

export default achievements;
