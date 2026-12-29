/** Optional settings of an authorized host queue insertion. */
export interface QueueAddOptions<Track, Requester, Order, Owner> {
  requester?: Requester | undefined;
  order?: Order | undefined;
  expectedOwner?: Owner | undefined;
  expectedYoutubeId?: string;
  resolvedCandidate?: Track;
  assertContext?: () => void;
  requireDurableAppend?: true;
  appendToEnd?: boolean;
  signal?: AbortSignal | undefined;
  reviewPreference?: ((track: Track) => Promise<void>) | undefined;
}

/** Options sent to a host backend; no bypass or permission grants may be supplied. */
export type QueueBackendOptions<Track, Requester, Order, Owner> = Omit<
  QueueAddOptions<Track, Requester, Order, Owner>, 'requester' | 'order'
>;

/**
 * Structural host contract. The implementation owns authentication, admission,
 * playback, transactions and synchronization; this SDK never supplies authority.
 */
export interface QueueBackend<Track, Requester, Order, Owner> {
  addTrackByUrlOrQuery(query: string, requester?: Requester, skipDuplicateCheck?: boolean,
    order?: Order, options?: QueueBackendOptions<Track, Requester, Order, Owner>): Promise<Track>;
  addExistingTrackToQueue(track: Track, requester?: Requester, skipDuplicateCheck?: boolean,
    order?: Order): Promise<Track>;
  playTrack(id: string): void;
  deleteFromQueue(id: string): void;
  skipRewardTrack(): boolean;
  clearQueue(requireAck?: boolean): Promise<void>;
  assertSourceDuplicateAllowed(query: string): void;
  removeTrackFromQueue(id: string): void;
  skipTrack(addToHistory?: boolean, autoPlay?: boolean, triggerEngine?: boolean,
    integrationPlayNow?: boolean, learn?: boolean): boolean;
  shuffleQueue(): void;
  playNow(track: Track): Promise<void>;
}

/**
 * Bind an authorized queue backend lazily. The SDK forwards only documented
 * options; host and sandbox code must still enforce their own permission boundaries.
 */
export function createQueue<Track, Requester, Order, Owner>(
  resolve: () => QueueBackend<Track, Requester, Order, Owner>,
) {
  /** Resolve a search or URL while preserving attribution and cancellation. */
  function addTrack(query: string, options: QueueAddOptions<Track, Requester, Order, Owner> = {}) {
    const {
      requester,
      order,
      signal,
      reviewPreference,
      expectedOwner,
      expectedYoutubeId,
      resolvedCandidate,
      assertContext,
      requireDurableAppend,
      appendToEnd,
    } = options;
    const settings = {
      ...(signal && { signal }),
      ...(reviewPreference && { reviewPreference }),
      ...(expectedOwner && { expectedOwner }),
      ...(expectedYoutubeId !== undefined && { expectedYoutubeId }),
      ...(resolvedCandidate && { resolvedCandidate }),
      ...(assertContext && { assertContext }),
      ...(requireDurableAppend && { requireDurableAppend }),
      ...(appendToEnd !== undefined && { appendToEnd }),
    };
    const backend = resolve();
    if (!Object.keys(settings).length) return backend.addTrackByUrlOrQuery(query, requester, false, order);
    return backend.addTrackByUrlOrQuery(query, requester, false, order, settings);
  }

  return Object.freeze({
    addTrack,
    /** Start the queued occurrence with this ID. */
    playTrack(id: string) {
      return resolve().playTrack(id);
    },
    /** Apply the host deletion policy to a queued occurrence. */
    deleteTrack(id: string) {
      return resolve().deleteFromQueue(id);
    },
    /** Return whether the reward skip was accepted. */
    skipRewardTrack() {
      return resolve().skipRewardTrack();
    },
    /** Clear the channel queue, optionally waiting for acknowledgement. */
    clearQueue(options: { requireAck?: boolean } = {}) {
      return options.requireAck ? resolve().clearQueue(true) : resolve().clearQueue();
    },
    /** Import a resolved track with the supplied order metadata. */
    addExistingTrack(track: Track, options: { order?: Order | undefined; skipDuplicateCheck?: boolean } = {}) {
      return resolve().addExistingTrackToQueue(track, undefined, options.skipDuplicateCheck ?? false, options.order);
    },
    /** Throw when the source violates the duplicate policy. */
    checkDuplicate(query: string) {
      return resolve().assertSourceDuplicateAllowed(query);
    },
    /** Remove a queued occurrence by ID during local rollback. */
    removeTrack(id: string) {
      return resolve().removeTrackFromQueue(id);
    },
    /** Request manual navigation and optionally record taste feedback. */
    skipTrack({ learn = true } = {}) {
      return resolve().skipTrack(true, true, true, false, learn);
    },
    /** Shuffle the upcoming queue. */
    shuffle() {
      return resolve().shuffleQueue();
    },
    /** Play the selected track immediately. */
    playNow(track: Track) {
      return resolve().playNow(track);
    },
  });
}

/** Bind local edits only in hosts that own the live queue store. */
export function createLocalQueue<Track>(state: { read(): Track[]; clear(): void; notify(): void }) {
  return Object.freeze({
    /** Current count of upcoming tracks. */
    get length() {
      return state.read().length;
    },
    /** Snapshot the order while retaining track references. */
    getTracks(): readonly Track[] {
      return state.read().slice();
    },
    /** Clear local entries and notify listeners once. */
    clear() {
      state.clear();
      state.notify();
    },
    /** Remove a valid zero-based index and notify listeners. */
    removeTrackAt(index: number) {
      const tracks = state.read();
      if (!Number.isInteger(index) || index < 0 || index >= tracks.length) return;
      tracks.splice(index, 1);
      state.notify();
    },
    /** Move an entry between valid zero-based positions. */
    moveTrack(from: number, to: number) {
      const tracks = state.read();
      if (![from, to].every(index => Number.isInteger(index) && index >= 0 && index < tracks.length)) return;
      const [moved] = tracks.splice(from, 1);
      tracks.splice(to, 0, moved!);
      state.notify();
    },
  });
}

/** Host-binding factories; not a transport or an authorization credential. */
const queue = Object.freeze({ create: createQueue, createLocal: createLocalQueue });

export default queue;
