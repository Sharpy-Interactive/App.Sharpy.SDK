import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

test('canonical source inventory includes every SDK source with its exact digest', async () => {
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('SOURCE.json', root), 'utf8'));
  const actual = {};
  async function visit(directory) {
    for (const entry of await readdir(new URL(directory, root), { withFileTypes: true })) {
      const path = directory + entry.name;
      assert(!entry.isSymbolicLink(), 'Source may not be a symlink');
      if (entry.isDirectory()) await visit(path + '/');
      else {
        assert(entry.isFile());
        actual[path] = createHash('sha256').update(await readFile(new URL(path, root))).digest('hex');
      }
    }
  }
  await visit('src/');
  assert.deepEqual(actual, manifest.files);
});
