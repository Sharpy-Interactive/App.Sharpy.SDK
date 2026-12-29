import achievements, { type AchievementState } from '@sharpichka/sdk/achievements';
import activities from '@sharpichka/sdk/activities';
const catalog = achievements.catalog([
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
// @ts-expect-error catalog is read-only and has no unscoped host mutation entry point
void catalog.connectHost({ getState: async () => state });

import type { ScopedAchievementHostAdapter, AchievementSubject } from '@sharpichka/sdk/achievements';
const scopedAdapter: ScopedAchievementHostAdapter = {
  effectiveScopes: () => ['achievements:progress:read:self'],
  getState: async (_id, subject) => { const typed: AchievementSubject = subject; void typed; return state; },
};
const scopedHost = achievements.connectHost(scopedAdapter);
void scopedHost.getState('first-run');
void scopedHost.getState('first-run', { kind: 'authorized', reference: 'host:opaque' });
// @ts-expect-error raw ID access is not a subject
void scopedHost.getState('first-run', 'account-id');
// @ts-expect-error idempotency key and authority receipt are required
void scopedHost.unlock('first-run', { kind: 'self' });
// @ts-expect-error arbitrary identity fields are prohibited
void scopedHost.grant('first-run', { kind: 'authorized', userId: 'private' }, { receipt: 'server:proof' }, 'event:1');
const resource=(locale:string)=>({locale,name:'Run',description:'Race'});
const activityDefinition={id:'first-run',locales:{en:resource('en'),ru:resource('ru'),uk:resource('uk'),be:resource('be')},views:['overview'],availability:{kind:'permanent' as const}};
const activity=activities.define({...activityDefinition,scopes:['activity:launch:account','achievements:progress:read:self']});
void activity;
// @ts-expect-error invalid scope
activities.define({...activityDefinition,scopes:['achievements:all']});
// @ts-expect-error removed v1 builder
activities.newActivity('legacy');
// @ts-expect-error metadata changes belong to reviewed repository versions
void scopedHost.updateDefinition({ id:'first-run', title:'New', description:'New', progress:{kind:'counter',target:1} }, 0, 'event:1');
// @ts-expect-error no SDK archive/deletion API
void scopedHost.archiveDefinition('first-run', 0, 'event:1');
// @ts-expect-error all-achievement scope is not an activity scope
activities.define({...activityDefinition,scopes:['activity:launch:account','achievements:definitions:read:all']});


type RunEvidence = Readonly<{ finished: boolean; place: number }>;
const definitions = [achievements.newAchievement('winner').title('Winner').description('Win a run').counter(1).build()] as const;
const authored = achievements.createRuleCatalog<RunEvidence, 'winner'>(definitions, {
  winner: evidence => ({ progress: evidence.place === 1 ? 1 : 0, unlocked: evidence.finished }),
});
const proposals = authored.evaluate({finished:true,place:1});
const id: 'winner' | undefined = proposals[0]?.id;
void id;
// @ts-expect-error evidence fields required
authored.evaluate({finished:true});
// @ts-expect-error unknown achievement
authored.evaluateOne('other', {finished:true,place:1});
// @ts-expect-error local proposals do not grant
void authored.grant('winner');
// @ts-expect-error missing rule
achievements.createRuleCatalog<RunEvidence, 'winner'>(definitions, {});
// @ts-expect-error extra rule
achievements.createRuleCatalog<RunEvidence, 'winner'>(definitions, {winner: () => true, other: () => false});
