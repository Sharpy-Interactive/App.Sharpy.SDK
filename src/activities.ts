import { SDK_VERSION, exact, isSlug, localeText, record, utcTime, type LocalizedText } from './core.js';

export const ACTIVITY_MANIFEST_PATH = 'sharpy.activity.json';
export type ActivityAvailability =
  | { kind: 'permanent' }
  | { kind: 'seasonal'; startsAt: string; endsAt: string };
export interface ActivityManifest {
  schemaVersion: 1;
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  sdkVersion: typeof SDK_VERSION;
  entrypoint: string;
  views: readonly string[];
  immersiveViews?: readonly string[];
  requiresAccount: boolean;
  availability: ActivityAvailability;
}

/** Metadata import only; this does not authorize or load an executable. */
export function parseActivityManifest(input: unknown): ActivityManifest | null {
  const value = record(input);
  if (!value || !exact(value, ['schemaVersion', 'id', 'name', 'description', 'sdkVersion',
    'entrypoint', 'views', 'requiresAccount', 'availability'], ['immersiveViews']) ||
    value.schemaVersion !== 1 || value.sdkVersion !== SDK_VERSION || !isSlug(value.id) || value.id === 'sbr' || value.id === 'all' ||
    typeof value.requiresAccount !== 'boolean') return null;
  const name = localeText(value.name, 100);
  const description = localeText(value.description, 1000);
  const path = value.entrypoint;
  if (!name || !description || typeof path !== 'string' || path.length > 240 ||
    !/^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:js|mjs)$/.test(path) ||
    /\s/.test(path) || path.split('/').length > 8) return null;
  function views(input: unknown, min: number): string[] | null {
    if (!Array.isArray(input) || input.length < min || input.length > 32 ||
      !Array.from(input).every(isSlug) || new Set(input).size !== input.length) return null;
    return [...input] as string[];
  }
  const allowedViews = views(value.views, 1);
  const immersiveViews = value.immersiveViews === undefined ? undefined : views(value.immersiveViews, 0);
  if (!allowedViews || !allowedViews.includes('overview') || immersiveViews === null || immersiveViews?.some(view => !allowedViews.includes(view))) return null;
  const raw = record(value.availability);
  let availability: ActivityAvailability;
  if (raw?.kind === 'permanent' && exact(raw, ['kind'])) availability = { kind: 'permanent' };
  else if (raw?.kind === 'seasonal' && exact(raw, ['kind', 'startsAt', 'endsAt']) &&
    utcTime(raw.startsAt) && utcTime(raw.endsAt) && Date.parse(raw.startsAt) < Date.parse(raw.endsAt)) {
    availability = { kind: 'seasonal', startsAt: raw.startsAt, endsAt: raw.endsAt };
  } else return null;
  return { schemaVersion: 1, id: value.id, name, description, sdkVersion: SDK_VERSION,
    entrypoint: path, views: allowedViews, ...(immersiveViews ? { immersiveViews } : {}),
    requiresAccount: value.requiresAccount, availability };
}
/** Mirrors existing trusted native activity props. Never expose this to imported code. */
export interface NativeActivityViewProps {
  ownerId: string;
  view: string;
  onClose(): void;
  openView(view: string): void;
}
export function activityAvailable(manifest: ActivityManifest, account: boolean, now = Date.now()): boolean {
  if (manifest.requiresAccount && !account) return false;
  const availability = manifest.availability;
  return availability.kind === 'permanent' ||
    (Date.parse(availability.startsAt) <= now && now < Date.parse(availability.endsAt));
}
