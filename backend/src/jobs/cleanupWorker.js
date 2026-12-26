import cron from 'node-cron';
import { supabaseAdmin } from '../config/supabase.js';
import { DOCUMENT_BUCKET } from '../config/upload.js';

async function verifyRemoved(client, storagePath) {
  const parts = storagePath.split('/');
  const fileName = parts.pop();
  const parent = parts.join('/');
  const { data, error } = await client.storage.from(DOCUMENT_BUCKET).list(parent, { search: fileName, limit: 1 });
  if (error) throw error;
  if ((data ?? []).some((entry) => entry.name === fileName)) throw new Error('Storage object still exists after deletion.');
}

export async function runCleanupBatch(batchSize = 50, client = supabaseAdmin) {
  if (!client) return { skipped: true, processed: 0, deleted: 0, failed: 0 };
  const { data: files, error } = await client.rpc('claim_expired_order_files', { batch_size: batchSize });
  if (error) throw error;
  let deleted = 0;
  let failed = 0;
  for (const file of files ?? []) {
    try {
      const { error: removeError } = await client.storage.from(DOCUMENT_BUCKET).remove([file.storage_path]);
      if (removeError) throw removeError;
      await verifyRemoved(client, file.storage_path);
      const { error: updateError } = await client.from('order_files').update({ deleted_at: new Date().toISOString(), deletion_claimed_at: null, last_deletion_error: null }).eq('id', file.id);
      if (updateError) throw updateError;
      await client.from('audit_logs').insert({ shop_id: file.shop_id, action: 'document.deleted', entity_type: 'order_file', entity_id: file.id, metadata: { storage_path: file.storage_path, deletion_attempts: file.deletion_attempts } });
      deleted += 1;
    } catch (cleanupError) {
      failed += 1;
      await client.from('order_files').update({ deletion_claimed_at: null, last_deletion_error: String(cleanupError.message || cleanupError).slice(0, 500) }).eq('id', file.id);
      console.error('PrintEase cleanup failed', { orderFileId: file.id, error: cleanupError.message });
    }
  }
  return { skipped: false, processed: (files ?? []).length, deleted, failed };
}

export function startCleanupWorker(cronExpression = '* * * * *') {
  const task = cron.schedule(cronExpression, () => {
    runCleanupBatch().catch((error) => console.error('PrintEase cleanup batch failed', error));
  });
  return task;
}
