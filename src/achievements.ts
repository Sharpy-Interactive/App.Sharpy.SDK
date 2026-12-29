import { boundedText, exact, isSlug, LOCALES, record, utcTime, type Locale } from './core.js';

/** Display strings are plain text. English is the required fallback. */
export type AchievementText = string | Readonly<{ en: string } & Partial<Record<Exclude<Locale, 'en'>, string>>>;
export type AchievementProgress = Readonly<{ kind: 'counter' | 'threshold'; target: number }>;
export interface AchievementDefinition<Id extends string = string> {
  readonly id: Id;
  readonly title: AchievementText;
  readonly description: AchievementText;
  /** A host-resolved asset slug, never an executable or remote URL. */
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

/** Only trusted hosts should supply these methods. Every operation must be
 * authorized for the current subject and catalog, atomic and idempotent by
 * operationId. The SDK forwards requests; it cannot grant an achievement. */
export interface AchievementHostAdapter<Id extends string = string> extends AchievementReadAdapter<Id> {
  setProgress?(id: Id, value: number, operationId: string): Promise<AchievementState>;
  increment?(id: Id, amount: number, operationId: string): Promise<AchievementState>;
  unlock?(id: Id, operationId: string): Promise<AchievementState>;
}

export class AchievementCapabilityError extends Error {
  constructor(public readonly capability: 'setProgress' | 'increment' | 'unlock') {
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
    (Object.hasOwn(item, 'icon') && !isSlug(item['icon'])) ||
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
    if (!isSlug(value)) throw new TypeError('invalid_achievement_icon');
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

function checkedProgress(value: unknown, rule: AchievementProgress, increment = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 ||
    (increment && value <= 0) || value > rule.target ||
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

  function connectHost(adapter: AchievementHostAdapter<Id>) {
    const reader = read(adapter);
    async function setProgress(id: Id, value: number, operationId: string): Promise<AchievementState> {
      const definition = getDefinition(id);
      if (typeof adapter.setProgress !== 'function') throw new AchievementCapabilityError('setProgress');
      return checkedState(await adapter.setProgress(id, checkedProgress(value, definition.progress),
        checkedOperationId(operationId)), definition.progress);
    }
    async function increment(id: Id, amount: number, operationId: string): Promise<AchievementState> {
      const definition = getDefinition(id);
      if (typeof adapter.increment !== 'function') throw new AchievementCapabilityError('increment');
      return checkedState(await adapter.increment(id, checkedProgress(amount, definition.progress, true),
        checkedOperationId(operationId)), definition.progress);
    }
    async function unlock(id: Id, operationId: string): Promise<AchievementState> {
      const definition = getDefinition(id);
      if (typeof adapter.unlock !== 'function') throw new AchievementCapabilityError('unlock');
      return checkedState(await adapter.unlock(id, checkedOperationId(operationId)), definition.progress);
    }
    return Object.freeze({ ...reader, setProgress, increment, unlock });
  }
  return Object.freeze({ getDefinition, list: () => list, read, connectHost });
}

export const achievements = Object.freeze({
  define: defineAchievement,
  newAchievement: <const Id extends string>(id: Id) => new AchievementBuilder(id),
  catalog: createAchievementCatalog,
  localize: localizeAchievementText,
});
export const sharpy = Object.freeze({ achievements });
