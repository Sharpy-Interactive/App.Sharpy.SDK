import messages, { type MessageScope } from '@sharpichka/sdk/messages';
import blog from '@sharpichka/sdk/blog';
import notifications from '@sharpichka/sdk/notifications';
const gate = (_: MessageScope) => true;
const dm = messages.bind({ listConversations: () => [] }, gate);
void dm.listConversations();
// @ts-expect-error no caller identity
void dm.listMessages({ conversationId: 'test', userId: 'other' });
// @ts-expect-error send cannot incur surprise payment
void dm.send({ conversationId: 'test', text: 'hi' });
const posts = blog.bind({ createDraft: () => ({ id: 'd1', slug: 'draft', status: 'draft' }) }, () => true);
void posts.createDraft({ title: 'A', text: 'B' });
// @ts-expect-error no publish or author override
void posts.createDraft({ title: 'A', text: 'B', publish: true });
const inbox = notifications.bind({}, () => false);
// @ts-expect-error no other account
void inbox.markRead({ ids: ['n1'], userId: 'other' });
