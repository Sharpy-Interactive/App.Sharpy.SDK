import { socialAssert, socialBinding, socialId, socialNone, socialRecord, socialRows, socialText, socialTime, type SocialGate, type SocialHandler } from './social-boundary.js';
const scopes = Object.freeze({
  listPublicPosts: 'blog:posts:public:read',
  getPublicPost: 'blog:posts:public:read',
  listOwnPosts: 'blog:posts:own:read',
  createDraft: 'blog:posts:own:create-draft',
} as const);
export type BlogScope = (typeof scopes)[keyof typeof scopes];
type PostAccess = 'free' | 'paid' | 'tier';
export interface PublicPostSummary {
  id: string; authorLogin: string; slug: string; title: string; access: PostAccess; publishedAt: string;
}
export interface OwnPostSummary {
  id: string; slug: string; title: string; access: PostAccess; status: 'draft' | 'published'; updatedAt: string;
}
export interface PublicPostQuery { authorLogin: string; slug: string }
export interface PublicPostsQuery { before?: string; authorLogin?: string }
export interface PublicPostsPage { items: PublicPostSummary[]; next: string | null }
export interface CreateDraft { title: string; text: string }
export interface DraftResult { id: string; slug: string; status: 'draft' }
export interface BlogBindings {
  listPublicPosts?: SocialHandler<PublicPostsQuery, PublicPostsPage>;
  getPublicPost?: SocialHandler<PublicPostQuery, PublicPostSummary>;
  listOwnPosts?: SocialHandler<null, OwnPostSummary[]>;
  createDraft?: SocialHandler<CreateDraft, DraftResult>;
}
const login = (raw: unknown): raw is string => typeof raw === 'string' && /^[a-z0-9_]{2,25}$/.test(raw);
const slug = (raw: unknown): raw is string => typeof raw === 'string' && raw.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw);
const access = (raw: unknown): raw is PostAccess => raw === 'free' || raw === 'paid' || raw === 'tier';
function publicPost(raw: unknown): PublicPostSummary {
  const r = socialRecord(raw, ['id', 'authorLogin', 'slug', 'title', 'access', 'publishedAt']);
  socialAssert(socialId(r['id']) && login(r['authorLogin']) && slug(r['slug']) && socialText(r['title'], 160, 1) && access(r['access']) && socialTime(r['publishedAt']));
  return { id: r['id'], authorLogin: r['authorLogin'], slug: r['slug'], title: r['title'], access: r['access'], publishedAt: r['publishedAt'] };
}
function ownPost(raw: unknown): OwnPostSummary {
  const r = socialRecord(raw, ['id', 'slug', 'title', 'access', 'status', 'updatedAt']);
  socialAssert(socialId(r['id']) && slug(r['slug']) && socialText(r['title'], 160) && access(r['access']) &&
    (r['status'] === 'draft' || r['status'] === 'published') && socialTime(r['updatedAt']));
  return { id: r['id'], slug: r['slug'], title: r['title'], access: r['access'], status: r['status'], updatedAt: r['updatedAt'] };
}
function publicQuery(raw: unknown): PublicPostQuery {
  const r = socialRecord(raw, ['authorLogin', 'slug']);
  socialAssert(login(r['authorLogin']) && slug(r['slug']));
  return { authorLogin: r['authorLogin'], slug: r['slug'] };
}
function listQuery(raw: unknown): PublicPostsQuery {
  const r = socialRecord(raw, [], ['before', 'authorLogin']);
  socialAssert(!Object.hasOwn(r, 'before') || socialTime(r['before']));
  socialAssert(!Object.hasOwn(r, 'authorLogin') || login(r['authorLogin']));
  return { ...(socialTime(r['before']) ? { before: r['before'] } : {}), ...(login(r['authorLogin']) ? { authorLogin: r['authorLogin'] } : {}) };
}
export function bindBlog(bindings: BlogBindings, gate: SocialGate<BlogScope>) {
  const call = socialBinding(bindings, scopes, gate);
  return Object.freeze({
    listPublicPosts: (input: PublicPostsQuery = {}) => {
      const requested = listQuery(input);
      return call('listPublicPosts', requested, listQuery, raw => {
        const r = socialRecord(raw, ['items', 'next']);
        socialAssert(r['next'] === null || socialTime(r['next']));
        const items = socialRows(r['items'], 20, publicPost);
        socialAssert(!requested.authorLogin || items.every(item => item.authorLogin === requested.authorLogin));
        return { items, next: r['next'] };
      });
    },
    getPublicPost: (input: PublicPostQuery) => {
      const requested = publicQuery(input);
      return call('getPublicPost', requested, publicQuery, raw => {
        const item = publicPost(raw);
        socialAssert(item.authorLogin === requested.authorLogin && item.slug === requested.slug);
        return item;
      });
    },
    listOwnPosts: () => call('listOwnPosts', null, socialNone, raw => socialRows(raw, 200, ownPost)),
    createDraft: (input: CreateDraft) => call('createDraft', input, raw => {
      const r = socialRecord(raw, ['title', 'text']);
      socialAssert(socialText(r['title'], 160, 1) && r['title'].trim() && socialText(r['text'], 20000));
      return { title: r['title'], text: r['text'] };
    }, raw => {
      const r = socialRecord(raw, ['id', 'slug', 'status']);
      socialAssert(socialId(r['id']) && slug(r['slug']) && r['status'] === 'draft');
      return { id: r['id'], slug: r['slug'], status: 'draft' as const };
    }),
  });
}
export default Object.freeze({ bind: bindBlog, scopes });
