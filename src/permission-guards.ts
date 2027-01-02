import type { PermissionDecision, RoleFacts, RoleRule } from './permission.types.js';

export type PermissionDenialReason =
  | Extract<PermissionDecision, { allowed: false }>['reason']
  | 'missing_context'
  | 'invalid_context'
  | 'invalid_receiver'
  | 'context_error';

/** A stable, intentionally minimal error; no user facts or credentials are attached. */
export class PermissionDeniedError<Action extends string = string> extends Error {
  readonly code = 'permission_denied';
  constructor(readonly action: Action, readonly reason: PermissionDenialReason) {
    super('permission_denied');
    this.name = 'PermissionDeniedError';
  }
}

export type PermissionContextResolver<Role extends string> =
  (receiver: object) => RoleFacts<Role> | null | undefined;

type Policy<Role extends string, Action extends string> = {
  explain(action: Action, facts: RoleFacts<Role>, rule?: RoleRule<Role>): PermissionDecision;
};
type Requirement<Role extends string, Action extends string> = {
  readonly action: Action;
  readonly rule: RoleRule<Role> | undefined;
};

/** Copy declarations at registration; mutation later cannot relax an installed guard. */
function copyRule<Role extends string>(rule: RoleRule<Role>): RoleRule<Role> {
  let remaining = 128;
  function copy(node: RoleRule<Role>, depth: number): RoleRule<Role> {
    if (--remaining < 0 || depth > 12) throw new Error('invalid_permission_rule');
    if (typeof node === 'string') return node;
    if (!node || typeof node !== 'object' || Array.isArray(node))
      throw new Error('invalid_permission_rule');
    const keys = Reflect.ownKeys(node);
    if (keys.length !== 1) throw new Error('invalid_permission_rule');
    const key = keys[0];
    const descriptor = key === undefined ? undefined : Object.getOwnPropertyDescriptor(node, key);
    if (!descriptor || !('value' in descriptor)) throw new Error('invalid_permission_rule');
    if (key === 'not') return Object.freeze({ not: copy(descriptor.value, depth + 1) });
    const children: unknown = descriptor.value;
    if ((key !== 'all' && key !== 'any') || !Array.isArray(children) || !children.length || children.length > remaining)
      throw new Error('invalid_permission_rule');
    const values: RoleRule<Role>[] = [];
    for (let index = 0; index < children.length; index++) {
      const child = Object.getOwnPropertyDescriptor(children, String(index));
      if (!child || !('value' in child)) throw new Error('invalid_permission_rule');
      values.push(copy(child.value, depth + 1));
    }
    return Object.freeze(key === 'all' ? { all: Object.freeze(values) } : { any: Object.freeze(values) });
  }
  return copy(rule, 0);
}

/** Convenient immutable condition declarations; evaluated by the same policy engine as literals. */
export const permissionRules = Object.freeze({
  all<const Role extends string>(...rules: readonly RoleRule<Role>[]): RoleRule<Role> {
    return copyRule({ all: rules });
  },
  any<const Role extends string>(...rules: readonly RoleRule<Role>[]): RoleRule<Role> {
    return copyRule({ any: rules });
  },
  not<const Role extends string>(rule: RoleRule<Role>): RoleRule<Role> {
    return copyRule({ not: rule });
  },
});

