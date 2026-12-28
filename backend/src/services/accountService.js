import { supabaseAdmin, supabaseStorage } from '../config/supabase.js';
import { DOCUMENT_BUCKET } from '../config/upload.js';
import { AppError } from '../utils/http.js';

function requireAccountDeletionDependencies() {
  if (!supabaseAdmin || !supabaseStorage) throw new AppError(503, 'ACCOUNT_DELETION_UNAVAILABLE', 'Account deletion is not configured for this deployment.');
}

async function deleteByIds(table, column, ids) {
  if (!ids.length) return;
  const { error } = await supabaseAdmin.from(table).delete().in(column, ids);
  if (error) throw error;
}

export async function permanentlyDeleteAccount(userId) {
  requireAccountDeletionDependencies();
  const { data: memberships, error: membershipError } = await supabaseAdmin.from('shop_users').select('shop_id, role').eq('user_id', userId);
  if (membershipError) throw membershipError;
  const ownedShopIds = (memberships ?? []).filter((membership) => membership.role === 'owner').map((membership) => membership.shop_id);

  if (ownedShopIds.length) {
    const { data: files, error: filesError } = await supabaseAdmin.from('order_files').select('storage_path, order_id').in('shop_id', ownedShopIds);
    if (filesError) throw filesError;
    const { data: paymentDetails, error: paymentDetailsError } = await supabaseAdmin.from('shop_payment_details').select('qr_storage_path').in('shop_id', ownedShopIds);
    if (paymentDetailsError) throw paymentDetailsError;
    const storagePaths = [
      ...(files ?? []).map((file) => file.storage_path),
      ...(paymentDetails ?? []).map((details) => details.qr_storage_path)
    ].filter(Boolean);
    if (storagePaths.length) {
      const { error: storageError } = await supabaseStorage.storage.from(DOCUMENT_BUCKET).remove(storagePaths);
      if (storageError) throw new AppError(502, 'ACCOUNT_DOCUMENT_DELETE_FAILED', 'Uploaded documents could not be removed. Account deletion was stopped.');
    }

    const orderIds = [...new Set((files ?? []).map((file) => file.order_id).filter(Boolean))];
    await deleteByIds('order_items', 'order_id', orderIds);
    await deleteByIds('payments', 'shop_id', ownedShopIds);
    await deleteByIds('order_status_history', 'shop_id', ownedShopIds);
    await deleteByIds('order_files', 'shop_id', ownedShopIds);
    await deleteByIds('orders', 'shop_id', ownedShopIds);
    for (const table of ['shop_payment_details', 'shop_pricing', 'shop_services', 'shop_settings', 'subscriptions', 'audit_logs', 'shop_users']) await deleteByIds(table, 'shop_id', ownedShopIds);
    await deleteByIds('shops', 'id', ownedShopIds);
  }

  await deleteByIds('platform_admins', 'user_id', [userId]);
  await supabaseAdmin.from('audit_logs').delete().eq('actor_user_id', userId);

  // Remove staff memberships in shops owned by someone else, but never delete those shops.
  const otherMemberships = (memberships ?? []).filter((membership) => !ownedShopIds.includes(membership.shop_id)).map((membership) => membership.shop_id);
  if (otherMemberships.length) {
    const { error } = await supabaseAdmin.from('shop_users').delete().eq('user_id', userId).in('shop_id', otherMemberships);
    if (error) throw error;
  }

  const { error: authError } = await supabaseStorage.auth.admin.deleteUser(userId);
  if (authError) throw new AppError(502, 'AUTH_ACCOUNT_DELETE_FAILED', 'Shop data was removed, but the login account could not be deleted. Contact support to finish this request.');
  return { deleted_shops: ownedShopIds.length };
}
