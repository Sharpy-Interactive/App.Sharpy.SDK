import premium, { type PremiumClient, type PremiumScope } from '@sharpichka/sdk/premium';
const scope: PremiumScope = premium.scopes.isActive;
const status: PremiumClient = premium.bind({ isActive: async () => false }, requested => requested === scope);
const active: Promise<boolean> = status.isActive();
void active;
// @ts-expect-error no lookup by caller-selected account
status.isActive('another-account');
// @ts-expect-error no write permission or mutation method
status.setActive(true);
// @ts-expect-error binding cannot return a plan or billing record
premium.bind({ isActive: () => ({ active: true, plan: 'premium' }) }, () => true);
// @ts-expect-error unknown capability is not a premium read grant
const unknownScope: PremiumScope = 'premium:write';
void unknownScope;