/** Checked, synchronous host binding. No request arguments are passed to the facts resolver. */
export function createPermissionGuards<Role extends string, Action extends string>(
  policy: Policy<Role, Action>,
  resolveContext: PermissionContextResolver<NoInfer<Role>>,
) {
  const classRequirements = new WeakMap<object, readonly Requirement<Role, Action>[]>();
  // Capture the trusted evaluator once, rather than looking it up on a mutable facade.
  const explain = policy.explain.bind(policy);

  function requirement(action: Action, rule?: RoleRule<Role>): Requirement<Role, Action> {
    return Object.freeze({ action, rule: rule === undefined ? undefined : copyRule(rule) });
  }

  function authorize(receiver: object, required: readonly Requirement<Role, Action>[]) {
    const action = required[0]!.action;
    let context: RoleFacts<Role> | null | undefined;
    try {
      context = resolveContext(receiver);
    } catch {
      throw new PermissionDeniedError(action, 'context_error');
    }
    if (context == null) throw new PermissionDeniedError(action, 'missing_context');
    let facts: Record<string, boolean>;
    try {
      // Only a plain own-data boolean record is a valid snapshot; no getters or promise-like objects.
      if (typeof context !== 'object' || Array.isArray(context) ||
          (Object.getPrototypeOf(context) !== Object.prototype && Object.getPrototypeOf(context) !== null))
        throw new Error('invalid_context');
      facts = Object.create(null) as Record<string, boolean>;
      for (const key of Reflect.ownKeys(context)) {
        const descriptor = Object.getOwnPropertyDescriptor(context, key);
        if (typeof key !== 'string' || !descriptor || !('value' in descriptor) ||
            typeof descriptor.value !== 'boolean')
          throw new Error('invalid_context');
        facts[key] = descriptor.value;
      }
      Object.freeze(facts);
    } catch {
      throw new PermissionDeniedError(action, 'invalid_context');
    }
    for (const check of required) {
      const decision = explain(check.action, facts as RoleFacts<Role>, check.rule);
      if (!decision.allowed) throw new PermissionDeniedError(check.action, decision.reason);
    }
  }

  function wrap(target: object, check: Requirement<Role, Action>, original: (this: object, ...args: never[]) => unknown) {
    return function guarded(this: object, ...args: never[]) {
      let required: Requirement<Role, Action>[];
      try {
        if (this === null || (typeof this !== 'object' && typeof this !== 'function') ||
            !(typeof target === 'function' && this === target) &&
            !Object.prototype.isPrototypeOf.call(target, this))
          throw new Error('invalid_receiver');
        required = [check];
        const seen = new Set<object>();
        // Both the actual receiver's and declaring class's defaults apply, including inherited defaults.
        for (let current: object | null = this; current !== null; current = Object.getPrototypeOf(current)) {
          if (seen.has(current)) throw new Error('invalid_receiver');
          seen.add(current);
          required.push(...(classRequirements.get(current) ?? []));
        }
      } catch {
        throw new PermissionDeniedError(check.action, 'invalid_receiver');
      }
      authorize(this, required);
      return original.apply(this, args);
    };
  }

  return Object.freeze({
    /** Additional constraints for explicitly guarded instance/static methods and accessors.
     * Does not protect construction, unguarded overrides or ordinary JavaScript fields. */
    class(action: Action, rule?: RoleRule<Role>): ClassDecorator {
      const check = requirement(action, rule);
      return (constructor) => {
        for (const target of [constructor, constructor.prototype as object]) {
          classRequirements.set(target, Object.freeze([...(classRequirements.get(target) ?? []), check]));
        }
      };
    },
    /** Guard a legacy TypeScript method (instance or static), preserving receiver and result. */
    method(action: Action, rule?: RoleRule<Role>): MethodDecorator {
      const check = requirement(action, rule);
      return (target, _key, descriptor) => {
        if (!descriptor || typeof descriptor.value !== 'function')
          throw new Error('permission_guard_requires_method');
        descriptor.value = wrap(target, check, descriptor.value as (this: object, ...args: never[]) => unknown) as typeof descriptor.value;
      };
    },
    /** Guard every getter/setter present, even when both belong to the same descriptor. */
    accessor(action: Action, rule?: RoleRule<Role>): MethodDecorator {
      const check = requirement(action, rule);
      return (target, _key, descriptor: PropertyDescriptor) => {
        if (!descriptor || (!descriptor.get && !descriptor.set))
          throw new Error('permission_guard_requires_accessor');
        if (descriptor.get) descriptor.get = wrap(target, check, descriptor.get);
        if (descriptor.set) descriptor.set = wrap(target, check, descriptor.set);
      };
    },
    /** Imperative equivalent for host boundaries that are not methods/accessors. */
    require(receiver: object, action: Action, rule?: RoleRule<Role>): void {
      if (receiver === null || (typeof receiver !== 'object' && typeof receiver !== 'function'))
        throw new PermissionDeniedError(action, 'invalid_receiver');
      authorize(receiver, [requirement(action, rule)]);
    },
  });
}
