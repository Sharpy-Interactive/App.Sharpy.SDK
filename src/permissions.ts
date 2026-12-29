import { createPermissionGuards, permissionRules } from './permission-guards.js';
export { createPermissionGuards, permissionRules, PermissionDeniedError } from './permission-guards.js';
export type { PermissionDenialReason, PermissionContextResolver } from './permission-guards.js';

/** A server-owned snapshot. Only explicit own boolean values can confer a role. */
export type RoleFacts<Role extends string> = Readonly<Partial<Record<Role, boolean>>>;

/** A bounded condition that narrows the grants for an action. */
export type RoleRule<Role extends string> =
  | Role
  | { readonly all: readonly RoleRule<Role>[] }
  | { readonly any: readonly RoleRule<Role>[] }
  | { readonly not: RoleRule<Role> };

export type PermissionDecision =
  | { readonly allowed: true; readonly reason: 'granted' }
  | {
      readonly allowed: false;
      readonly reason: 'unknown_action' | 'disabled' | 'missing_grant' | 'condition_failed';
    };

/** Invalid branches invalidate the whole expression, including beneath negation. */
function matchesRule<Role extends string>(
  rule: RoleRule<Role>,
  facts: RoleFacts<Role>,
  knownRoles: ReadonlySet<string>,
): boolean {
  let remaining = 128;
  function evaluate(node: RoleRule<Role>, depth: number): boolean | undefined {
    if (--remaining < 0 || depth > 12) return undefined;
    if (typeof node === 'string') {
      if (!knownRoles.has(node) || (Object.hasOwn(facts, node) && typeof facts[node] !== 'boolean'))
        return undefined;
      return Object.hasOwn(facts, node) && facts[node] === true;
    }
    if (!node || typeof node !== 'object' || Array.isArray(node) || Object.keys(node).length !== 1)
      return undefined;
    if ('not' in node && Object.hasOwn(node, 'not')) {
      const result = evaluate(node.not, depth + 1);
      return result === undefined ? undefined : !result;
    }
    const children =
      'all' in node && Object.hasOwn(node, 'all')
        ? node.all
        : 'any' in node && Object.hasOwn(node, 'any')
          ? node.any
          : undefined;
    if (!Array.isArray(children) || !children.length || children.length > remaining) return undefined;
    const values: boolean[] = [];
    for (const child of children) {
      const value = evaluate(child, depth + 1);
      if (value === undefined) return undefined;
      values.push(value);
    }
    return Object.hasOwn(node, 'all') ? values.every(Boolean) : values.some(Boolean);
  }
  return evaluate(rule, 0) === true;
}

/** Match every trusted identity dimension before binding external evidence to a request. */
export function matchesScope<Keys extends string>(
  expected: Readonly<Record<Keys, string | undefined>>,
  evidence: Readonly<Record<NoInfer<Keys>, string | undefined>>,
): boolean {
  const keys = Object.keys(expected) as Keys[];
  return (
    keys.length > 0 &&
    keys.every((key) => {
      const value = expected[key];
      return (
        typeof value === 'string' &&
        value.trim().length > 0 &&
        Object.hasOwn(evidence, key) &&
        evidence[key] === value
      );
    })
  );
}

/** Read explicitly declared role flags. Inherited properties and non-boolean values never grant access. */
export function bindRoles<const Group extends string, const Name extends string>(
  group: Group,
  names: readonly Name[],
  evidence: Readonly<Partial<Record<Name, boolean>>>,
): RoleFacts<`${Group}.${Name}`> {
  const facts: Partial<Record<`${Group}.${Name}`, boolean>> = {};
  for (const name of names) {
    if (Object.hasOwn(evidence, name) && evidence[name] === true) facts[`${group}.${name}`] = true;
  }
  return Object.freeze(facts);
}

/** Build an isolated policy. Configuration is copied once and can only disable registered grants. */
export function createPermissions<const Role extends string, const Action extends string>(
  definition: {
    readonly roles: readonly Role[];
    readonly grants: Readonly<Record<Action, readonly NoInfer<Role>[]>>;
  },
  disabled = '',
) {
  const validKey = (name: string) => typeof name === 'string' && /^[a-zA-Z][a-zA-Z0-9._-]*$/.test(name);
  const knownRoles = new Set(definition.roles);
  if (knownRoles.size !== definition.roles.length || ![...knownRoles].every(validKey))
    throw new Error('invalid_role_catalog');
  const denied = new Set(
    disabled
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const actions = new Map<Action, readonly Role[]>();
  const keys = new Set<string>();
  for (const action of Object.keys(definition.grants) as Action[]) {
    const roles = definition.grants[action];
    if (!validKey(action) || !Array.isArray(roles) || roles.some((role) => !knownRoles.has(role)))
      throw new Error('invalid_permission_grant');
    keys.add(action);
    for (const role of roles) keys.add(`${action}:${role}`);
    actions.set(
      action,
      Object.freeze([...new Set<Role>(roles)].filter((role) => !denied.has(`${action}:${role}`))),
    );
  }
  for (const key of denied) if (!keys.has(key)) throw new Error('unknown_permission_override');

  /** Check a single known role in the supplied trusted context. */
  function hasRole(role: Role, facts: RoleFacts<Role>): boolean {
    return knownRoles.has(role) && Object.hasOwn(facts, role) && facts[role] === true;
  }

  /** Return a stable decision code without disclosing the subject's other roles. */
  function explain(action: Action, facts: RoleFacts<Role>, rule?: RoleRule<Role>): PermissionDecision {
    const roles = actions.get(action);
    if (!roles) return { allowed: false, reason: 'unknown_action' };
    if (denied.has(action)) return { allowed: false, reason: 'disabled' };
    if (!roles.some((role) => hasRole(role, facts))) return { allowed: false, reason: 'missing_grant' };
    if (rule !== undefined && !matchesRule(rule, facts, knownRoles))
      return { allowed: false, reason: 'condition_failed' };
    return { allowed: true, reason: 'granted' };
  }

  return Object.freeze({
    hasRole,
    explain,
    /** Return a fresh copy of the active grants for each action. */
    list() {
      return Array.from(actions, ([action, roles]) => ({
        action,
        roles: denied.has(action) ? [] : [...roles],
      }));
    },
    /** Check the action and optional additional condition. */
    can(action: Action, facts: RoleFacts<Role>, rule?: RoleRule<Role>): boolean {
      return explain(action, facts, rule).allowed;
    },
  });
}

/** Pure helpers shared by browser previews and authoritative server adapters. */
const permissions = Object.freeze({ create: createPermissions, matchesScope, bindRoles, createGuards: createPermissionGuards, rules: permissionRules });

export default permissions;
