import { copyJson, exact, record } from './core.js';
import type { RecapScope } from './activity-scopes.js';
import { socialAssert, socialBinding, socialNone, socialOk, type SocialGate } from './social-boundary.js';

export type { RecapScope } from './activity-scopes.js';

/** The reviewed annual season is November UTC. The period contains the
 * twelve complete months before it, never an inferred listening history. */
export interface RecapSeason {
  readonly year: number;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly months: readonly string[];
}

export function recapSeason(year: number): RecapSeason {
  if (!Number.isInteger(year) || year < 2027 || year > 2099) {
    throw new TypeError('invalid_recap_year');
  }
  const startsAt = new Date(Date.UTC(year, 10, 1)).toISOString();
  return Object.freeze({
    year,
    startsAt,
    endsAt: new Date(Date.UTC(year, 11, 1)).toISOString(),
    periodStart: new Date(Date.UTC(year - 1, 10, 1)).toISOString(),
    periodEnd: startsAt,
    months: Object.freeze(Array.from({ length: 12 }, (_, i) =>
      new Date(Date.UTC(year - 1, 10 + i, 1)).toISOString().slice(0, 7),
    )),
  });
}

/**
 * Bounded aggregate from a reviewed, self-only host capability.
 * No account selectors, provider IDs, play timestamps, requester metadata,
 * audio or external URLs cross this boundary.
 *
 * Counts represent recorded listening occurrences, not queue requests.
 * Listening duration is null unless actual playback time was measured.
 * Coverage distinguishes incomplete collection from a true zero.
 */
export interface RankedTrack {
  readonly title: string;
  readonly artist: string;
  readonly plays: number;
}
export interface RankedArtist {
  readonly name: string;
  readonly plays: number;
}
export interface MonthSummary {
  readonly month: string;
  readonly coverage: 'complete' | 'partial' | 'unavailable';
  readonly plays: number | null;
  readonly listenedMs: number | null;
}
export interface RecapSnapshot {
  readonly status: 'ready';
  readonly year: number;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly coverage: 'complete' | 'partial';
  readonly totalPlays: number;
  readonly listenedMs: number | null;
  readonly months: readonly MonthSummary[];
  readonly topTracks: readonly RankedTrack[];
  readonly topArtists: readonly RankedArtist[];
  readonly genre: string | null;
  readonly discovery: RankedTrack | null;
  readonly canCreatePlaylist: boolean;
  readonly canShareCard: boolean;
}
export type RecapReadResult = RecapSnapshot | Readonly<{ status: 'unavailable' }>;

const UNAVAILABLE = Object.freeze({ status: 'unavailable' } as const);
const MAX_PLAYS = 1_000_000;
const MAX_MS = 366 * 24 * 60 * 60 * 1000;
const forbiddenText = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;

function boundedInt(raw: unknown, max: number): raw is number {
  return typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0 && raw <= max;
}

function duration(raw: unknown): raw is number | null {
  return raw === null || boundedInt(raw, MAX_MS);
}

function text(raw: unknown, max = 150): raw is string {
  return typeof raw === 'string' && raw.length > 0 && raw.length <= max &&
    raw === raw.trim() && !forbiddenText.test(raw);
}

function rankedTrack(raw: unknown): RankedTrack | null {
  const row = record(raw);
  if (!row || !exact(row, ['title', 'artist', 'plays']) ||
      !text(row['title']) || !text(row['artist']) ||
      !boundedInt(row['plays'], MAX_PLAYS) || row['plays'] === 0) return null;
  return Object.freeze({ title: row['title'], artist: row['artist'], plays: row['plays'] });
}

function rankedArtist(raw: unknown): RankedArtist | null {
  const row = record(raw);
  if (!row || !exact(row, ['name', 'plays']) || !text(row['name']) ||
      !boundedInt(row['plays'], MAX_PLAYS) || row['plays'] === 0) return null;
  return Object.freeze({ name: row['name'], plays: row['plays'] });
}

