import test from 'node:test';
import assert from 'node:assert/strict';
import { predict, DOMAINS } from '../public/js/gen/patterns.js';

import { sweep } from './shared/patterns.js';
sweep(1, 6);

test('count rules with a rival reading are rejected', () => {
  const d = DOMAINS.count;
  // "Each row totals 10" would give 5 where "first minus second" gives 1.
  assert.ok(predict([[5, 4, 1], [5, 1, 4], [3, 2, 1]], d).length > 1);
  assert.deepEqual(predict([[5, 2, 3], [4, 3, 1], [5, 1, 4]], d), [4]);
  // "One fewer than the first" would give 2 where "first minus second" gives 1.
  assert.ok(predict([[3, 1, 2], [4, 1, 3], [3, 2, 1]], d).length > 1);
});
