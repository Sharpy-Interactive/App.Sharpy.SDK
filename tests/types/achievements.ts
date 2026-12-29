import { sharpy } from '@sharpichka/sdk';
import { achievements, type AchievementState } from '@sharpichka/sdk/achievements';
const catalog = sharpy.achievements.catalog([
  achievements.newAchievement('first-run').title({ en: 'First run', ru: 'Первый забег' }).description('Finish a run').counter(1).build(),
  achievements.define({ id: 'distance', title: 'Distance', description: 'Travel', progress: { kind: 'threshold', target: 3.5 } }),
] as const);
const state: AchievementState = { progress: 0, unlocked: false, unlockedAt: null };
const reader = catalog.read({ getState: async id => { const known: 'first-run' | 'distance' = id; void known; return state; } });
void reader.getProgress('first-run');
// @ts-expect-error unknown achievement
void reader.getProgress('unknown');
// @ts-expect-error read-only capability
void reader.unlock('first-run', 'event:1');
const host = catalog.connectHost({ getState: async () => state, increment: async (_, amount, operationId) => { void operationId; return { ...state, progress: amount }; } });
void host.increment('distance', 0.5, 'event:2');
// @ts-expect-error required idempotency key
void host.unlock('distance');

import type { ScopedAchievementHostAdapter, AchievementSubject } from '@sharpichka/sdk';
const scopedAdapter: ScopedAchievementHostAdapter = {
  effectiveScopes: () => ['achievements:progress:read:self'],
  getState: async (_id, subject) => { const typed: AchievementSubject = subject; void typed; return state; },
};
const scopedHost = sharpy.achievements.connectHost(scopedAdapter);
void scopedHost.getState('first-run');
void scopedHost.getState('first-run', { kind: 'authorized', reference: 'host:opaque' });
// @ts-expect-error raw ID access is not a subject
void scopedHost.getState('first-run', 'account-id');
// @ts-expect-error idempotency key and authority receipt are required
void scopedHost.unlock('first-run', { kind: 'self' });
// @ts-expect-error arbitrary identity fields are prohibited
void scopedHost.grant('first-run', { kind: 'authorized', userId: 'private' }, { receipt: 'server:proof' }, 'event:1');
const activity = sharpy.activities.newActivity('first-run').setScopes(['activity:launch:account','achievements:progress:read:self']);
// @ts-expect-error invalid scope
activity.setScopes(['achievements:all']);
// @ts-expect-error removed v1 builder
activity.setRequiresAccount(true);

// @ts-expect-error metadata changes belong to reviewed repository versions
void scopedHost.updateDefinition({ id:'first-run', title:'New', description:'New', progress:{kind:'counter',target:1} }, 0, 'event:1');
// @ts-expect-error no SDK archive/deletion API
void scopedHost.archiveDefinition('first-run', 0, 'event:1');
// @ts-expect-error all-achievement scope is not an activity scope
activity.setScopes(['activity:launch:account','achievements:definitions:read:all']);