function rankings<T extends { readonly plays: number }>(
  raw: unknown, parse: (value: unknown) => T | null, total: number,
): readonly T[] | null {
  if (!Array.isArray(raw) || raw.length > 5) return null;
  const rows: T[] = [];
  for (const item of raw) {
    const row = parse(item);
    const previous = rows.at(-1);
    if (!row || row.plays > total || (previous && row.plays > previous.plays)) return null;
    rows.push(row);
  }
  return Object.freeze(rows);
}

function readMonths(
  raw: unknown, season: RecapSeason, coverage: RecapSnapshot['coverage'],
  total: number, listenedMs: number | null,
) {
  if (!Array.isArray(raw) || raw.length !== 12) return null;
  const result: MonthSummary[] = [];
  for (const [index, input] of raw.entries()) {
    const month = record(input);
    if (!month || !exact(month, ['month', 'coverage', 'plays', 'listenedMs']) ||
        typeof month['month'] !== 'string' || month['month'] !== season.months[index] ||
        !duration(month['listenedMs'])) return null;
    const monthCoverage = month['coverage'];
    const plays = month['plays'];
    if (monthCoverage !== 'complete' && monthCoverage !== 'partial' && monthCoverage !== 'unavailable') return null;
    if (monthCoverage === 'unavailable') {
      if (plays !== null || month['listenedMs'] !== null) return null;
    } else if (!boundedInt(plays, MAX_PLAYS)) return null;
    result.push(Object.freeze({
      month: month['month'], coverage: monthCoverage,
      plays: plays as number | null, listenedMs: month['listenedMs'],
    }));
  }
  if (result.reduce((sum, item) => sum + (item.plays ?? 0), 0) !== total ||
      (coverage === 'complete' && result.some(item => item.coverage !== 'complete')) ||
      result.every(item => item.coverage === 'unavailable')) return null;
  if (listenedMs !== null && (
      result.some(item => item.coverage !== 'unavailable' && item.listenedMs === null) ||
      result.reduce((sum, item) => sum + (item.listenedMs ?? 0), 0) !== listenedMs)) return null;
  return Object.freeze(result);
}

/** Strictly accept the reviewed projection for this exact season only.
 * Incomplete or stale payloads fail closed instead of producing fictional stats. */
export function parseRecapProjection(raw: unknown, expectedYear: number): RecapReadResult | null {
  try {
    const season = recapSeason(expectedYear);
    const value = record(copyJson(raw, 65_536));
    if (value && exact(value, ['status']) && value['status'] === 'unavailable') return UNAVAILABLE;
    if (!value || value['status'] !== 'ready' || !exact(value, [
      'status', 'year', 'periodStart', 'periodEnd', 'coverage', 'totalPlays',
      'listenedMs', 'months', 'topTracks', 'topArtists', 'genre', 'discovery',
      'canCreatePlaylist', 'canShareCard',
    ])) return null;

    const { year, periodStart, periodEnd, coverage, totalPlays, listenedMs, genre,
      canCreatePlaylist, canShareCard } = value;
    if (year !== season.year || periodStart !== season.periodStart || periodEnd !== season.periodEnd ||
        (coverage !== 'complete' && coverage !== 'partial') ||
        !boundedInt(totalPlays, MAX_PLAYS) || !duration(listenedMs) ||
        (genre !== null && !text(genre, 100)) ||
        typeof canCreatePlaylist !== 'boolean' || typeof canShareCard !== 'boolean') return null;

    const months = readMonths(value['months'], season, coverage, totalPlays, listenedMs);
    const topTracks = rankings(value['topTracks'], rankedTrack, totalPlays);
    const topArtists = rankings(value['topArtists'], rankedArtist, totalPlays);
    const discovery = value['discovery'] === null ? null : rankedTrack(value['discovery']);
    if (!months || !topTracks || !topArtists || (value['discovery'] !== null && !discovery) ||
        (discovery && discovery.plays > totalPlays) ||
        (totalPlays === 0 && (genre !== null || discovery !== null || canCreatePlaylist))) return null;

    return Object.freeze({
      status: 'ready', year, periodStart, periodEnd, coverage, totalPlays, listenedMs,
      months, topTracks, topArtists, genre, discovery,
      canCreatePlaylist: canCreatePlaylist && topTracks.length > 0, canShareCard,
    });
  } catch {
    return null;
  }
}


