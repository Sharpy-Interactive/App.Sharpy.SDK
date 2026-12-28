import { sharpy as botSdk } from './bot.js';
import { sharpy as tricksSdk } from './tricks.js';

/** Node-only service namespace. Never resolved by a browser bundle. */
export const sharpy = Object.freeze({ bot: botSdk.bot, tricks: tricksSdk.tricks });
export type { BotClient, BotOptions, BotAssignments, BotEvent } from './bot.js';
export type { TricksClient, GamePreviewConfig, GameEvent } from './tricks.js';
