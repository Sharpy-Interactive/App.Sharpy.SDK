import { socialAssert, socialBinding, socialCount, socialId, socialIds, socialNone, socialOk, socialRecord, socialRows, socialText, socialTime, type SocialGate, type SocialHandler } from './social-boundary.js';

const scopes = Object.freeze({
  listConversations: 'messages:conversations:own:read',
  listMessages: 'messages:content:own:read',
  editOwnMessage: 'messages:own:edit',
  deleteOwnMessage: 'messages:own:delete',
  markRead: 'messages:own:mark-read',
} as const);
export type MessageScope = (typeof scopes)[keyof typeof scopes];
export interface ConversationSummary {
  id: string; peerName: string; updatedAt: string; unread: number;
}
export interface MessageSummary {
  id: string; direction: 'incoming' | 'outgoing'; text: string;
  createdAt: string; readAt: string | null; edited: boolean;
}
export interface ConversationQuery { conversationId: string }
export interface OwnMessageTarget extends ConversationQuery { messageId: string }
export interface EditOwnMessage extends OwnMessageTarget { text: string }
export interface MarkMessagesRead extends ConversationQuery { messageIds: string[] }
export interface MessagePage { conversationId: string; items: MessageSummary[] }
export interface MessagesBindings {
  listConversations?: SocialHandler<null, ConversationSummary[]>;
  listMessages?: SocialHandler<ConversationQuery, MessagePage>;
  editOwnMessage?: SocialHandler<EditOwnMessage, { ok: true }>;
  deleteOwnMessage?: SocialHandler<OwnMessageTarget, { ok: true }>;
  markRead?: SocialHandler<MarkMessagesRead, { ok: true }>;
}
function conversation(raw: unknown): ConversationSummary {
  const r = socialRecord(raw, ['id', 'peerName', 'updatedAt', 'unread']);
  socialAssert(socialId(r['id']) && socialText(r['peerName'], 128, 1) && socialTime(r['updatedAt']) && socialCount(r['unread']));
  return { id: r['id'], peerName: r['peerName'], updatedAt: r['updatedAt'], unread: r['unread'] };
}
function message(raw: unknown): MessageSummary {
  const r = socialRecord(raw, ['id', 'direction', 'text', 'createdAt', 'readAt', 'edited']);
  socialAssert(socialId(r['id']) && (r['direction'] === 'incoming' || r['direction'] === 'outgoing') &&
    socialText(r['text'], 2000) && socialTime(r['createdAt']) && (r['readAt'] === null || socialTime(r['readAt'])) && typeof r['edited'] === 'boolean');
  return { id: r['id'], direction: r['direction'], text: r['text'], createdAt: r['createdAt'], readAt: r['readAt'], edited: r['edited'] };
}
function query(raw: unknown): ConversationQuery {
  const r = socialRecord(raw, ['conversationId']);
  socialAssert(socialId(r['conversationId']));
  return { conversationId: r['conversationId'] };
}
function target(raw: unknown): OwnMessageTarget {
  const r = socialRecord(raw, ['conversationId', 'messageId']);
  socialAssert(socialId(r['conversationId']) && socialId(r['messageId']));
  return { conversationId: r['conversationId'], messageId: r['messageId'] };
}
function edit(raw: unknown): EditOwnMessage {
  const r = socialRecord(raw, ['conversationId', 'messageId', 'text']);
  socialAssert(socialId(r['conversationId']) && socialId(r['messageId']) && socialText(r['text'], 2000, 1) && r['text'].trim());
  return { conversationId: r['conversationId'], messageId: r['messageId'], text: r['text'] };
}
function read(raw: unknown): MarkMessagesRead {
  const r = socialRecord(raw, ['conversationId', 'messageIds']);
  socialAssert(socialId(r['conversationId']));
  return { conversationId: r['conversationId'], messageIds: socialIds(r['messageIds']) };
}
export function bindMessages(bindings: MessagesBindings, gate: SocialGate<MessageScope>) {
  const call = socialBinding(bindings, scopes, gate);
  return Object.freeze({
    listConversations: () => call('listConversations', null, socialNone, raw => socialRows(raw, 200, conversation)),
    listMessages: (input: ConversationQuery) => {
      // Snapshot the target before the asynchronous transport and require the
      // host's projected result to match it, even on a trusted host bug.
      const requested = query(input);
      return call('listMessages', requested, query, raw => {
        const r = socialRecord(raw, ['conversationId', 'items']);
        socialAssert(r['conversationId'] === requested.conversationId);
        return { conversationId: requested.conversationId, items: socialRows(r['items'], 100, message) };
      });
    },
    editOwnMessage: (input: EditOwnMessage) => call('editOwnMessage', input, edit, socialOk),
    deleteOwnMessage: (input: OwnMessageTarget) => call('deleteOwnMessage', input, target, socialOk),
    markRead: (input: MarkMessagesRead) => call('markRead', input, read, socialOk),
  });
}
export default Object.freeze({ bind: bindMessages, scopes });