const scopes = Object.freeze({
  getCurrentSeason: 'music:recap:own:read',
  createTopTracksPlaylist: 'music:recap:own:playlist:create',
  prepareShareCard: 'music:recap:own:share:prepare',
} as const satisfies Record<string, RecapScope>);

export interface RecapBindings {
  /** Trusted handler obtains self and current season from its verified lease;
   * no caller-supplied owner, playlist ID, media URL or time filter. */
  getCurrentSeason?: () => RecapReadResult | Promise<RecapReadResult>;
  /** Host derives track IDs from the authorized recap, creates a private
   * playlist idempotently, and requires an explicit user action. */
  createTopTracksPlaylist?: () => { ok: true } | Promise<{ ok: true }>;
  /** Only prepare a local user-visible card, never publish automatically. */
  prepareShareCard?: () => { ok: true } | Promise<{ ok: true }>;
}

export interface RecapClient {
  getCurrentSeason(): Promise<RecapReadResult>;
  createTopTracksPlaylist(): Promise<{ ok: true }>;
  prepareShareCard(): Promise<{ ok: true }>;
}

/** Trusted in-process binding only. The host must check account epoch,
 * reviewed immutable activity, consent and scope server-side on every call
 * and at mutation commit. The gate is a second fence, checked before and
 * after waiting for the handler. It is not a worker transport or a grant.
 *
 * The season year is trusted host configuration, not a caller parameter.
 * Optional action handlers remain unbound unless independently supported. */
export function bindRecap(
  bindings: RecapBindings, gate: SocialGate<RecapScope>, seasonYear: number,
): RecapClient {
  recapSeason(seasonYear);
  if (typeof gate !== 'function') throw Error('invalid_recap_gate');
  const call = socialBinding(bindings, scopes, async scope => {
    if (await gate(scopes.getCurrentSeason) !== true) return false;
    return scope === scopes.getCurrentSeason || await gate(scope) === true;
  });
  const canCreatePlaylist = Object.hasOwn(bindings, 'createTopTracksPlaylist');
  const canPrepareShareCard = Object.hasOwn(bindings, 'prepareShareCard');
  async function granted(scope: RecapScope): Promise<boolean> {
    try { return await gate(scope) === true; } catch { return false; }
  }
  return Object.freeze({
    async getCurrentSeason(...args: []): Promise<RecapReadResult> {
      socialAssert(args.length === 0);
      const projection = await call('getCurrentSeason', null, socialNone, raw => {
        const parsed = parseRecapProjection(raw, seasonYear);
        socialAssert(parsed !== null);
        return parsed;
      });
      if (projection.status !== 'ready') return projection;

      const playlist = projection.canCreatePlaylist && canCreatePlaylist &&
        await granted(scopes.createTopTracksPlaylist);
      const share = projection.canShareCard && canPrepareShareCard &&
        await granted(scopes.prepareShareCard);
      if (!await granted(scopes.getCurrentSeason)) throw Error('social_access_denied');
      return Object.freeze({ ...projection, canCreatePlaylist: playlist, canShareCard: share });
    },
    async createTopTracksPlaylist(...args: []): Promise<{ ok: true }> {
      socialAssert(args.length === 0);
      return call('createTopTracksPlaylist', null, socialNone, socialOk);
    },
    async prepareShareCard(...args: []): Promise<{ ok: true }> {
      socialAssert(args.length === 0);
      return call('prepareShareCard', null, socialNone, socialOk);
    },
  });
}

export default Object.freeze({
  bind: bindRecap,
  scopes,
  season: recapSeason,
  parseProjection: parseRecapProjection,
});
