import test from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../dist/runtime-state.js';
import { sharpy } from '../dist/index.js';
import { sharpy as node } from '../dist/node.js';

test('runtime state is exposed through equivalent explicit browser and Node namespaces', () => {
  assert.equal(sharpy.state, state);
  assert.equal(node.state, state);
  assert.deepEqual(Object.keys(state).sort(), [
    'createCooldownStore', 'createDeadlineScheduler', 'createRateLimiter', 'createScheduler', 'createVoteStore',
  ]);
});

test('cooldown isolates tuple scopes and users while preserving injected normalization', () => {
  let now = 0;
  const store = state.createCooldownStore({ maxEntries: 4, maxSeconds: 30, overflow: 'deny', normalizeSubject: s => s.toLowerCase(), clock: () => now });
  assert.equal(store.check('a\0b', 'c', 60, 'U'), true);
  assert.equal(store.check('a\0b', 'c', 60, 'u'), false);
  assert.equal(store.check('a', 'b\0c', 60, 'u'), true);
  assert.equal(store.remaining('a\0b', 'c', 'u'), 30);
  assert.equal(store.check('a','b\0c', 60, 'v'), true);
  assert.equal(store.check('a','b\0c', 60), true);
  assert.equal(store.check('x','y', 60), false);
  now = 30000;
  assert.equal(store.check('x','y', 60), true);
  assert.equal(store.size(), 1);
});

test('cooldown eviction is an explicit trusted host policy', () => {
  const store = state.createCooldownStore({ maxEntries: 1, maxSeconds: 10, overflow: 'evict-oldest', clock: () => 0 });
  assert.equal(store.check('scope', 'first', 10), true);
  assert.equal(store.check('scope', 'second', 10), true);
  assert.equal(store.remaining('scope', 'first'), 0);
  assert.equal(store.size(), 1);
  assert.throws(() => state.createCooldownStore({ maxEntries: 0, maxSeconds: 1, overflow: 'deny' }));
});

const voteConfig = clock => ({ minTtlSeconds: 1, maxTtlSeconds: 60, defaultTtlSeconds: 10, maxPolls: 2, maxVotersPerPoll: 3, maxTotalVoters: 3, normalizeVoter: s=>s.toLowerCase(), clock });
test('voting normalizes unique identities, isolates polls, clears threshold and expires', () => {
  let now = 0;
  const votes = state.createVoteStore(voteConfig(() => now));
  assert.deepEqual(votes.cast('a', 'k', 'Bob', 2), {count:1, needed:2, passed:false, alreadyVoted:false});
  assert.equal(votes.cast('a', 'k', 'bob', 2).alreadyVoted, true);
  assert.equal(votes.cast('b', 'k', 'bob', 2).count, 1);
  assert.throws(() => votes.cast('c', 'k', 'a', 2), /vote_capacity/);
  assert.equal(votes.cast('a', 'k', 'alice', 2).passed, true);
  assert.equal(votes.count('a','k'), 0);
  assert.equal(votes.cast('c','k','a',2,NaN).count, 1);
  now = 11000;
  assert.equal(votes.count('c','k'), 0);
  assert.equal(votes.cast('a','k','a',2).count, 1);
});

test('rate limiter rejects new scopes while bounded and admits exactly at expiry', () => {
  let now = 0;
  const limiter = state.createRateLimiter({ maxEvents:2, windowMs:1000, maxScopes:1, clock:()=>now });
  assert.equal(limiter.tryAcquire('a'), true);
  assert.equal(limiter.tryAcquire('a'), true);
  assert.equal(limiter.tryAcquire('a'), false);
  assert.equal(limiter.tryAcquire('b'), false);
  now = 1000;
  assert.equal(limiter.tryAcquire('b'), true);
  assert.equal(limiter.tryAcquire('a'), false);
});

test('timer adapter enforces scope ownership, bounds and stale callback rejection', () => {
  let id = 0;
  const callbacks = new Map(), timers = {
    setTimeout(fn) { callbacks.set(++id, fn); return id; },
    setInterval(fn) { callbacks.set(++id, fn); return id; },
    clearTimeout(id) { callbacks.delete(id); },
    clearInterval(id) { callbacks.delete(id); },
  };
  const scheduler = state.createScheduler({
    timers, minIntervalSeconds: 10, minDelaySeconds: 1, maxDelaySeconds: 100, maxIntervalSeconds: 100,
    maxJobsPerScope: 1, parseSeconds: Number,
  });
  assert.throws(() => scheduler.every('a', Infinity, ()=>{}), /interval/);
  assert.throws(() => scheduler.after('a',0,()=>{}), /delay/);
  let ran = 0;
  const job = scheduler.every('a',10,()=>ran++,2);
  assert.throws(()=>scheduler.after('a',1,()=>{}),/capacity/);
  assert.equal(scheduler.cancel('b',job),false);
  const old = callbacks.get(1);
  old(); old(); old();
  assert.equal(ran,2);
  assert.deepEqual(scheduler.list('a'),[]);
  const once = scheduler.after('b',1,()=>ran++);
  const cb = callbacks.get(2);
  assert.equal(scheduler.cancel('b',once),true);
  cb();
  assert.equal(ran,2);
});

test('deadline scheduler serializes due ticks, enforces protocol and lifetime tick budget', () => {
  let now = 0;
  const create = enabled => state.createDeadlineScheduler({ enabled, minIntervalSeconds:10, minDelaySeconds:1, maxDelaySeconds:60, maxJobs:2, maxTicks:2, parseSeconds:Number,clock:()=>now });
  assert.throws(()=>create(false).add('job_1','after',1,1),/disabled/);
  const book=create(true);
  assert.throws(()=>book.add('job_2','every',10,1),/limit/);
  assert.throws(()=>book.add('job_1','every',Infinity,1),/period/);
  assert.equal(book.add('job_1','every',10,0),'job_1');
  book.add('job_2','after',1,1);
  now=10000;
  assert.equal(book.take(),null);
  book.start();
  now=11000;
  assert.deepEqual(book.take(),{id:'job_2',final:true});
  assert.equal(book.take(),null);
  assert.throws(()=>book.complete('job_1'),/protocol/);
  book.complete('job_2');
  now=20000;
  assert.deepEqual(book.take(),{id:'job_1',final:false});
  book.complete('job_1');
  assert.equal(book.nextDelay(),null);
  assert.equal(book.take(),null);
});
