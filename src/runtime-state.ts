/** Host-independent bounded, in-memory state mechanisms. These are not distributed authorization or persistence. */
export type Clock = () => number;
export type CapacityErrorFactory = () => Error;
const systemClock: Clock = () => Date.now();
const identity = (value: string): string => value;

function boundedInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError(label);
  return value;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Length-delimited scope keys cannot collide through arbitrary delimiters. */
function scopeKey(scope: string, key: string, subject?: string): string {
  return JSON.stringify([scope, key, subject ?? '']);
}

export interface CooldownOptions {
  maxEntries: number;
  maxSeconds: number;
  /** A host must explicitly choose whether a full store evicts its oldest entry or denies. */
  overflow: 'evict-oldest' | 'deny';
  clock?: Clock;
  normalizeSubject?: (subject: string) => string;
}

export function createCooldownStore(options: CooldownOptions) {
  const maxEntries = boundedInteger(options.maxEntries, 'invalid_cooldown_capacity');
  const maxSeconds = boundedInteger(options.maxSeconds, 'invalid_cooldown_duration');
  if (options.overflow !== 'evict-oldest' && options.overflow !== 'deny') throw new RangeError('invalid_cooldown_overflow');
  const overflow = options.overflow;
  const clock = options.clock ?? systemClock;
  const normalizeSubject = options.normalizeSubject ?? identity;
  const entries = new Map<string, number>();
  const id = (scope: string, key: string, subject?: string) =>
    scopeKey(scope, key, normalizeSubject(subject ?? ''));

  function remaining(scope: string, key: string, subject?: string): number {
    const entryId = id(scope, key, subject);
    const until = entries.get(entryId);
    if (until === undefined) return 0;
    const left = until - clock();
    if (left <= 0) {
      entries.delete(entryId);
      return 0;
    }
    return Math.ceil(left / 1000);
  }

  return Object.freeze({
    remaining,
    check(scope: string, key: string, seconds: number, subject?: string): boolean {
      if (remaining(scope, key, subject) > 0) return false;
      const duration = clamp(Number(seconds) || 0, 0, maxSeconds);
      const now = clock();
      if (entries.size >= maxEntries) {
        for (const [entry, until] of entries) if (until <= now) entries.delete(entry);
      }
      if (entries.size >= maxEntries) {
        if (overflow === 'deny') return false;
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(id(scope, key, subject), now + duration * 1000);
      return true;
    },
    reset(scope: string, key: string, subject?: string): void {
      entries.delete(id(scope, key, subject));
    },
    size(): number {
      return entries.size;
    },
  });
}

export interface VoteResult {
  count: number;
  needed: number;
  passed: boolean;
  alreadyVoted: boolean;
}

export interface VoteOptions {
  minTtlSeconds: number;
  maxTtlSeconds: number;
  defaultTtlSeconds: number;
  maxPolls: number;
  maxVotersPerPoll: number;
  maxTotalVoters: number;
  clock?: Clock;
  normalizeVoter?: (subject: string) => string;
  capacityError?: CapacityErrorFactory;
}

export function createVoteStore(options: VoteOptions) {
  const minTtl = boundedInteger(options.minTtlSeconds, 'invalid_vote_min_ttl');
  const maxTtl = boundedInteger(options.maxTtlSeconds, 'invalid_vote_max_ttl');
  const defaultTtl = boundedInteger(options.defaultTtlSeconds, 'invalid_vote_default_ttl');
  if (minTtl > maxTtl || defaultTtl < minTtl || defaultTtl > maxTtl) throw new RangeError('invalid_vote_ttl');
  const maxPolls = boundedInteger(options.maxPolls, 'invalid_vote_capacity');
  const maxPerPoll = boundedInteger(options.maxVotersPerPoll, 'invalid_vote_capacity');
  const maxTotal = boundedInteger(options.maxTotalVoters, 'invalid_vote_capacity');
  const clock = options.clock ?? systemClock;
  const normalizeVoter = options.normalizeVoter ?? identity;
  const capacityError = options.capacityError ?? (() => new Error('vote_capacity'));
  const polls = new Map<string, { voters: Set<string>; expiresAt: number }>();

  return Object.freeze({
    cast(scope: string, key: string, subject: string, needed: number, ttlSeconds = defaultTtl): VoteResult {
      const id = scopeKey(scope, key);
      const now = clock();
      let poll = polls.get(id);
      if (!poll || poll.expiresAt <= now) {
        for (const [entry, row] of polls) if (row.expiresAt <= now) polls.delete(entry);
        if (polls.size >= maxPolls) throw capacityError();
        const ttl = Number.isFinite(ttlSeconds) ? clamp(ttlSeconds, minTtl, maxTtl) : defaultTtl;
        poll = { voters: new Set(), expiresAt: now + ttl * 1000 };
        polls.set(id, poll);
      }
      const voter = normalizeVoter(String(subject ?? ''));
      const alreadyVoted = !voter || poll.voters.has(voter);
      if (!alreadyVoted && poll.voters.size < maxPerPoll) {
        let total = 0;
        for (const row of polls.values()) total += row.voters.size;
        if (total >= maxTotal) throw capacityError();
        poll.voters.add(voter);
      }
      const need = Math.max(1, Math.floor(Number(needed) || 1));
      const count = poll.voters.size;
      const passed = count >= need;
      if (passed) polls.delete(id);
      return { count, needed: need, passed, alreadyVoted };
    },
    count(scope: string, key: string): number {
      const poll = polls.get(scopeKey(scope, key));
      return poll && poll.expiresAt > clock() ? poll.voters.size : 0;
    },
    reset(scope: string, key: string): void {
      polls.delete(scopeKey(scope, key));
    },
  });
}

export interface RateLimiterOptions {
  maxEvents: number;
  windowMs: number;
  maxScopes: number;
  clock?: Clock;
}

/** Bounded, per-key sliding-window limiter. A full table denies new live scopes. */
export function createRateLimiter(options: RateLimiterOptions) {
  const max = boundedInteger(options.maxEvents, 'invalid_rate_limit');
  const windowMs = boundedInteger(options.windowMs, 'invalid_rate_window');
  const maxScopes = boundedInteger(options.maxScopes, 'invalid_rate_capacity');
  const clock = options.clock ?? systemClock;
  const hits = new Map<string, number[]>();
  return Object.freeze({
    tryAcquire(scope: string): boolean {
      const now = clock();
      if (!hits.has(scope) && hits.size >= maxScopes) {
        for (const [key, values] of hits) {
          if (!values.some(time => now - time < windowMs)) hits.delete(key);
        }
        if (hits.size >= maxScopes) return false;
      }
      const active = (hits.get(scope) ?? []).filter(time => now - time < windowMs);
      if (active.length >= max) {
        hits.set(scope, active);
        return false;
      }
      active.push(now);
      hits.set(scope, active);
      return true;
    },
  });
}

export interface TimerHost {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(callback: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export interface ScheduledJobInfo {
  id: string;
  kind: 'every' | 'after';
  seconds: number;
  runs: number;
}

export interface SchedulerOptions {
  /** Timer APIs are supplied by the owning host, never selected implicitly. */
  timers: TimerHost;
  minIntervalSeconds: number;
  minDelaySeconds: number;
  maxDelaySeconds: number;
  maxIntervalSeconds: number;
  maxJobsPerScope: number;
  /** Host-specific duration syntax stays independent of the scheduling algorithm. */
  parseSeconds: (value: unknown) => number;
  onError?: (error: unknown) => void;
  limitError?: (reason: 'interval' | 'delay' | 'capacity') => Error;
}

interface ScheduledJob extends ScheduledJobInfo {
  scope: string;
  handle: unknown;
  maxRuns: number;
}

export function createScheduler(options: SchedulerOptions) {
  const minInterval = boundedInteger(options.minIntervalSeconds, 'invalid_scheduler_interval');
  const minDelay = boundedInteger(options.minDelaySeconds, 'invalid_scheduler_delay');
  const maxDelay = boundedInteger(options.maxDelaySeconds, 'invalid_scheduler_delay');
  const maxInterval = boundedInteger(options.maxIntervalSeconds, 'invalid_scheduler_interval');
  const maxJobs = boundedInteger(options.maxJobsPerScope, 'invalid_scheduler_capacity');
  if (minInterval > maxInterval || minDelay > maxDelay) throw new RangeError('invalid_scheduler_bounds');
  const timers = options.timers;
  const parseSeconds = options.parseSeconds;
  const onError = options.onError ?? (() => undefined);
  const limitError = options.limitError ?? (reason => new Error('scheduler_' + reason));
  const jobs = new Map<string, ScheduledJob>();
  let sequence = 0;

  function cancel(scope: string, id: unknown): boolean {
    const job = typeof id === 'string' ? jobs.get(id) : undefined;
    if (!job || job.scope !== scope) return false;
    // Invalidate before clearing the timer; a queued callback is now inert.
    jobs.delete(job.id);
    if (job.kind === 'every') timers.clearInterval(job.handle);
    else timers.clearTimeout(job.handle);
    return true;
  }

  function assertCapacity(scope: string): void {
    let count = 0;
    for (const job of jobs.values()) if (job.scope === scope) count++;
    if (count >= maxJobs) throw limitError('capacity');
  }

  function invoke(fn: () => unknown): void {
    try {
      const result = fn();
      if (result instanceof Promise) void result.catch(onError);
    } catch (error) {
      onError(error);
    }
  }

  return Object.freeze({
    every(scope: string, seconds: unknown, fn: () => unknown, maxRuns = 0): string {
      const duration = parseSeconds(seconds);
      if (!Number.isFinite(duration) || duration < minInterval || duration > maxInterval) throw limitError('interval');
      if (typeof fn !== 'function') throw new TypeError('scheduler_callback');
      assertCapacity(scope);
      const id = 'job_' + ++sequence;
      const job: ScheduledJob = {
        id, scope, kind: 'every', seconds: duration, runs: 0,
        maxRuns: Math.max(0, Math.floor(Number(maxRuns) || 0)), handle: undefined,
      };
      job.handle = timers.setInterval(() => {
        if (jobs.get(id) !== job) return;
        job.runs++;
        invoke(fn);
        if (job.maxRuns > 0 && job.runs >= job.maxRuns) cancel(scope, id);
      }, duration * 1000);
      jobs.set(id, job);
      return id;
    },
    after(scope: string, seconds: unknown, fn: () => unknown): string {
      const duration = parseSeconds(seconds);
      if (!Number.isFinite(duration) || duration < minDelay || duration > maxDelay) throw limitError('delay');
      if (typeof fn !== 'function') throw new TypeError('scheduler_callback');
      assertCapacity(scope);
      const id = 'job_' + ++sequence;
      const job: ScheduledJob = {
        id, scope, kind: 'after', seconds: duration, runs: 0, maxRuns: 1, handle: undefined,
      };
      job.handle = timers.setTimeout(() => {
        if (jobs.get(id) !== job) return;
        job.runs++;
        jobs.delete(id);
        invoke(fn);
      }, duration * 1000);
      jobs.set(id, job);
      return id;
    },
    cancel,
    cancelAll(scope: string): number {
      let count = 0;
      for (const job of [...jobs.values()]) if (job.scope === scope && cancel(scope, job.id)) count++;
      return count;
    },
    list(scope: string): ScheduledJobInfo[] {
      return [...jobs.values()].filter(job => job.scope === scope)
        .map(({ id, kind, seconds, runs }) => ({ id, kind, seconds, runs }));
    },
  });
}

/** A serialized deadline book for an external worker. It never schedules a timer or retains a callback. */
export interface DeadlineSchedulerOptions {
  enabled: boolean;
  minIntervalSeconds: number;
  minDelaySeconds: number;
  maxDelaySeconds: number;
  maxJobs: number;
  maxTicks: number;
  parseSeconds: (value: unknown) => number;
  clock?: Clock;
  error?: (reason: 'disabled' | 'limit' | 'period' | 'runs' | 'protocol') => Error;
}

export interface ScheduleTick {
  id: string;
  final: boolean;
}

interface DeadlineJob extends ScheduledJobInfo {
  due: number;
  maxRuns: number;
}

export function createDeadlineScheduler(options: DeadlineSchedulerOptions) {
  const maxJobs = boundedInteger(options.maxJobs, 'invalid_deadline_capacity');
  const maxTicks = boundedInteger(options.maxTicks, 'invalid_deadline_ticks');
  const minInterval = boundedInteger(options.minIntervalSeconds, 'invalid_deadline_period');
  const minDelay = boundedInteger(options.minDelaySeconds, 'invalid_deadline_period');
  const maxDelay = boundedInteger(options.maxDelaySeconds, 'invalid_deadline_period');
  if (minInterval > maxDelay || minDelay > maxDelay) throw new RangeError('invalid_deadline_bounds');
  const enabled = options.enabled;
  const parseSeconds = options.parseSeconds;
  const now = options.clock ?? systemClock;
  const error = options.error ?? (reason => new Error('deadline_' + reason));
  const jobs = new Map<string, DeadlineJob>();
  let running: string | null = null;
  let ticks = 0;
  let started = false;
  let sequence = 0;

  return Object.freeze({
    add(id: unknown, kind: unknown, seconds: unknown, maxRuns: unknown): string {
      if (!enabled) throw error('disabled');
      if (typeof id !== 'string' || id !== 'job_' + (sequence + 1) || jobs.size >= maxJobs)
        throw error('limit');
      const delay = parseSeconds(seconds);
      if ((kind !== 'every' && kind !== 'after') || !Number.isFinite(delay) ||
          delay > maxDelay || delay < (kind === 'every' ? minInterval : minDelay))
        throw error('period');
      if (typeof maxRuns !== 'number' || !Number.isSafeInteger(maxRuns) || maxRuns < 0 || maxRuns > maxTicks)
        throw error('runs');
      sequence++;
      jobs.set(id, { id, kind, seconds: delay, runs: 0, maxRuns: kind === 'after' ? 1 : maxRuns, due: now() + delay * 1000 });
      return id;
    },
    cancel(id: unknown): boolean {
      return typeof id === 'string' && jobs.delete(id);
    },
    cancelAll(): number {
      const count = jobs.size;
      jobs.clear();
      return count;
    },
    list(): ScheduledJobInfo[] {
      return [...jobs.values()].map(({ id, kind, seconds, runs }) => ({ id, kind, seconds, runs }));
    },
    start(): void {
      if (started) return;
      started = true;
      for (const job of jobs.values()) job.due = now() + job.seconds * 1000;
    },
    nextDelay(): number | null {
      if (!started || running || !jobs.size || ticks >= maxTicks) return null;
      return Math.max(0, Math.min(...[...jobs.values()].map(job => job.due)) - now());
    },
    take(): ScheduleTick | null {
      if (!started || running || ticks >= maxTicks) return null;
      const job = [...jobs.values()].filter(job => job.due <= now()).sort((a, b) => a.due - b.due)[0];
      if (!job) return null;
      running = job.id;
      ticks++;
      job.runs++;
      const final = job.kind === 'after' || (job.maxRuns > 0 && job.runs >= job.maxRuns);
      if (final) jobs.delete(job.id);
      return { id: job.id, final };
    },
    complete(id: string): void {
      if (running !== id) throw error('protocol');
      const job = jobs.get(id);
      if (job) job.due = now() + job.seconds * 1000;
      running = null;
    },
  });
}

export type DeadlineScheduler = ReturnType<typeof createDeadlineScheduler>;

export type CooldownStore = ReturnType<typeof createCooldownStore>;
export type VoteStore = ReturnType<typeof createVoteStore>;
export type RateLimiter = ReturnType<typeof createRateLimiter>;
export type Scheduler = ReturnType<typeof createScheduler>;

const state = Object.freeze({
  createCooldownStore,
  createVoteStore,
  createRateLimiter,
  createScheduler,
  createDeadlineScheduler,
});

export default state;
