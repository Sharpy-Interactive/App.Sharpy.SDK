/** Provider-neutral lyrics contracts. No request, credential or renderer runs on import. */
export const LYRICS_PROVIDERS = [
  'lrclib', 'musixmatch', 'boidu', 'lyricsplus', 'youtube-music',
  'unison', 'netease', 'qq-music', 'kugou', 'lyricsgenius', 'lyrics-ovh',
  'lyricfind', 'local',
] as const;

export type LyricsProviderId = typeof LYRICS_PROVIDERS[number];
export type LyricsPreference = 'auto' | LyricsProviderId;
export type LyricsProviderState = 'available' | 'requires-configuration' | 'unavailable' | 'metadata-only';

export interface LyricsQuery {
  readonly title: string;
  readonly artist?: string;
  readonly album?: string;
  readonly durationSeconds?: number;
  readonly isrc?: string;
}
export interface LyricsRecording extends LyricsQuery {
  readonly artist: string;
}
export interface LyricsProviderInfo {
  readonly id: LyricsProviderId;
  readonly name: string;
  readonly state: LyricsProviderState;
}
export interface LyricsCredit {
  readonly label: string;
  readonly url?: string;
}
export type LyricsTextFormat = 'plain' | 'lrc' | 'ttml' | 'lyricsfile';
export type LyricsSync = 'plain' | 'line' | 'word';
export interface LyricsRepresentation {
  readonly format: LyricsTextFormat;
  readonly sync: LyricsSync;
  /** Data only: never inject TTML/YAML/lyrics into HTML. */
  readonly text: string;
}
export interface LyricsRecord {
  readonly provider: LyricsProviderId;
  /** Opaque identifier issued by the provider; never an arbitrary URL. */
  readonly providerTrackId: string | null;
  /** Query-only providers do not return an independent recording identifier. */
  readonly matchBasis?: 'provider-metadata' | 'cache-query';
  readonly recording: LyricsRecording;
  readonly instrumental: boolean;
  readonly representations: readonly LyricsRepresentation[];
  readonly credits: readonly LyricsCredit[];
  /** A host must honor licensed display obligations before rendering. */
  readonly display?: {
    readonly copyright: string;
    readonly trackingPixelUrl?: string;
  };
  /** Only opt-in memory caching; restricted content is always non-cacheable. */
  readonly cache: { readonly kind: 'none' } | { readonly kind: 'memory'; readonly maxAgeMs: number };
}

export type LyricsLookup =
  | { readonly status: 'found'; readonly record: LyricsRecord }
  | { readonly status: 'not-found' }
  | { readonly status: 'unavailable' }
  | { readonly status: 'rate-limited'; readonly retryAfterMs: number }
  | { readonly status: 'not-authorized' };

export interface LyricsProvider {
  readonly id: LyricsProviderId;
  /** Trusted host rights/consent decision; checked even for cache hits. */
  authorize(query: LyricsQuery): boolean | Promise<boolean>;
  lookup(query: LyricsQuery, signal: AbortSignal): Promise<LyricsLookup>;
}

export interface LyricsSearchCandidate {
  readonly provider: LyricsProviderId;
  readonly providerTrackId: string;
  readonly recording: LyricsRecording;
  readonly hasPlainLyrics: boolean;
  readonly hasSyncedLyrics: boolean;
  readonly hasWordSync: boolean;
  readonly instrumental: boolean;
}

export const LYRICS_PROVIDER_CATALOG: readonly LyricsProviderInfo[] = Object.freeze([
  { id: 'lrclib', name: 'LRCLib', state: 'requires-configuration' },
  { id: 'musixmatch', name: 'Musixmatch', state: 'requires-configuration' },
  { id: 'boidu', name: 'Boidu (Better Lyrics)', state: 'requires-configuration' },
  { id: 'lyricsplus', name: 'LyricsPlus', state: 'unavailable' },
  { id: 'youtube-music', name: 'YouTube Music', state: 'unavailable' },
  { id: 'unison', name: 'Unison', state: 'unavailable' },
  { id: 'netease', name: 'NetEase', state: 'unavailable' },
  { id: 'qq-music', name: 'QQ Music', state: 'unavailable' },
  { id: 'kugou', name: 'Kugou', state: 'unavailable' },
  { id: 'lyricsgenius', name: 'LyricsGenius', state: 'metadata-only' },
  { id: 'lyrics-ovh', name: 'Lyrics.ovh', state: 'unavailable' },
  { id: 'lyricfind', name: 'LyricFind', state: 'requires-configuration' },
  { id: 'local', name: 'Local / own lyrics', state: 'requires-configuration' },
].map((entry) => Object.freeze(entry as LyricsProviderInfo)));

