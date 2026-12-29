import { isSlug, record } from './core.js';

/** An operation contract describes local inputs and outputs, not wire schemas
 * or implicit permission. Trusted handlers must validate all runtime inputs. */
export interface ActivityOperationContract { input: unknown; output: unknown }
export type ActivityOperationMap = Record<string, ActivityOperationContract>;
type ContractsShape<Contracts> = { [K in keyof Contracts]: ActivityOperationContract };
export type ActivityOperationHandlers<Contracts extends ContractsShape<Contracts>> = {
  readonly [K in keyof Contracts]: (input: Contracts[K]['input']) => Contracts[K]['output'] | Promise<Contracts[K]['output']>;
};
export interface ActivityOperationsClient<Contracts extends ContractsShape<Contracts>> {
  getNamespace(): string;
  invoke<K extends keyof Contracts & string>(operation: K, input: Contracts[K]['input']): Promise<Contracts[K]['output']>;
}
const operationNamePattern = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
const forbiddenNames = new Set(['__proto__', 'prototype', 'constructor']);
function isOperationName(value: unknown): value is string {
  return typeof value === 'string' && operationNamePattern.test(value) && !/\s/.test(value) && !forbiddenNames.has(value);
}
/** An immutable, per-instance allowlist of host-supplied callables. No global
 * registration or dotted traversal. Binding is for trusted in-process hosts;
 * neither an untrusted activity nor a worker may register host operations.
 * This class performs no auth, input/output validation or network transport. */
class BoundActivityOperations<Contracts extends ContractsShape<Contracts>> implements ActivityOperationsClient<Contracts> {
  #namespace: string;
  #handlers: ReadonlyMap<string, (input: unknown) => unknown>;
  constructor(namespace: string, handlers: ActivityOperationHandlers<Contracts>) {
    if (!isSlug(namespace) || forbiddenNames.has(namespace)) throw new Error('invalid_activity_operation_namespace');
    let source: Record<string, unknown> | null;
    try { source = record(handlers); } catch { source = null; }
    if (!source) throw new Error('invalid_activity_operation_bindings');
    const entries = Object.entries(source);
    if (entries.length < 1 || entries.length > 128 || entries.some(([name, handler]) => !isOperationName(name) || typeof handler !== 'function')) {
      throw new Error('invalid_activity_operation_bindings');
    }
    this.#namespace = namespace;
    this.#handlers = new Map(entries as [string, (input: unknown) => unknown][]);
    Object.freeze(this);
  }
  getNamespace(): string { return this.#namespace; }
  async invoke<K extends keyof Contracts & string>(operation: K, input: Contracts[K]['input']): Promise<Contracts[K]['output']> {
    if (!isOperationName(operation)) throw new Error('activity_operation_not_bound');
    const handler = this.#handlers.get(operation);
    if (!handler) throw new Error('activity_operation_not_bound');
    // Preserve results and errors; never retry or infer permission. The host
    // handler must do its own authorization for this invocation.
    return await handler(input) as Contracts[K]['output'];
  }
}

class ActivityOperationsService {
  bind<Contracts extends ContractsShape<Contracts>>(namespace: string, handlers: ActivityOperationHandlers<Contracts>): ActivityOperationsClient<Contracts> {
    return new BoundActivityOperations<Contracts>(namespace, handlers);
  }
}
export default Object.freeze(new ActivityOperationsService());
