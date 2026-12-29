import queueSdk from '@sharpichka/sdk/queue';
import playerSdk from '@sharpichka/sdk/player';

interface Track { id: string; title: string }
interface Requester { username: string }
interface Order { source: 'chat' | 'reward' }
interface Owner { username: string; userId: string }

/** Compile-time compatibility with a host that uses strict optional settings. */
declare const backend: {
  addTrackByUrlOrQuery(query: string, requester?: Requester, skipDuplicateCheck?: boolean,
    order?: Order, options?: { expectedOwner?: Owner; expectedYoutubeId?: string; appendToEnd?: boolean;
      signal?: AbortSignal; reviewPreference?: (track: Track) => Promise<void>; resolvedCandidate?: Track;
      assertContext?: () => void; requireDurableAppend?: true; bypass?: object }): Promise<Track>;
  addExistingTrackToQueue(track: Track, requester?: Requester, skipDuplicateCheck?: boolean, order?: Order): Promise<Track>;
  playTrack(id: string): void;
  deleteFromQueue(id: string): void;
  skipRewardTrack(): boolean;
  clearQueue(requireAck?: boolean): Promise<void>;
  assertSourceDuplicateAllowed(query: string): void;
  removeTrackFromQueue(id: string): void;
  skipTrack(addToHistory?: boolean, autoPlay?: boolean, triggerEngine?: boolean, integrationPlayNow?: boolean, learn?: boolean): boolean;
  shuffleQueue(): void;
  playNow(track: Track, opts?: { fromHistory?: boolean }): Promise<void>;
  play(): void;
  pause(): void;
  playPauseToggle(userInitiated?: boolean): void;
  deleteFromHistory(identifier?: string, playedAt?: number): void;
  clearHistory(): void;
  hasPreviousTrack(): boolean;
  previousTrack(force?: boolean): boolean;
};

const queue = queueSdk.create(() => backend);
const player = playerSdk.create(() => backend);
const next: Promise<Track> = queue.addTrack('song', {
  requester: { username: 'viewer' },
  order: { source: 'chat' },
  expectedOwner: { username: 'owner', userId: '42' },
  reviewPreference: async (track: Track) => { void track.id; },
});
const sameTrack: Promise<Track> = queue.addExistingTrack({ id: 'song', title: 'Song' });
const skipped: boolean = queue.skipTrack();
const previous: boolean = player.previous({ force: true });
void [next, sameTrack, skipped, previous];

// @ts-expect-error no bypass option is exposed to the SDK caller
queue.addTrack('song', { bypass: true });
// @ts-expect-error requester is inferred from host
queue.addTrack('song', { requester: { arbitrary: true } });
// @ts-expect-error track is inferred from host
queue.playNow({ missing: true });