function text(value: unknown, maximum = 512): string | undefined {
  if (typeof value !== 'string' || value.length > maximum || /[\u0000-\u001f\u007f]/.test(value)) return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function duration(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 3600 ? value : undefined;
}

export function normalizeLyricsQuery(value: LyricsQuery): LyricsQuery | null {
  const title = text(value.title);
  const artist = text(value.artist);
  const album = text(value.album);
  const durationSeconds = duration(value.durationSeconds);
  const isrc = text(value.isrc, 12)?.toUpperCase();
  if (!title || (value.artist !== undefined && !artist) || (value.album !== undefined && !album)
      || (value.durationSeconds !== undefined && !durationSeconds)
      || (value.isrc !== undefined && (!isrc || !/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc)))) return null;
  return {
    title,
    ...(artist ? { artist } : {}),
    ...(album ? { album } : {}),
    ...(durationSeconds ? { durationSeconds } : {}),
    ...(isrc ? { isrc } : {}),
  };
}

function matchKey(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

/** Strict recording match for automatic lookup. Keep live/remix/version words. */
export function matchesLyricsRecording(query: LyricsQuery, candidate: LyricsRecording): boolean {
  const q = normalizeLyricsQuery(query);
  if (!q || !q.artist) return false;
  if (!matchKey(q.title) || matchKey(q.title) !== matchKey(candidate.title)
      || !matchKey(q.artist) || matchKey(q.artist) !== matchKey(candidate.artist)) return false;
  if (q.isrc && candidate.isrc && q.isrc !== candidate.isrc.toUpperCase()) return false;
  if (q.durationSeconds !== undefined && candidate.durationSeconds !== undefined
      && Math.abs(q.durationSeconds - candidate.durationSeconds) > 3.5) return false;
  if (q.album && candidate.album && matchKey(q.album) !== matchKey(candidate.album)) return false;
  return true;
}

export function bestLyricsRepresentation(record: LyricsRecord): LyricsRepresentation | null {
  const quality = { plain: 0, line: 1, word: 2 } as const;
  let best: LyricsRepresentation | null = null;
  for (const entry of record.representations) {
    if (entry.text.trim() && (!best || quality[entry.sync] > quality[best.sync])) best = entry;
  }
  return best;
}

function queryKey(query: LyricsQuery): string {
  // Cache identity is exact after validation, not punctuation-stripped matching identity.
  return JSON.stringify([query.title, query.artist ?? '', query.album ?? '', query.durationSeconds ?? null, query.isrc ?? '']);
}

function validRecord(query: LyricsQuery, provider: LyricsProviderId, record: LyricsRecord): boolean {
  if (record.provider !== provider || !matchesLyricsRecording(query, record.recording)) return false;
  if (record.providerTrackId === null) {
    if (provider !== 'boidu' || record.matchBasis !== 'cache-query' || !query.album || !query.durationSeconds) return false;
  } else if (!text(record.providerTrackId, 1024)) return false;
  const best = bestLyricsRepresentation(record);
  if (record.instrumental) return record.representations.length === 0;
  if (!best || record.representations.some((entry) => entry.text.length > 262144)) return false;
  // Timed lyrics must not silently substitute a recording of unknown length.
  if (query.durationSeconds !== undefined && best.sync !== 'plain' && record.recording.durationSeconds === undefined) return false;
  return true;
}

interface CachedLookup {
  readonly result: Extract<LyricsLookup, { status: 'found' }>;
  readonly expiresAt: number;
}

async function deadline<T>(operation: (signal: AbortSignal) => Promise<T>, ms: number, caller?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (caller?.aborted) controller.abort();
  else caller?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(onAbort, ms);
  try {
    if (controller.signal.aborted) throw new Error('lyrics_cancelled');
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      new Promise<T>((_, reject) => controller.signal.addEventListener('abort', () => reject(new Error('lyrics_cancelled')), { once: true })),
    ]);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener('abort', onAbort);
  }
}

