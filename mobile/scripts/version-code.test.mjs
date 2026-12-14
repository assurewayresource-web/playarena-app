import assert from 'node:assert/strict';
import { test } from 'node:test';

import versionCode from './version-code.js';

test('build number follows the version', () => {
  assert.equal(versionCode('1.0.0'), 10000);
  assert.equal(versionCode('1.4.2'), 10402);
  assert.ok(versionCode('1.1.0') > versionCode('1.0.99'));
  assert.ok(versionCode('2.0.0') > versionCode('1.99.99'));
});

test('rejects versions that would collide or are malformed', () => {
  for (const bad of ['1.0', '1.0.100', '1.100.0', 'v1.0.0', '1.0.0-beta']) assert.throws(() => versionCode(bad), bad);
});
