import { achievements } from './achievements.js';
import { state } from './runtime-state.js';
import { queue } from './queue.js';
import { player } from './player.js';
import { permissions } from './permissions.js';
import { sharpy as botSdk } from './bot.js';
import { sharpy as tricksSdk } from './tricks.js';

/** Node-only service namespace. Never resolved by a browser bundle. */
export const sharpy = Object.freeze({ permissions, queue, player, state, achievements, bot: botSdk.bot, tricks: tricksSdk.tricks });
export type { BotClient, BotOptions, BotAssignments, BotEvent } from './bot.js';
export type { TricksClient, GamePreviewConfig, GameEvent } from './tricks.js';

export { PermissionDeniedError } from './permissions.js';
export type { RoleFacts, RoleRule, PermissionDecision, PermissionDenialReason, PermissionContextResolver } from './permissions.js';

export type { QueueBackend, QueueAddOptions, QueueBackendOptions } from './queue.js';
export type { PlayerBackend } from './player.js';

export type { Clock, CooldownOptions, CooldownStore, VoteOptions, VoteResult, VoteStore, RateLimiterOptions, RateLimiter, SchedulerOptions, Scheduler, TimerHost, ScheduledJobInfo, DeadlineSchedulerOptions, DeadlineScheduler, ScheduleTick } from './runtime-state.js';

export { AchievementCapabilityError, AchievementBuilder } from './achievements.js';
export type { AchievementDefinition, AchievementText, AchievementProgress, AchievementState, AchievementReadAdapter, AchievementScope, AchievementSubject, VersionedAchievementDefinition, AchievementDefinitionPage, AchievementAuthorityEvidence, ScopedAchievementHostAdapter } from './achievements.js';
