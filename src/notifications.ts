import { socialAssert, socialBinding, socialCount, socialId, socialIds, socialNone, socialOk, socialRecord, socialRows, socialTime, type SocialGate, type SocialHandler } from './social-boundary.js';

const scopes = Object.freeze({
  list: 'notifications:own:read',
  unreadCount: 'notifications:own:read',
  markRead: 'notifications:own:mark-read',
} as const);
export type NotificationScope = (typeof scopes)[keyof typeof scopes];
/** Minimal inbox metadata only. No raw subject/body, support ticket,
 * actor identity, URL or internal notification payload. */
export interface NotificationSummary { id: string; createdAt: string; read: boolean }
export interface MarkNotificationsRead { ids: string[] }
export interface NotificationsBindings {
  list?: SocialHandler<null, NotificationSummary[]>;
  unreadCount?: SocialHandler<null, { count: number }>;
  markRead?: SocialHandler<MarkNotificationsRead, { ok: true }>;
}
function notification(raw: unknown): NotificationSummary {
  const r = socialRecord(raw, ['id', 'createdAt', 'read']);
  socialAssert(socialId(r['id']) && socialTime(r['createdAt']) && typeof r['read'] === 'boolean');
  return { id: r['id'], createdAt: r['createdAt'], read: r['read'] };
}
export function bindNotifications(bindings: NotificationsBindings, gate: SocialGate<NotificationScope>) {
  const call = socialBinding(bindings, scopes, gate);
  return Object.freeze({
    list: () => call('list', null, socialNone, raw => socialRows(raw, 100, notification)),
    unreadCount: () => call('unreadCount', null, socialNone, raw => {
      const row = socialRecord(raw, ['count']);
      socialAssert(socialCount(row['count']));
      return { count: row['count'] };
    }),
    markRead: (input: MarkNotificationsRead) => call('markRead', input, raw => {
      const row = socialRecord(raw, ['ids']);
      // No empty list: the existing legacy API treats it as mark ALL.
      return { ids: socialIds(row['ids']) };
    }, socialOk),
  });
}
export default Object.freeze({ bind: bindNotifications, scopes });
