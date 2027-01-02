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
