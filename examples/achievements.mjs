import achievements from '@sharpichka/sdk/achievements';
const catalog = achievements.catalog([
  achievements.newAchievement('first-run')
    .title({ en: 'First run', ru: 'Первый забег' })
    .description('Finish a run').counter(1).build(),
]);
// Demonstration only: read-only local fixture, not an entitlement.
const reader = catalog.read({
  getState: async () => ({ progress: 0, unlocked: false, unlockedAt: null }),
});
console.log(await reader.getAchievement('first-run'));
