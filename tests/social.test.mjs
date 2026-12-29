import { test } from 'node:test';
import assert from 'node:assert/strict';
import messages from '../dist/messages.js';
import blog from '../dist/blog.js';
import notifications from '../dist/notifications.js';
const now = '2026-12-29T12:00:00.000Z';
const yes = () => true;
test('private conversation content is independent from conversation metadata and explicitly bound', async () => {
  const calls = [];
  const host = messages.bind({
    listConversations: () => [{ id: 'conv-1', peerName: 'Participant', updatedAt: now, unread: 2 }],
    listMessages: () => { calls.push('content'); return { conversationId: 'conv-1', items: [] }; },
  }, scope => scope === messages.scopes.listConversations);
  assert.deepEqual(await host.listConversations(), [{ id: 'conv-1', peerName: 'Participant', updatedAt: now, unread: 2 }]);
  await assert.rejects(() => host.listMessages({ conversationId: 'conv-1' }), /social_access_denied/);
  assert.deepEqual(calls, []);
  await assert.rejects(() => host.deleteOwnMessage({ conversationId: 'conv-1', messageId: 'm1' }), /social_operation_not_bound/);
});
test('messages reject cross-conversation outputs, forged identity and raw fields', async () => {
  const raw = { conversationId: 'conv-2', items: [] };
  const host = messages.bind({ listMessages: () => raw, editOwnMessage: () => ({ ok: true }) }, yes);
  await assert.rejects(() => host.listMessages({ conversationId: 'conv-1' }), /invalid_social_data/);
  raw.conversationId = 'conv-1';
  raw.items = [{ id: 'm1', direction: 'incoming', text: 'Hi', createdAt: now, readAt: null, edited: false, fromId: 'account:private' }];
  await assert.rejects(() => host.listMessages({ conversationId: 'conv-1' }), /invalid_social_data/);
  delete raw.items[0].fromId;
  const result = await host.listMessages({ conversationId: 'conv-1' });
  assert.equal(result.items[0].text, 'Hi');
  result.items[0].text = 'Changed';
  assert.equal(raw.items[0].text, 'Hi');
  await assert.rejects(() => host.editOwnMessage({ conversationId: 'conv-1', messageId: 'm1', text: 'x', userId: 'foreign' }), /invalid_social_data/);
});
test('stale sessions deny effects before call and suppress private output after await', async () => {
  let allowed = true, calls = 0;
  const host = messages.bind({ listConversations: async () => { calls++; allowed = false; return []; } }, () => allowed);
  await assert.rejects(() => host.listConversations(), /social_access_denied/);
  await assert.rejects(() => host.listConversations(), /social_access_denied/);
  assert.equal(calls, 1);
});
test('blog public metadata is exact, status implicit published, no private body/media or false owner grant', async () => {
  const post = { id: 'p1', authorLogin: 'author', slug: 'post', title: 'Post', access: 'paid', publishedAt: now };
  const host = blog.bind({ getPublicPost: () => post, listPublicPosts: () => ({ items: [post], next: null }), listOwnPosts: () => [] }, scope => scope === blog.scopes.getPublicPost);
  assert.deepEqual(await host.getPublicPost({ authorLogin: 'author', slug: 'post' }), post);
  await assert.rejects(() => host.getPublicPost({ authorLogin: 'another', slug: 'post' }), /invalid_social_data/);
  await assert.rejects(() => host.listPublicPosts({ authorLogin: 'another' }), /invalid_social_data/);
  await assert.rejects(() => host.listOwnPosts(), /social_access_denied/);
  post.bodyHtml = 'private body';
  await assert.rejects(() => host.getPublicPost({ authorLogin: 'author', slug: 'post' }), /invalid_social_data/);
});
test('blog draft creation excludes publishing, author identifiers, media, prices and arbitrary HTML operations', async () => {
  let sent;
  const host = blog.bind({ createDraft: input => { sent = input; return { id: 'd1', slug: 'draft', status: 'draft' }; } }, yes);
  await assert.rejects(() => host.createDraft({ title: 'T', text: 'x', publish: true }), /invalid_social_data/);
  await assert.rejects(() => host.createDraft({ title: 'T', text: 'x', authorId: 'foreign' }), /invalid_social_data/);
  assert.equal(sent, undefined);
  assert.equal((await host.createDraft({ title: 'T', text: '<literal text>' })).status, 'draft');
  assert.deepEqual(sent, { title: 'T', text: '<literal text>' });
  const bad = blog.bind({ createDraft: () => ({ id: 'd1', slug: 'draft', status: 'published' }) }, yes);
  await assert.rejects(() => bad.createDraft({ title: 'T', text: 'x' }), /invalid_social_data/);
});
test('notifications minimal own inbox, no mark-all by empty input or cross-account override', async () => {
  let calls = 0;
  const raw = [{ id: 'n1', createdAt: now, read: false }];
  const host = notifications.bind({ list: () => raw, unreadCount: () => ({ count: 1 }), markRead: input => {
    calls++; assert.deepEqual(input, { ids: ['n1'] }); return { ok: true };
  } }, yes);
  assert.deepEqual(await host.list(), raw);
  assert.deepEqual(await host.unreadCount(), { count: 1 });
  for (const input of [{ ids: [] }, { ids: ['n1', 'n1'] }, { ids: ['n1'], userId: 'foreign' }, { ids: ['n1'], omitNewTickets: true }]) {
    await assert.rejects(() => host.markRead(input), /invalid_social_data/);
  }
  assert.equal(calls, 0);
  assert.deepEqual(await host.markRead({ ids: ['n1'] }), { ok: true });
  assert.equal(calls, 1);
  raw[0].text = 'private support payload';
  await assert.rejects(() => host.list(), /invalid_social_data/);
});
test('no inherited/accessor handlers, immutable explicit bindings, bounded clean JSON and generic host errors', async () => {
  let accessed = false;
  assert.throws(() => notifications.bind(Object.create({ list: () => [] }), yes), /invalid_social_bindings/);
  assert.throws(() => notifications.bind({ get list() { accessed = true; return () => []; } }, yes), /invalid_social_bindings/);
  assert.equal(accessed, false);
  assert.throws(() => notifications.bind({ arbitrary: () => [] }, yes), /invalid_social_bindings/);
  const original = { list: () => [] };
  const host = notifications.bind(original, yes);
  original.list = () => { throw new Error('secret'); };
  assert.deepEqual(await host.list(), []);
  assert.equal(Object.isFrozen(host), true);
  await assert.rejects(() => notifications.bind({ list: () => { throw new Error('secret token'); } }, yes).list(), error => error.message === 'social_operation_failed');
  const oversized = notifications.bind({ list: () => Array.from({ length: 101 }, (_, i) => ({ id: String(i), createdAt: now, read: false })) }, yes);
  await assert.rejects(() => oversized.list(), /invalid_social_data/);
});
