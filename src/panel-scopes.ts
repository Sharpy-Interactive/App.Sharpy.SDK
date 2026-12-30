/** Finite third-party panel scopes, not OAuth permissions. Native panel grants are separate. */
export const PANEL_CONTEXT_SCOPES = ['profile:public:read', 'ui:theme:read', 'ui:locale:read'] as const;
export const PUBLIC_BROKER_SCOPES = [
  'profile:connected-platforms:read', 'playlists:public:count:read',
  'achievements:showcase:count:read', 'achievements:definitions:read:all', 'achievements:progress:read:profile', 'cards:showcase:count:read',
  'blog:posts:public:count:read', 'blog:posts:public:titles:read', 'catalog:extensions:public:read',
  // Portable profile panel projections. Availability is explicitly granted by
  // the host; declaring a scope here cannot authorize an older host.
  'achievements:public:read', 'cards:showcase:read', 'sbr:leaderboard:read', 'profile:statistics:read',
] as const;
export const SENSITIVE_BROKER_SCOPES = [
  'playlists:owner:count:read', 'blog:drafts:count:read', 'premium:own:read',
  'cards:showcase:own:read', 'sbr:history:read', 'profile:statistics:own:read',
] as const;
export const BROKER_SCOPES = [...PUBLIC_BROKER_SCOPES, ...SENSITIVE_BROKER_SCOPES] as const;
export const PANEL_SCOPES = [...PANEL_CONTEXT_SCOPES, ...BROKER_SCOPES] as const;
export type PanelContextScope = typeof PANEL_SCOPES[number];
export type BrokerScope = typeof BROKER_SCOPES[number];
export type SensitiveScope = typeof SENSITIVE_BROKER_SCOPES[number];
export type SensitiveRationale = { scope: SensitiveScope; reason: string; where: string };
