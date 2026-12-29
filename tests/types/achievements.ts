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
