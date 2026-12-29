import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, createLocalQueue } from '@sharpichka/sdk/queue';
import { createPlayer } from '@sharpichka/sdk/player';
import { sharpy } from '@sharpichka/sdk';

test('host binds only known add options and propagates results and failures', async () => {
  const signal = new AbortController().signal;
  const requester = { username: 'viewer' };
  const reviewPreference = async () => {};
  const track = { id: 'a' };
  let backend = {
    addTrackByUrlOrQuery(...args) {
      assert.deepEqual(args, ['query', requester, false, undefined, { signal, reviewPreference }]);
      return Promise.resolve(track);
    },
  };
  const queue = createQueue(() => backend);
  assert.equal(await queue.addTrack('query', { requester, signal, reviewPreference, bypass: true }), track);
  backend = {
    async addTrackByUrlOrQuery() {
      throw Error('queue_full');
    },
  };
  await assert.rejects(queue.addTrack('other'), /queue_full/);
});

test('queue commands preserve host policies and receiver', () => {
  const calls = [];
  const backend = Object.fromEntries(
    [
      'skipTrack',
      'removeTrackFromQueue',
      'shuffleQueue',
      'playNow',
      'assertSourceDuplicateAllowed',
      'addExistingTrackToQueue',
    ].map((name) => [
      name,
      function (...args) {
        assert.equal(this, backend);
        calls.push([name, ...args]);
        return false;
      },
    ]),
  );
  const queue = createQueue(() => backend);
  const track = { id: 'a' };
  assert.equal(queue.skipTrack(), false);
  queue.skipTrack({ learn: false });
  queue.removeTrack('a');
  queue.shuffle();
  queue.playNow(track);
  queue.checkDuplicate('q');
  queue.addExistingTrack(track, { order: 'source', skipDuplicateCheck: true });
  assert.deepEqual(calls, [
    ['skipTrack', true, true, true, false, true],
    ['skipTrack', true, true, true, false, false],
    ['removeTrackFromQueue', 'a'],
    ['shuffleQueue'],
    ['playNow', track],
    ['assertSourceDuplicateAllowed', 'q'],
    ['addExistingTrackToQueue', track, undefined, true, 'source'],
  ]);
});

test('local edits notify once, invalid indexes leave the queue untouched', () => {
  let tracks = ['a', 'b', 'c'];
  let changes = 0;
  const queue = createLocalQueue({
    read: () => tracks,
    clear: () => {
      tracks = [];
    },
    notify: () => changes++,
  });
  const before = queue.getTracks();
  queue.moveTrack(0, 2);
  queue.removeTrackAt(1);
  queue.removeTrackAt(-1);
  queue.moveTrack(0.5, 1);
  assert.deepEqual(before, ['a', 'b', 'c']);
  assert.deepEqual(tracks, ['b', 'a']);
  assert.equal(queue.length, 2);
  queue.clear();
  assert.equal(queue.length, 0);
  assert.equal(changes, 3);
});

test('Jam keeps owner, context and durable append and ignores unknown overrides', async () => {
  const options = {
    expectedOwner: { username: 'owner', userId: '42' },
    expectedYoutubeId: 'id',
    resolvedCandidate: { id: 'song' },
    assertContext() {},
    requireDurableAppend: true,
  };
  const queue = createQueue(() => ({
    async addTrackByUrlOrQuery(...args) {
      assert.deepEqual(args, ['url', undefined, false, undefined, options]);
    },
  }));
  await queue.addTrack('url', { ...options, skipDuplicateCheck: true, bypass: true });
});

test('chat requests preserve order and requester', async () => {
  const requester = { username: 'viewer' };
  const order = { source: 'chat', free: true };
  const queue = createQueue(() => ({
    async addTrackByUrlOrQuery(...args) {
      assert.deepEqual(args, ['song', requester, false, order]);
    },
  }));
  await queue.addTrack('song', { requester, order });
});

test('player controls preserve current backend, acknowledgement and force semantics', () => {
  const calls = [];
  let backend = { previousTrack(force) { calls.push(force); return true; }, play() { calls.push('play'); } };
  const player = createPlayer(() => backend);
  assert.equal(player.previous({ force: true }), true);
  player.play();
  backend = { previousTrack(force) { calls.push(force); return false; } };
  assert.equal(player.previous(), false);
  assert.deepEqual(calls, [true, 'play', false]);
});

test('browser and explicit queue/player entries expose factories without a bound host', () => {
  assert.equal(sharpy.queue.create, createQueue);
  assert.equal(sharpy.player.create, createPlayer);
  assert.equal(sharpy.queue.addTrack, undefined);
  assert.equal(sharpy.player.play, undefined);
  assert.equal(Object.isFrozen(sharpy.queue), true);
});

