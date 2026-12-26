import test from 'node:test';
import assert from 'node:assert/strict';
import { runCleanupBatch } from '../src/jobs/cleanupWorker.js';

test('cleanup worker skips safely when Supabase is not configured', async () => {
  assert.deepEqual(await runCleanupBatch(10), { skipped: true, processed: 0, deleted: 0, failed: 0 });
});
