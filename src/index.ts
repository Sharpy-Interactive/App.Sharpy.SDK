import { achievements } from './achievements.js';
import { state } from './runtime-state.js';
import { queue } from './queue.js';
import { player } from './player.js';
import { permissions } from './permissions.js';
import { sharpy as activitySdk } from './activities.js';
import { sharpy as runtimeSdk } from './console.js';
import { sharpy as panelsSdk } from './panels.js';
import { SDK_VERSION } from './core.js';

/** Browser-safe developer namespace. Actual hosted Console scripts have their own bounded namespace. */
export const sharpy = Object.freeze({ permissions, queue, player, state, achievements,
  activities: activitySdk.activities,
  runtime: runtimeSdk.runtime,
  panels: panelsSdk.panels,
  version: SDK_VERSION,
});
export type { ActivitiesService, Activity, ActivityBuilder, ActivityManifest, ActivityAvailability, ActivityNetwork, ActivityAchievementDefinition, ReviewedLegacyActivityManifest, ActivityScope, ActivityLaunchMode, ActivityLaunchScope, ActivityScopeJustifications, SensitiveActivityScope } from './activities.js';
export type { RuntimeService, ConsoleScript, ConsoleContext } from './console.js';
export type { PanelsService, PanelApp, PanelViewBuilder, PanelTransport, PanelOptions, PanelCapabilityManifest } from './panels.js';
export type { Locale, LocalizedText, Json } from './core.js';

export { PermissionDeniedError } from './permissions.js';
export type { RoleFacts, RoleRule, PermissionDecision, PermissionDenialReason, PermissionContextResolver } from './permissions.js';

export type { QueueBackend, QueueAddOptions, QueueBackendOptions } from './queue.js';
export type { PlayerBackend } from './player.js';

export type { Clock, CooldownOptions, CooldownStore, VoteOptions, VoteResult, VoteStore, RateLimiterOptions, RateLimiter, SchedulerOptions, Scheduler, TimerHost, ScheduledJobInfo, DeadlineSchedulerOptions, DeadlineScheduler, ScheduleTick } from './runtime-state.js';

export { AchievementCapabilityError, AchievementBuilder } from './achievements.js';
export type { AchievementDefinition, AchievementText, AchievementProgress, AchievementState, AchievementReadAdapter, AchievementHostAdapter, AchievementScope, AchievementSubject, VersionedAchievementDefinition, AchievementDefinitionPage, AchievementAuthorityEvidence, ScopedAchievementHostAdapter } from './achievements.js';

export type { ActivityWorkerRuntime, ActivityNode, ActivityWorkerContext, ActivityHostMessage, ActivityWorkerMessage, ActivityWorkerTransport, ActivityWorkerOptions } from './activity-worker.js';