export interface LyricsResolverOptions {
  readonly providers: readonly LyricsProvider[];
  /** A resolver belongs to one trusted authorization context. */
  readonly timeoutMs?: number;
  readonly cacheEntries?: number;
  readonly now?: () => number;
}

/**
 * Ordered Auto fallback. A plain match is held while later configured sources
 * are tried for synchronized lyrics. Explicit provider never falls back.
 * No missing/failed/unauthorized result is cached.
 */
export class LyricsResolver {
  private readonly providers: ReadonlyMap<LyricsProviderId, LyricsProvider>;
  private readonly timeoutMs: number;
  private readonly limit: number;
  private readonly now: () => number;
  private readonly cache = new Map<string, CachedLookup>();
  private readonly cooldown = new Map<LyricsProviderId, number>();
  private readonly pending = new Map<string, Promise<LyricsLookup>>();
  private cacheGeneration = 0;

  constructor(options: LyricsResolverOptions) {
    const providers = new Map<LyricsProviderId, LyricsProvider>();
    for (const provider of options.providers) {
      if (!LYRICS_PROVIDERS.includes(provider.id) || providers.has(provider.id)) throw new Error('invalid_lyrics_provider');
      providers.set(provider.id, provider);
    }
    this.providers = providers;
    this.timeoutMs = Math.min(12000, Math.max(100, options.timeoutMs ?? 5000));
    this.limit = Math.min(500, Math.max(0, options.cacheEntries ?? 200));
    this.now = options.now ?? Date.now;
  }

  providersInfo(): readonly LyricsProviderInfo[] {
    return LYRICS_PROVIDER_CATALOG.map((entry) => this.providers.has(entry.id)
      ? { ...entry, state: 'available' }
      : entry);
  }

  clearCache(): void {
    this.cacheGeneration++;
    this.cache.clear();
    this.pending.clear();
  }

  async resolve(value: LyricsQuery, preference: LyricsPreference = 'auto', signal?: AbortSignal): Promise<LyricsLookup> {
    const query = normalizeLyricsQuery(value);
    if (!query || signal?.aborted) return { status: 'unavailable' };
    const ids = preference === 'auto' ? [...this.providers.keys()] : [preference];
    let plain: LyricsLookup | null = null;
    let terminal: LyricsLookup = { status: 'not-found' };
    for (const id of ids) {
      if (signal?.aborted) return { status: 'unavailable' };
      const provider = this.providers.get(id);
      if (!provider) {
        if (preference !== 'auto') return { status: 'unavailable' };
        continue;
      }
      const result = await this.lookup(provider, query, signal);
      if (signal?.aborted) return { status: 'unavailable' };
      if (preference !== 'auto') return result;
      if (result.status === 'found') {
        if (result.record.instrumental || bestLyricsRepresentation(result.record)?.sync !== 'plain') return result;
        plain ??= result;
      } else if (result.status !== 'not-found') {
        terminal = result;
      }
    }
    return plain ?? terminal;
  }

  private async lookup(provider: LyricsProvider, query: LyricsQuery, signal?: AbortSignal): Promise<LyricsLookup> {
    try {
      if (!await deadline(() => Promise.resolve(provider.authorize(query)), this.timeoutMs, signal)) return { status: 'not-authorized' };
      if (signal?.aborted) return { status: 'unavailable' };
      const key = JSON.stringify([provider.id, queryKey(query)]);
      const cached = this.cache.get(key);
      if (cached && cached.expiresAt > this.now()) {
        this.cache.delete(key);
        this.cache.set(key, cached);
        return cached.result;
      }
      if (cached) this.cache.delete(key);
      const next = this.cooldown.get(provider.id) ?? 0;
      if (next > this.now()) return { status: 'rate-limited', retryAfterMs: next - this.now() };
      if (!signal) {
        const inFlight = this.pending.get(key);
        if (inFlight) {
          const result = await inFlight;
          return await deadline(() => Promise.resolve(provider.authorize(query)), this.timeoutMs)
            ? result : { status: 'not-authorized' };
        }
      }
      const generation = this.cacheGeneration;
      const task = deadline((inner) => provider.lookup(query, inner), this.timeoutMs, signal)
        .then(async (result): Promise<LyricsLookup> => {
          if (result.status === 'rate-limited') {
            const delay = Math.min(86400000, Math.max(1000, Number.isFinite(result.retryAfterMs) ? result.retryAfterMs : 60000));
            this.cooldown.set(provider.id, this.now() + delay);
            return { status: 'rate-limited', retryAfterMs: delay };
          }
          if (result.status !== 'found') return result;
          if (!validRecord(query, provider.id, result.record)) return { status: 'not-found' };
          if (!await deadline(() => Promise.resolve(provider.authorize(query)), this.timeoutMs, signal)) return { status: 'not-authorized' };
          if (generation !== this.cacheGeneration) return { status: 'unavailable' };
          if (this.limit && result.record.cache.kind === 'memory') {
            const expiresAt = this.now() + Math.min(3600000, Math.max(0, result.record.cache.maxAgeMs));
            this.cache.set(key, { result, expiresAt });
            while (this.cache.size > this.limit) {
              const oldest = this.cache.keys().next().value;
              if (oldest === undefined) break;
              this.cache.delete(oldest);
            }
          }
          return result;
        })
        .catch((): LyricsLookup => ({ status: 'unavailable' }))
        .finally(() => { if (!signal && generation === this.cacheGeneration) this.pending.delete(key); });
      if (!signal) this.pending.set(key, task);
      return await task;
    } catch {
      return { status: 'unavailable' };
    }
  }
}

