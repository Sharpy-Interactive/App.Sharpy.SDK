# Messages, Blog and Notifications

The SDK defines independent, transport-neutral **trusted host bindings**. Import the individual modules, then bind only the methods the host is authorized to offer. No module acquires a session, discovers conversations, reads an account, grants a scope or installs a browser/Console global. The scope names below describe proposed host policies, not issued OAuth grants. An empty binding exposes no operations.

```ts
import notifications from '@sharpichka/sdk/notifications';

const inbox = notifications.bind({
  // A trusted host implements an authenticated server request and returns
  // only the projected fields listed below.
  unreadCount: () => serverReadOwnUnreadCount(),
}, scope => verifiedSessionAndScopeStillValid(scope));
const { count } = await inbox.unreadCount();
```

The example callbacks are placeholders for a host's server transport and verified, revision-bound authorization, not SDK functions. Each operation checks the gate before calling the adapter and before returning a response; a denial is not a rollback. A server must independently check the session, exact ownership/conversation membership, consent, requested scope, account status and mutation authorization at commit, including against account switching and delegated sessions. Never substitute a constant true gate in production. Never make these trusted binding factories available in an untrusted script or activity. Errors are bounded to generic operation/access/data failures; raw server errors are not returned.

## Messages

`messages.bind(handlers, gate)` returns a frozen per-instance client:

| Method | Scope | Result |
|---|---|---|
| listConversations() | messages:conversations:own:read | ≤200 conversation IDs, peer display names, timestamps, unread counts; no preview |
| listMessages({conversationId}) | messages:content:own:read | ≤100 messages in the specified conversation, direction, text, timestamps, edited state |
| editOwnMessage({conversationId,messageId,text}) | messages:own:edit | acknowledgement |
| deleteOwnMessage({conversationId,messageId}) | messages:own:delete | acknowledgement |
| markRead({conversationId,messageIds}) | messages:own:mark-read | acknowledgement; 1–100 distinct IDs |

Conversation membership must be checked at the server on **every** operation. Editing and deletion additionally require message authorship. Read receipts only apply to delivered incoming messages. Content access is sensitive and independent of list permission. No peer/account IDs, payment data, attachment/quote/reaction payloads or credentials are returned. Text is plain data, never HTML. Sending and forwarding are intentionally not bound: existing messaging can charge money, which needs a separate atomic, user-authorized price ceiling. No implicit paid operation.

## Blog

| Method | Scope | Result |
|---|---|---|
| listPublicPosts({authorLogin?,before?}) | blog:posts:public:read | ≤20 published metadata rows, next UTC cursor |
| getPublicPost({authorLogin,slug}) | blog:posts:public:read | published metadata |
| listOwnPosts() | blog:posts:own:read | ≤200 own draft/published metadata rows |
| createDraft({title,text}) | blog:posts:own:create-draft | created ID, slug, draft status |

Public metadata is limited to ID, public username, slug, title, access category and publication timestamp. No body, media IDs/URLs, personal reactions, entitlements, draft, purchase or subscriber information. Read with anonymous-equivalent visibility, rejecting nonpublished posts even for their author. Own metadata lists status and update time, no body. Draft creation takes plain text (≤20,000 characters, title ≤160), does not publish, update existing posts, attach media, set pricing, send a publication notification or select another author. The trusted host must escape the text when adapting it to an HTML editor. Publication, editing existing posts and purchases need their own distinct authorization and conflict semantics.

## Notifications

| Method | Scope | Result |
|---|---|---|
| list() | notifications:own:read | ≤100 own notification IDs, timestamps and read flags |
| unreadCount() | notifications:own:read | safe integer count |
| markRead({ids}) | notifications:own:mark-read | acknowledgement; 1–100 distinct IDs |

No raw subject/body, actor identity, support tickets or target links. Empty IDs are rejected, never interpreted as "mark all". No other user ID, admin or impersonation parameter.

## Premium status

| Method | Scope | Result |
|---|---|---|
| isActive() | premium:own:read | boolean for the current authorized account |

Import `premium` from `@sharpichka/sdk/premium` and use the explicit trusted host
binding, not a plan lookup, entitlement calculator or billing API. The host
derives the account from the current verified session. The exact grant is
checked before access and after the async response; the API must independently
authorize each call. There is no account argument, plan, limits, payment,
amount, subscription history, purchase or mutation. Missing binding, revoked
grant, account switch or provider failure is an error, not `false`.
Create a fresh binding after switching accounts; do not cache the status as
authority. The SDK does not activate a panel, activity, Console or browser
grant or install an endpoint. Only an independently reviewed host integration
may expose it.

## Sharpy integration status

These modules are host contracts and strict validators. Individual first-party host routes may be implemented separately; registering a browser facade or granting a Console, activity or panel capability requires explicit scoped, session-revision-bound entry points; the legacy UI endpoints alone do not form such a broker. Private operations must reject delegated/admin impersonation contexts even if the existing UI permits them. Public blog reads may be bound separately with an anonymous-equivalent projection. See private integration mapping prepared with the platform maintainers.

Private read/mark access requires an explicit reviewed host grant. Browser DevTools, hosted Console and imported activities/panels never inherit one another’s grants.
