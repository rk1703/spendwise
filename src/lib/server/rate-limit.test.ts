import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from './rate-limit';

test('blocks past the limit, per user, and recovers after the window', () => {
  const allow = createRateLimiter(2, 1000);
  assert.equal(allow('a', 0), true);
  assert.equal(allow('a', 100), true);
  assert.equal(allow('a', 200), false);
  assert.equal(allow('b', 200), true);
  assert.equal(allow('a', 1001), true);
  assert.equal(allow('a', 1002), false);
});
