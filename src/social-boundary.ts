import { copyJson, exact, record, utcTime } from './core.js';

export const socialId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(value) && !/\s/.test(value) &&
  !['constructor', 'prototype', '__proto__'].includes(value);
export const socialText = (value: unknown, maximum: number, minimum = 0): value is string =>
  typeof value === 'string' && value.length >= minimum && value.length <= maximum &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
export const socialCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
export const socialTime = utcTime;
export function socialRecord(raw: unknown, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  const value = record(raw);
  if (!value || !exact(value, required, optional)) throw new Error('invalid_social_data');
  return value;
}
export function socialAssert(value: unknown): asserts value {
  if (!value) throw new Error('invalid_social_data');
}
export function socialRows<T extends { id: string }>(raw: unknown, maximum: number, parse: (raw: unknown) => T): T[] {
  socialAssert(Array.isArray(raw) && raw.length <= maximum);
  const items = raw.map(parse);
  socialAssert(new Set(items.map(item => item.id)).size === items.length);
  return items;
}
export type SocialHandler<Input, Output> = (input: Input) => Output | Promise<Output>;
export type SocialGate<Scope extends string> = (scope: Scope) => boolean | Promise<boolean>;

/** Only for a trusted host. A gate is not proof of server authorization:
 * the handler must independently authorize every operation on the server,
 * including mutation commit. Gate checks additionally fence stale sessions.
 * Bindings expose no transport, caller-supplied identity or newly granted scope. */
export function socialBinding<Scope extends string>(
  raw: unknown, keys: Readonly<Record<string, Scope>>, gate: SocialGate<Scope>,
) {
  const source = record(raw);
  if (!source || typeof gate !== 'function') throw new Error('invalid_social_bindings');
  const handlers = new Map<string, (input: unknown) => unknown>();
  for (const [key, handler] of Object.entries(source)) {
    if (!Object.hasOwn(keys, key) || typeof handler !== 'function') throw new Error('invalid_social_bindings');
    handlers.set(key, handler as (input: unknown) => unknown);
  }
  return async <T>(key: string, input: unknown, parseInput: (raw: unknown) => unknown, parseOutput: (raw: unknown) => T): Promise<T> => {
    const handler = handlers.get(key);
    const scope = keys[key];
    if (!handler || !scope) throw new Error('social_operation_not_bound');
    const safeInput = parseInput(copyJson(input, 65536));
    try {
      if (await gate(scope) !== true) throw new Error('denied');
    } catch { throw new Error('social_access_denied'); }
    let rawOutput: unknown;
    try { rawOutput = await handler(safeInput); } catch { throw new Error('social_operation_failed'); }
    try {
      if (await gate(scope) !== true) throw new Error('denied');
    } catch { throw new Error('social_access_denied'); }
    return parseOutput(copyJson(rawOutput, 512 * 1024));
  };
}
export function socialNone(raw: unknown): null { socialAssert(raw === null); return null; }
export function socialOk(raw: unknown): { ok: true } {
  const row = socialRecord(raw, ['ok']);
  socialAssert(row['ok'] === true);
  return { ok: true };
}
export function socialIds(raw: unknown, maximum = 100): string[] {
  socialAssert(Array.isArray(raw) && raw.length > 0 && raw.length <= maximum && raw.every(socialId));
  socialAssert(new Set(raw).size === raw.length);
  return [...raw];
}