export function createLyricsResolver(options: LyricsResolverOptions): LyricsResolver {
  return new LyricsResolver(options);
}

/** Pure no-key provider factory; host supplies an authorized request and decision. */
export interface LrcLibOptions {
  readonly request: (url: URL, init: RequestInit) => Promise<Response>;
  readonly authorize: LyricsProvider['authorize'];
  readonly client: string;
  readonly now?: () => number;
}
export interface LrcLibProvider extends LyricsProvider {
  /** Metadata-only manual discovery via documented beta search. */
  search(query: string, signal: AbortSignal): Promise<readonly LyricsSearchCandidate[]>;
  /** Fetch only the selected record, then revalidate frozen recording data. */
  getSelection(candidate: LyricsSearchCandidate, signal: AbortSignal): Promise<LyricsLookup>;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function numericId(value: unknown): string | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? String(value) : undefined;
}
function lyricText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length <= 262144 && value.trim() ? value : undefined;
}
function hasLrcTime(value: string): boolean {
  return /(?:^|\n)\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/.test(value);
}
function hasLrcWordTime(value: string): boolean {
  return /<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/.test(value);
}
function lrclibRecording(value: Record<string, unknown>): LyricsRecording | null {
  const title = text(value['trackName']);
  const artist = text(value['artistName']);
  const album = text(value['albumName']);
  const durationSeconds = duration(value['duration']);
  if (!title || !artist) return null;
  return { title, artist, ...(album ? { album } : {}), ...(durationSeconds ? { durationSeconds } : {}) };
}

function lrclibRecord(value: unknown): LyricsRecord | null {
  const row = record(value);
  if (!row) return null;
  const providerTrackId = numericId(row['id']);
  const recording = lrclibRecording(row);
  if (!providerTrackId || !recording || typeof row['instrumental'] !== 'boolean') return null;
  const instrumental = row['instrumental'];
  const representations: LyricsRepresentation[] = [];
  if (!instrumental) {
    const plain = lyricText(row['plainLyrics']);
    const lrc = lyricText(row['syncedLyrics']);
    const lyricsfile = lyricText(row['lyricsfile']);
    if (plain) representations.push({ format: 'plain', sync: 'plain', text: plain });
    if (lrc && hasLrcTime(lrc)) representations.push({ format: 'lrc', sync: hasLrcWordTime(lrc) ? 'word' : 'line', text: lrc });
    // New provider format is kept as opaque data, not parsed with an unsafe YAML loader.
    // Word timing is only indicated when LRCLIB explicitly advertises actual word-synced data.
    if (lyricsfile && row['hasWordSync'] === true) representations.push({ format: 'lyricsfile', sync: 'word', text: lyricsfile });
    if (!representations.length) return null;
  }
  return {
    provider: 'lrclib', providerTrackId, recording, instrumental, representations,
    credits: [{ label: 'LRCLib', url: 'https://lrclib.net/' }],
    cache: { kind: 'memory', maxAgeMs: 900000 },
  };
}

