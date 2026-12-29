import { boundedText, copyJson, exact, record } from './core.js';

/** Minimal profile projections: no raw media URLs, roles, credential fields,
 * stable account IDs, internal database objects, signatures or ownership
 * reasons. Host authorization and consent are outside this module. */
export type PanelAchievementDisplay = {
  id: string; title: string; description: string; ownerPercent: number | null;
};
export type PanelCardDisplay = {
  id: string; title: string; issuer: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  rating: 'sfw' | 'questionable' | 'nsfw';
};
export type PanelMedal = 'none' | 'bronze' | 'silver' | 'gold';
export type PanelRaceResult = { rank: number; elapsedMs: number; medal: PanelMedal };
export type PanelRaceHistory = {
  runNumber: number; status: 'running' | 'completed' | 'expired' | 'withdrawn';
  elapsedMs: number | null; medal: PanelMedal | null;
};
export const PUBLIC_PANEL_METRICS = ['public-playlists'] as const;
export const OWNER_PANEL_METRICS = ['playlists', 'liked', 'ordered', 'history', 'tracked'] as const;
export type PanelMetricId = typeof PUBLIC_PANEL_METRICS[number] | typeof OWNER_PANEL_METRICS[number];
export type PanelMetric = { id: PanelMetricId; value: number | null };
const PROJECTION_SCOPES = [
  'achievements:public:read', 'cards:showcase:read', 'cards:showcase:own:read',
  'sbr:leaderboard:read', 'sbr:history:read', 'profile:statistics:read', 'profile:statistics:own:read',
] as const;
type ProjectionScope = typeof PROJECTION_SCOPES[number];
export function isPanelProjectionScope(scope: unknown): scope is ProjectionScope {
  return PROJECTION_SCOPES.some(item => item === scope);
}
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9._:-]{1,128}$/.test(value) && !/\s/.test(value);
const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown, limit: number, min = 0): value is string =>
  boundedText(value, limit, min) && !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
const medals = ['none', 'bronze', 'silver', 'gold'] as const;
const rarity = ['common', 'rare', 'epic', 'legendary'] as const;
const ratings = ['sfw', 'questionable', 'nsfw'] as const;
const statuses = ['running', 'completed', 'expired', 'withdrawn'] as const;
const member = <T>(values: readonly T[], value: unknown): value is T => values.some(item => item === value);

function distinctRows<T>(value: unknown, max: number, parse: (raw: unknown) => T | null, key: (row: T) => string | number): T[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  const rows: T[] = [];
  const keys = new Set<string | number>();
  for (const raw of Array.from(value)) {
    const row = parse(raw);
    if (!row || keys.has(key(row))) return null;
    keys.add(key(row)); rows.push(row);
  }
  return rows;
}
function achievement(raw: unknown): PanelAchievementDisplay | null {
  const row = record(raw);
  if (!row || !exact(row, ['id', 'title', 'description', 'ownerPercent']) || !id(row['id']) ||
      !text(row['title'], 120, 1) || !text(row['description'], 1000) ||
      !(row['ownerPercent'] === null || typeof row['ownerPercent'] === 'number' &&
      Number.isFinite(row['ownerPercent']) && row['ownerPercent'] >= 0 && row['ownerPercent'] <= 100)) return null;
  return { id: row['id'], title: row['title'], description: row['description'], ownerPercent: row['ownerPercent'] };
}
function card(raw: unknown): PanelCardDisplay | null {
  const row = record(raw);
  if (!row || !exact(row, ['id', 'title', 'issuer', 'rarity', 'rating']) || !id(row['id']) ||
      !text(row['title'], 160, 1) || !text(row['issuer'], 64, 1) ||
      !member(rarity, row['rarity']) || !member(ratings, row['rating'])) return null;
  return { id: row['id'], title: row['title'], issuer: row['issuer'], rarity: row['rarity'], rating: row['rating'] };
}
function result(raw: unknown): PanelRaceResult | null {
  const row = record(raw);
  if (!row || !exact(row, ['rank', 'elapsedMs', 'medal']) || !count(row['rank']) || row['rank'] < 1 ||
      row['rank'] > 10 || !count(row['elapsedMs']) || !member(medals, row['medal'])) return null;
  return { rank: row['rank'], elapsedMs: row['elapsedMs'], medal: row['medal'] };
}
function run(raw: unknown): PanelRaceHistory | null {
  const row = record(raw);
  if (!row || !exact(row, ['runNumber', 'status', 'elapsedMs', 'medal']) || !count(row['runNumber']) ||
      row['runNumber'] < 1 || !member(statuses, row['status']) ||
      !(row['elapsedMs'] === null || count(row['elapsedMs'])) ||
      !(row['medal'] === null || member(medals, row['medal']))) return null;
  return { runNumber: row['runNumber'], status: row['status'], elapsedMs: row['elapsedMs'], medal: row['medal'] };
}
function metric(raw: unknown, scope: 'profile:statistics:read' | 'profile:statistics:own:read'): PanelMetric | null {
  const row = record(raw);
  const known: readonly PanelMetricId[] = scope === 'profile:statistics:read' ? PUBLIC_PANEL_METRICS : OWNER_PANEL_METRICS;
  if (!row || !exact(row, ['id', 'value']) || !member(known, row['id']) ||
      !(row['value'] === null || count(row['value']))) return null;
  return { id: row['id'], value: row['value'] };
}
export function parsePanelProjection(scope: ProjectionScope, raw: unknown): object | null {
  let data: Record<string, unknown> | null;
  try { data = record(copyJson(raw, 1024 * 1024)); } catch { return null; }
  if (!data) return null;
  switch (scope) {
    case 'achievements:public:read': {
      if (!exact(data, ['items'])) return null;
      const items = distinctRows(data['items'], 50, achievement, item => item.id);
      return items && { items };
    }
    case 'cards:showcase:read':
    case 'cards:showcase:own:read': {
      const own = scope === 'cards:showcase:own:read';
      if (!exact(data, own ? ['items', 'visible'] : ['items']) || (own && typeof data['visible'] !== 'boolean')) return null;
      const items = distinctRows(data['items'], 50, card, item => item.id);
      return items && (own ? { items, visible: data['visible'] } : { items });
    }
    case 'sbr:leaderboard:read': {
      if (!exact(data, ['result'])) return null;
      if (data['result'] === null) return { result: null };
      const item = result(data['result']);
      return item && { result: item };
    }
    case 'sbr:history:read': {
      if (!exact(data, ['runs'])) return null;
      const runs = distinctRows(data['runs'], 50, run, item => item.runNumber);
      return runs && { runs };
    }
    case 'profile:statistics:read':
    case 'profile:statistics:own:read': {
      if (!exact(data, ['metrics'])) return null;
      const metrics = distinctRows(data['metrics'], 6, raw => metric(raw, scope), item => item.id);
      return metrics && { metrics };
    }
  }
}
