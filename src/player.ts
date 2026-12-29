/** The host supplies playback, history and navigation operations. */
export interface PlayerBackend {
  play(): void;
  pause(): void;
  playPauseToggle(): void;
  deleteFromHistory(id?: string): void;
  clearHistory(): void;
  hasPreviousTrack(): boolean;
  previousTrack(force?: boolean): boolean;
}

/** Bind playback controls lazily to the current authorized host session. */
export function createPlayer(resolve: () => PlayerBackend) {
  return Object.freeze({
    /** Resume playback. */
    play() {
      return resolve().play();
    },
    /** Pause playback. */
    pause() {
      return resolve().pause();
    },
    /** Toggle play and pause. */
    toggle() {
      return resolve().playPauseToggle();
    },
    /** Delete a history entry by its host identifier. */
    deleteFromHistory(id?: string) {
      return resolve().deleteFromHistory(id);
    },
    /** Clear playback history. */
    clearHistory() {
      return resolve().clearHistory();
    },
    /** Check whether backward navigation is available. */
    hasPreviousTrack() {
      return resolve().hasPreviousTrack();
    },
    /** Navigate back, optionally forcing the previous track. */
    previous({ force = false } = {}) {
      return resolve().previousTrack(force);
    },
  });
}

/** Host-binding factory; no host is selected or contacted by importing the SDK. */
const player = Object.freeze({ create: createPlayer });

export default player;