async function boundedJson(response: Response): Promise<unknown> {
  const limit = 1048576;
  const declared = Number(response.headers.get('content-length'));
  if (declared > limit || !response.headers.get('content-type')?.includes('json')) throw new Error('invalid_lyrics_response');
  if (!response.body) throw new Error('invalid_lyrics_response');
  const reader = response.body.getReader();
  let bytes = 0;
  const decoder = new TextDecoder();
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new Error('lyrics_response_too_large');
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function retryDelay(value: string | null, now: number): number {
  const seconds = value === null ? NaN : Number(value);
  const delay = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : Date.parse(value ?? '') - now;
  return Math.min(86400000, Math.max(1000, Number.isFinite(delay) ? delay : 60000));
}

export function createLrcLibProvider(options: LrcLibOptions): LrcLibProvider {
  const client = text(options.client, 200);
  if (!client || !/(?:https:\/\/|@)/.test(client)) throw new Error('lrclib_client_identity_required');
  const identity: string = client;
  const now = options.now ?? Date.now;
  let nextAllowed = 0;
  async function call(path: string, params: URLSearchParams, signal: AbortSignal): Promise<{ status: 'ok'; body: unknown } | Exclude<LyricsLookup, { status: 'found' }>> {
    if (signal.aborted) return { status: 'unavailable' };
    if (now() < nextAllowed) return { status: 'rate-limited', retryAfterMs: nextAllowed - now() };
    // App-identified anonymous access is approximately 90/min; stay conservative.
    nextAllowed = now() + 1000;
    const url = new URL(path, 'https://lrclib.net/');
    url.search = params.toString();
    try {
      const response = await options.request(url, {
        method: 'GET', headers: { Accept: 'application/json', 'Lrclib-Client': identity },
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal,
      });
      if (response.status === 404) return { status: 'not-found' };
      if (response.status === 429 || response.status === 503) {
        const retryAfterMs = retryDelay(response.headers.get('retry-after'), now());
        nextAllowed = Math.max(nextAllowed, now() + retryAfterMs);
        return { status: 'rate-limited', retryAfterMs };
      }
      if (!response.ok || signal.aborted) return { status: 'unavailable' };
      return { status: 'ok', body: await boundedJson(response) };
    } catch {
      return { status: 'unavailable' };
    }
  }
  const authorize = options.authorize;
  return {
    id: 'lrclib',
    authorize,
    async lookup(value, signal) {
      const query = normalizeLyricsQuery(value);
      if (!query?.artist || !await authorize(query)) return { status: 'not-authorized' };
      const params = new URLSearchParams({ 'track_name': query.title, 'artist_name': query.artist });
      if (query.album) params.set('album_name', query.album);
      if (query.durationSeconds) params.set('duration', String(Math.round(query.durationSeconds)));
      const response = await call('/api/get', params, signal);
      if (response.status !== 'ok') return response;
      const found = lrclibRecord(response.body);
      if (!found || !validRecord(query, 'lrclib', found)) return { status: 'not-found' };
      return { status: 'found', record: found };
    },
    async search(value, signal) {
      const query = text(value);
      if (!query) return [];
      // v2 beta returns discovery metadata only, not unrelated lyric texts.
      const response = await call('/api/v2/search', new URLSearchParams({ q: query }), signal);
      if (response.status !== 'ok' || !Array.isArray(response.body)) return [];
      const candidates: LyricsSearchCandidate[] = [];
      for (const item of response.body.slice(0, 20)) {
        const row = record(item);
        if (!row) continue;
        const providerTrackId = numericId(row['id']);
        const recording = lrclibRecording(row);
        if (!providerTrackId || !recording || typeof row['instrumental'] !== 'boolean') continue;
        candidates.push({
          provider: 'lrclib', providerTrackId, recording, instrumental: row['instrumental'],
          hasPlainLyrics: row['hasPlainLyrics'] === true,
          hasSyncedLyrics: row['hasSyncedLyrics'] === true,
          hasWordSync: row['hasWordSync'] === true,
        });
      }
      return candidates;
    },
    async getSelection(candidate, signal) {
      if (candidate.provider !== 'lrclib' || !/^[1-9]\d{0,15}$/.test(candidate.providerTrackId)
          || !await authorize(candidate.recording)) return { status: 'not-authorized' };
      const response = await call('/api/get/' + candidate.providerTrackId, new URLSearchParams(), signal);
      if (response.status !== 'ok') return response;
      const found = lrclibRecord(response.body);
      return found && found.providerTrackId === candidate.providerTrackId && validRecord(candidate.recording, 'lrclib', found)
        ? { status: 'found', record: found }
        : { status: 'not-found' };
    },
  };
}

export interface BoiduOptions {
  readonly request: LrcLibOptions['request'];
  readonly authorize: LyricsProvider['authorize'];
  readonly now?: () => number;
}

/** The Better Lyrics public endpoint serves pre-existing cached responses
 * without a key. Never prime a cache, try another identity or use privileged endpoints. */
export function createBoiduProvider(options: BoiduOptions): LyricsProvider {
  const now = options.now ?? Date.now;
  let nextAllowed = 0;
  return {
    id: 'boidu',
    authorize: options.authorize,
    async lookup(value, signal) {
      const query = normalizeLyricsQuery(value);
      if (!query?.artist || !query.album || !query.durationSeconds) return { status: 'not-found' };
      if (!await options.authorize(query)) return { status: 'not-authorized' };
      if (signal.aborted) return { status: 'unavailable' };
      if (now() < nextAllowed) return { status: 'rate-limited', retryAfterMs: nextAllowed - now() };
      nextAllowed = now() + 1000;
      const url = new URL('/getLyrics', 'https://api.betterlyrics.org');
      url.search = new URLSearchParams({
        s: query.title, a: query.artist, al: query.album, d: String(Math.round(query.durationSeconds)),
      }).toString();
      try {
        const response = await options.request(url, {
          method: 'GET', headers: { Accept: 'application/json' },
          credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal,
        });
        if (response.status === 404) return { status: 'not-found' };
        // A missing API key is not something to retry or work around.
        if (response.status === 401) return { status: 'unavailable' };
        if (response.status === 429 || response.status === 503) {
          const retryAfterMs = retryDelay(response.headers.get('retry-after'), now());
          nextAllowed = Math.max(nextAllowed, now() + retryAfterMs);
          return { status: 'rate-limited', retryAfterMs };
        }
        // Only acknowledge an explicitly reported cache hit, not a new upstream fetch.
        if (!response.ok || response.headers.get('X-Cache-Status') !== 'HIT' || signal.aborted) return { status: 'unavailable' };
        const payload = record(await boundedJson(response));
        const ttml = lyricText(payload?.['ttml']);
        if (!ttml || /<!DOCTYPE|<!ENTITY|<script\b/i.test(ttml) || !/<(?:tt:)?tt(?:\s|>)/i.test(ttml)
            || !/<(?:tt:)?p\b[^>]*\bbegin\s*=\s*["']/i.test(ttml)) return { status: 'not-found' };
        // Syllable-level timing requires explicit begin AND end on spans. Do
        // not invent word times for line-only TTML.
        const word = /<(?:tt:)?span\b(?=[^>]*\bbegin\s*=\s*["'])(?=[^>]*\bend\s*=\s*["'])[^>]*>/i.test(ttml);
        const recording = { ...query, artist: query.artist };
        return {
          status: 'found',
          record: {
            provider: 'boidu', providerTrackId: null, matchBasis: 'cache-query',
            recording, instrumental: false,
            representations: [{ format: 'ttml', sync: word ? 'word' : 'line', text: ttml }],
            credits: [{ label: 'Better Lyrics', url: 'https://better-lyrics.boidu.dev/' }],
            cache: { kind: 'none' },
          },
        };
      } catch {
        return { status: 'unavailable' };
      }
    },
  };
}

/** An own-lyrics edit is data only. The trusted host checks ownership,
 * publication rights and optimistic revision before saving any edit. */
export interface LyricsEditDraft {
  readonly recording: LyricsRecording;
  readonly expectedRevision: number;
  readonly representations: readonly LyricsRepresentation[];
  readonly instrumental: boolean;
}
export interface LyricsManualSearchProvider {
  search(query: string, signal: AbortSignal): Promise<readonly LyricsSearchCandidate[]>;
  getSelection(candidate: LyricsSearchCandidate, signal: AbortSignal): Promise<LyricsLookup>;
}

const lyrics = {
  createResolver: createLyricsResolver,
  createLrcLibProvider,
  createBoiduProvider,
  providerCatalog: LYRICS_PROVIDER_CATALOG,
};
export default Object.freeze(lyrics);
