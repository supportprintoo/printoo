import test from 'node:test';
import assert from 'node:assert/strict';
import { runCleanupBatch } from '../src/jobs/cleanupWorker.js';

function createFakeClient({ storageEntries = [], removeError = null } = {}) {
  const updates = [];
  const audits = [];
  return {
    updates,
    audits,
    rpc: async () => ({ data: [{ id: 'file-1', shop_id: 'shop-1', storage_path: 'shop-1/order-1/document.pdf', deletion_attempts: 1 }], error: null }),
    storage: { from: () => ({ remove: async () => ({ error: removeError }), list: async () => ({ data: storageEntries, error: null }) }) },
    from: (table) => ({ update: (values) => ({ eq: async () => { updates.push({ table, values }); return { error: null }; } }), insert: async (values) => { if (table === 'audit_logs') audits.push(values); return { error: null }; } })
  };
}

test('cleanup worker deletes, verifies and audits expired storage objects', async () => {
  const fake = createFakeClient();
  assert.deepEqual(await runCleanupBatch(10, fake), { skipped: false, processed: 1, deleted: 1, failed: 0 });
  assert.equal(fake.updates[0].table, 'order_files');
  assert.equal(fake.updates[0].values.last_deletion_error, null);
  assert.equal(fake.audits[0].action, 'document.deleted');
});

test('cleanup worker releases a failed claim for retry', async () => {
  const fake = createFakeClient({ removeError: new Error('storage unavailable') });
  assert.deepEqual(await runCleanupBatch(10, fake), { skipped: false, processed: 1, deleted: 0, failed: 1 });
  assert.equal(fake.updates[0].values.deletion_claimed_at, null);
  assert.match(fake.updates[0].values.last_deletion_error, /storage unavailable/);
});
