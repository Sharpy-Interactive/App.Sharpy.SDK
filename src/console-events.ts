/**
 * Low-code event hooks.
 *
 * A hook is a `*.bot.js` script named after the event it handles, e.g.
 * `onChatMessage.bot.js` or `hooks/onTrackStart.bot.js`. When the event
 * happens in the streamer's own player, every matching script runs once with
 * the read-only `Sharpy.console.event` ({ name, time, data }) next to the usual
 * wrapped capabilities on `Sharpy.console` (bot, queue, player, user...).
 */

/** Hook names, in documentation order. */
export const LOWCODE_HOOKS = [
  'onChatMessage',
  'onTrackRequested',
  'onTrackStart',
  'onTrackEnd',
  'onDonation',
  'onRewardRedeemed',
  'onPointsRedeem',
] as const;

export type LowCodeHookName = (typeof LOWCODE_HOOKS)[number];

/** Track as exposed to hook scripts (plain data). */
export interface LowCodeEventTrack {
  id: string;
  title: string;
  artist: string;
  durationSeconds: number;
  requestedBy: string;
  url: string;
  platform: string;
}

export interface LowCodeEventPayloads {
  onChatMessage: {
    message: string;
    username: string;
    displayName: string;
    isOwner: boolean;
    isMod: boolean;
    isVip: boolean;
    isSub: boolean;
    isTest: boolean;
  };
  onTrackRequested: {
    track: LowCodeEventTrack;
    /** chat | reward | donation | site ... (empty when unknown). */
    source: string;
  };
  onTrackStart: { track: LowCodeEventTrack };
  onTrackEnd: { track: LowCodeEventTrack };
  onDonation: {
    provider: string;
    username: string;
    amount: number;
    currency: string;
    message: string;
    isTest: boolean;
  };
  onRewardRedeemed: {
    rewardId: string;
    title: string;
    cost: number;
    userInput: string;
    username: string;
    displayName: string;
  };
  /** A site channel points reward was bought on the streamer's channel. */
  onPointsRedeem: {
    redemptionId: string;
    rewardId: string;
    title: string;
    cost: number;
    userInput: string;
    username: string;
    displayName: string;
  };
}

export interface LowCodeEvent<K extends LowCodeHookName = LowCodeHookName> {
  name: K;
  /** Epoch milliseconds. */
  time: number;
  data: LowCodeEventPayloads[K];
}
