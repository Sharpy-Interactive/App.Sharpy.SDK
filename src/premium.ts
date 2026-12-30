import { socialAssert, socialBinding, socialNone, type SocialGate } from './social-boundary.js';

const scopes = Object.freeze({ isActive: 'premium:own:read' } as const);
export type PremiumScope = (typeof scopes)[keyof typeof scopes];

export interface PremiumBindings {
  /** Trusted host reads the current verified account, never a caller-selected
   * identity. Subscription, tier and limit policy are owned by the platform. */
  isActive?: () => boolean | Promise<boolean>;
}

export interface PremiumClient {
  /** Only the current authorized account's boolean status. Denial or an
   * unavailable host is an error, never a fabricated false. */
  isActive(): Promise<boolean>;
}

/** The host supplies the exact binding and gate. The host handler itself
 * must authorize the current session on the server for every invocation;
 * the local scope gate cannot grant server permissions. No defaults, cached
 * entitlement, billing data, target account or status mutation. */
export function bindPremium(bindings: PremiumBindings, gate: SocialGate<PremiumScope>): PremiumClient {
  const call = socialBinding(bindings, scopes, gate);
  return Object.freeze({
    async isActive(...args: []): Promise<boolean> {
      socialAssert(args.length === 0);
      return call('isActive', null, socialNone, raw => {
        socialAssert(typeof raw === 'boolean');
        return raw;
      });
    },
  });
}

export default Object.freeze({ bind: bindPremium, scopes });
