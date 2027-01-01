import { record } from './core.js';

export const ACTIVITY_LAUNCH_SCOPES = Object.freeze(['activity:launch:guest', 'activity:launch:account'] as const);
export const ACHIEVEMENT_SCOPES = Object.freeze([
  'achievements:definitions:read:activity', 'achievements:definitions:create:activity',
  'achievements:progress:read:self', 'achievements:progress:write:self',
  'achievements:progress:read:authorized', 'achievements:progress:write:authorized',
  'achievements:unlock', 'achievements:grant', 'achievements:revoke',
] as const);
/** Account-private annual aggregates and two explicit optional actions. */
export const RECAP_SCOPES = Object.freeze([
  'music:recap:own:read',
  'music:recap:own:playlist:create',
  'music:recap:own:share:prepare',
] as const);
export const ACTIVITY_SCOPES = Object.freeze([...ACTIVITY_LAUNCH_SCOPES, ...ACHIEVEMENT_SCOPES, ...RECAP_SCOPES] as const);
export type ActivityLaunchScope = (typeof ACTIVITY_LAUNCH_SCOPES)[number];
export type AchievementScope = (typeof ACHIEVEMENT_SCOPES)[number];
export type RecapScope = (typeof RECAP_SCOPES)[number];
export type ActivityScope = (typeof ACTIVITY_SCOPES)[number];
export const SENSITIVE_ACTIVITY_SCOPES = Object.freeze([
  'achievements:definitions:create:activity',
  'achievements:progress:write:self', 'achievements:progress:read:authorized', 'achievements:progress:write:authorized',
  'achievements:unlock', 'achievements:grant', 'achievements:revoke',
  ...RECAP_SCOPES,
] as const satisfies readonly ActivityScope[]);
export type SensitiveActivityScope = (typeof SENSITIVE_ACTIVITY_SCOPES)[number];
export type ActivityScopeJustifications = Readonly<Partial<Record<SensitiveActivityScope, string>>>;
export type ActivityLaunchMode = 'guest' | 'account';

export function isAchievementScope(value: unknown): value is AchievementScope {
  return typeof value === 'string' && ACHIEVEMENT_SCOPES.some(scope => scope === value);
}
export function isActivityScope(value: unknown): value is ActivityScope {
  return typeof value === 'string' && ACTIVITY_SCOPES.some(scope => scope === value);
}

function guestSafe(scope: ActivityScope): boolean {
  return scope === 'activity:launch:guest' || scope === 'achievements:definitions:read:activity';
}

/** Validation of declarations, not authorization. At least one launch scope is
 * required; guest-only activities cannot declare account-only capabilities. */
export function parseActivityScopes(input: unknown): readonly ActivityScope[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > ACTIVITY_SCOPES.length ||
      !Array.from(input).every(isActivityScope) || new Set(input).size !== input.length) return null;
  const scopes = Array.from(input) as ActivityScope[];
  if (!scopes.some(scope => ACTIVITY_LAUNCH_SCOPES.some(launch => launch === scope)) ||
      (!scopes.includes('activity:launch:account') && scopes.some(scope => !guestSafe(scope)))) return null;
  return Object.freeze(scopes);
}

/** Exactly the sensitive declared scopes require a developer's explanation.
 * No explanation is a grant; only the trusted host may approve/consent. */
export function parseActivityScopeJustifications(input: unknown, scopes: readonly ActivityScope[]): ActivityScopeJustifications | null {
  const required = SENSITIVE_ACTIVITY_SCOPES.filter(scope => scopes.includes(scope));
  if (input === undefined) return required.length ? null : Object.freeze({});
  const value = record(input);
  if (!required.length || !value || Object.keys(value).length !== required.length || !required.every(scope => Object.hasOwn(value, scope))) return null;
  const result: Partial<Record<SensitiveActivityScope, string>> = {};
  for (const scope of required) {
    const item = value[scope];
    if (typeof item !== 'string' || item.length > 500 || !item || item !== item.trim() ||
        /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(item)) return null;
    result[scope] = item.trim();
  }
  return Object.freeze(result);
}

/** Declaration-derived upper bound for a launch mode. Hosts must intersect
 * with the reviewed immutable manifest, consent, current account and grant
 * state; this function alone is never permission evidence. */
export function effectiveActivityScopes(input: unknown, mode: ActivityLaunchMode): readonly ActivityScope[] {
  const scopes = parseActivityScopes(input);
  if (!scopes || mode !== 'guest' && mode !== 'account' || !scopes.includes(mode === 'guest' ? 'activity:launch:guest' : 'activity:launch:account')) return Object.freeze([]);
  return Object.freeze(scopes.filter(scope => mode === 'guest' ? guestSafe(scope) : scope !== 'activity:launch:guest'));
}
