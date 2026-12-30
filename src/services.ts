import { isSlug, LOCALES, type Locale, type LocalizedText } from './core.js';

export type Cleanup = () => void | Promise<void>;
export interface ServiceContext<Host> {
  readonly host: Host;
  readonly signal: AbortSignal;
  readonly locale: Locale;
  translate(copy: LocalizedText): string;
  onDispose(cleanup: Cleanup): void;
}
export interface ServiceInstance {
  readonly ready: Promise<void>;
  readonly signal: AbortSignal;
  dispose(): Promise<void>;
}
export type ServiceSetup<Host> = (context: ServiceContext<Host>) => void | Cleanup | Promise<void | Cleanup>;

/** For trusted service modules. The caller supplies only the ports allowed for this placement.
 * The context is a lifecycle convenience, never a sandbox or authorization boundary. */
export class ServiceDefinition<Host> {
  readonly id: string;
  readonly #setup: ServiceSetup<Host>;
  constructor(id: string, setup: ServiceSetup<Host>) {
    if (!isSlug(id) || typeof setup !== 'function') throw new TypeError('invalid_service');
    this.id = id;
    this.#setup = setup;
  }

  mount(host: Host, locale: Locale): ServiceInstance {
    if (!LOCALES.includes(locale)) throw new TypeError('invalid_locale');
    const controller = new AbortController();
    const { signal } = controller;
    const stack: Cleanup[] = [];
    let closed = false;
    let closing: Promise<void> | undefined;
    function onDispose(cleanup: Cleanup): void {
      if (closed) throw new Error('service_closed');
      if (typeof cleanup !== 'function') throw new TypeError('invalid_cleanup');
      stack.push(cleanup);
    }
    const context: ServiceContext<Host> = Object.freeze({
      host, signal, locale, onDispose,
      translate: (copy: LocalizedText) => copy[locale],
    });
    const start = Promise.resolve().then(async () => {
      if (signal.aborted) return;
      const cleanup = await this.#setup(context);
      if (cleanup !== undefined) onDispose(cleanup);
    });
    function dispose(): Promise<void> {
      if (!closing) {
        closing = start.catch(() => undefined).then(async () => {
          closed = true;
          const errors: unknown[] = [];
          while (stack.length) {
            try { await stack.pop()!(); } catch (error) { errors.push(error); }
          }
          if (errors.length) throw new AggregateError(errors, 'service_cleanup_failed');
        });
        controller.abort();
      }
      return closing;
    }
    const ready = start.catch(async (error: unknown) => {
      try { await dispose(); }
      catch (cleanup) { throw new AggregateError([error, cleanup], 'service_start_failed'); }
      throw error;
    });
    return Object.freeze({ ready, signal, dispose });
  }
}
export class Services {
  define<Host>(id: string, setup: ServiceSetup<Host>): ServiceDefinition<Host> {
    return new ServiceDefinition(id, setup);
  }
}
export default Object.freeze(new Services());

type OperationName<T> = {
  [K in keyof T]-?: T[K] extends (...args: never[]) => unknown ? K : never
}[keyof T] & string;

/**
 * Build a narrow host for trusted modules. Select operations in host code,
 * never from a guest request. Return values still need host-side filtering.
 * This is neither a sandbox nor a replacement for server authorization.
 */
export function selectOperations<Host extends object, const K extends OperationName<Host>>(
  host: Host, names: readonly K[], signal: AbortSignal,
): Readonly<Pick<Host, K>> {
  const selected = Object.create(null) as Pick<Host, K>;
  for (const name of names) {
    if (typeof name !== 'string' || ['constructor', 'prototype', '__proto__'].includes(name)
        || Object.hasOwn(Object.prototype, name) || Object.hasOwn(selected, name)) {
      throw new TypeError('invalid_operation');
    }
    const operation = Object.getOwnPropertyDescriptor(host, name)?.value;
    if (typeof operation !== 'function') throw new TypeError('invalid_operation');
    Object.defineProperty(selected, name, {
      enumerable: true,
      value: (...args: unknown[]) => {
        signal.throwIfAborted();
        return Reflect.apply(operation, host, args);
      },
    });
  }
  return Object.freeze(selected);
}
