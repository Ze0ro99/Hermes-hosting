import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);

test('only reviewed, version-pinned native build scripts are allowed', () => {
  assert.deepEqual(packageJson.allowScripts, {
    'esbuild@0.28.2': true,
    'protobufjs@7.6.6': true,
    'workerd@1.20261207.1': true,
  });
  assert.equal(Object.values(packageJson.allowScripts).some((value) => value === true), true);
  assert.equal(packageJson.allowScripts['@google/genai'], undefined);
});
