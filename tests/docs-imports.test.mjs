import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

test('developer documentation imports only published SDK subpaths', async () => {
  const root = new URL('../', import.meta.url);
  const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  const documents = ['README.md'];
  for (const directory of ['docs/wiki/en/', 'docs/wiki/ru/', 'examples/']) {
    for (const entry of await readdir(new URL(directory, root), { withFileTypes: true })) {
      if (entry.isFile() && /\.(?:md|ts|mjs)$/.test(entry.name)) documents.push(directory + entry.name);
    }
  }
  for (const document of documents) {
    const source = await readFile(new URL(document, root), 'utf8');
    for (const [, module] of source.matchAll(/(?:from\s+|import\s*)['"]@sharpichka\/sdk\/([^'"\s]+)['"]/g)) {
      assert(Object.hasOwn(pkg.exports, './' + module), document + ': unknown SDK export ' + module);
    }
  }
});
