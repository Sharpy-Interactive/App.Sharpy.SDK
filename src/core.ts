/** Shared data protocol helpers. Not an authorization layer. */
export const SDK_VERSION = '1' as const;
export type Locale = 'ru' | 'en' | 'uk' | 'be';
export type LocalizedText = Readonly<Record<Locale, string>>;
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export const LOCALES: readonly Locale[] = ['ru', 'en', 'uk', 'be'];
export const SLUG = /^[a-z][a-z0-9-]{0,63}$/;
export function isSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG.test(value) && !/\s/.test(value);
}
export function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== 'string' || ['__proto__', 'constructor', 'prototype'].includes(key))) return null;
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (!d || !d.enumerable || !('value' in d)) return null;
  }
  return value as Record<string, unknown>;
}
export function exact(value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []): boolean {
  return required.every(key => Object.hasOwn(value, key)) &&
    Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}
export function boundedText(value: unknown, maximum: number, minimum = 0): value is string {
  return typeof value === 'string' && value.length >= minimum && value.length <= maximum;
}
export function localeText(value: unknown, maximum: number): LocalizedText | null {
  const item = record(value);
  if (!item || !exact(item, LOCALES)) return null;
  if (!LOCALES.every(key => typeof item[key] === 'string' && boundedText((item[key] as string).trim(), maximum, 1) &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(item[key] as string))) return null;
  return Object.freeze({ ru: (item['ru'] as string).trim(), en: (item['en'] as string).trim(), uk: (item['uk'] as string).trim(), be: (item['be'] as string).trim() });
}
export function utcTime(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)) return false;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) &&
    new Date(milliseconds).toISOString() === (value.length === 20 ? value.replace('Z', '.000Z') : value);
}
export function copyJson(value: unknown, maxBytes = 65536): Json {
  let nodes = 0;
  let characters = 0;
  const ancestors = new Set<object>();
  function visit(item: unknown, depth: number): Json {
    if (++nodes > 10000 || depth > 12) throw new Error('invalid_json');
    if (item === null || typeof item === 'boolean') return item;
    if (typeof item === 'number' && Number.isFinite(item)) return item;
    if (typeof item === 'string') {
      characters += item.length;
      if (characters > maxBytes) throw new Error('json_limit');
      return item;
    }
    if (typeof item !== 'object' || item === null || ancestors.has(item)) throw new Error('invalid_json');
    ancestors.add(item);
    try {
      if (Array.isArray(item)) {
        if (Object.getPrototypeOf(item) !== Array.prototype || item.length > 2000 ||
            Reflect.ownKeys(item).length !== item.length + 1) throw new Error('invalid_json');
        return Array.from({ length: item.length }, (_, index) => {
          const d = Object.getOwnPropertyDescriptor(item, String(index));
          if (!d || !d.enumerable || !('value' in d)) throw new Error('invalid_json');
          return visit(d.value, depth + 1);
        });
      }
      const raw = record(item);
      if (!raw) throw new Error('invalid_json');
      return Object.fromEntries(Object.entries(raw).map(([key, data]) => {
        if (key.length > 128) throw new Error('invalid_json');
        characters += key.length;
        if (characters > maxBytes) throw new Error('json_limit');
        return [key, visit(data, depth + 1)];
      }));
    } finally { ancestors.delete(item); }
  }
  const cloned = visit(value, 0);
  if (new TextEncoder().encode(JSON.stringify(cloned)).length > maxBytes) throw new Error('json_limit');
  return cloned;
}
