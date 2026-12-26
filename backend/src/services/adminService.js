import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/http.js';

function requireDatabase() {
  if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
}

function escapeLike(value) {
  return value.replace(/[,%()]/g, ' ').trim();
}

export async function getPlatformAnalytics(days) {
  requireDatabase();
  const start = new Date(Date.now() - days * 86_400_000).toISOString();
  const [{ count: totalShops, error: totalShopsError }, { count: activeShops, error: activeShopsError }, { count: pendingShops, error: pendingShopsError }, { count: suspendedShops, error: suspendedShopsError }, ordersResult, subscriptionsResult] = await Promise.all([
    supabaseAdmin.from('shops').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('shops').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabaseAdmin.from('shops').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabaseAdmin.from('shops').select('id', { count: 'exact', head: true }).eq('status', 'suspended'),
    supabaseAdmin.from('orders').select('status, payment_status, locked_total, created_at').gte('created_at', start).order('created_at', { ascending: false }).limit(10_000),
    supabaseAdmin.from('subscriptions').select('status')
  ]);
  if (totalShopsError || activeShopsError || pendingShopsError || suspendedShopsError) throw totalShopsError || activeShopsError || pendingShopsError || suspendedShopsError;
  if (ordersResult.error) throw ordersResult.error;
  if (subscriptionsResult.error) throw subscriptionsResult.error;

  const orders = ordersResult.data ?? [];
  const paidRevenue = orders.filter((order) => order.payment_status === 'paid').reduce((sum, order) => sum + Number(order.locked_total ?? 0), 0);
  const statusCounts = Object.fromEntries(['new', 'accepted', 'printing', 'ready', 'completed', 'cancelled'].map((status) => [status, orders.filter((order) => order.status === status).length]));
  const paymentCounts = Object.fromEntries(['pending', 'paid', 'failed', 'refunded'].map((status) => [status, orders.filter((order) => order.payment_status === status).length]));
  const subscriptionCounts = Object.fromEntries([...new Set((subscriptionsResult.data ?? []).map((subscription) => subscription.status))].map((status) => [status, (subscriptionsResult.data ?? []).filter((subscription) => subscription.status === status).length]));

  return { window_days: days, from: start, shops: { total: totalShops ?? 0, active: activeShops ?? 0, pending: pendingShops ?? 0, suspended: suspendedShops ?? 0 }, orders: { total: orders.length, paid_revenue: paidRevenue, status_counts: statusCounts, payment_counts: paymentCounts }, subscriptions: subscriptionCounts };
}

export async function listAdminShops(query) {
  requireDatabase();
  let request = supabaseAdmin.from('shops').select('id, slug, name, status, address, phone, email, created_at, updated_at, orders(count)').order('created_at', { ascending: false }).limit(query.limit);
  if (query.status) request = request.eq('status', query.status);
  if (query.search) {
    const term = escapeLike(query.search);
    if (term) request = request.or(`name.ilike.%${term}%,slug.ilike.%${term}%,email.ilike.%${term}%`);
  }
  const { data, error } = await request;
  if (error) throw error;
  return (data ?? []).map((shop) => ({ ...shop, order_count: shop.orders?.[0]?.count ?? 0, orders: undefined }));
}

export async function updateAdminShopStatus(shopId, status, actorUserId) {
  requireDatabase();
  const { data: shop, error } = await supabaseAdmin.from('shops').update({ status, updated_at: new Date().toISOString() }).eq('id', shopId).select('id, slug, name, status, updated_at').maybeSingle();
  if (error) throw error;
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'admin.shop_status_changed', entity_type: 'shop', entity_id: shopId, metadata: { status } });
  if (auditError) throw auditError;
  return shop;
}

export async function listAdminSubscriptions(query) {
  requireDatabase();
  let request = supabaseAdmin.from('subscriptions').select('id, shop_id, provider, provider_subscription_id, plan_key, status, current_period_start, current_period_end, created_at, updated_at, shops (name, slug)').order('created_at', { ascending: false }).limit(query.limit);
  if (query.status) request = request.eq('status', query.status);
  const { data, error } = await request;
  if (error) throw error;
  return data ?? [];
}

export async function updateAdminSubscription(subscriptionId, input, actorUserId) {
  requireDatabase();
  const updates = { ...input, updated_at: new Date().toISOString() };
  const { data: subscription, error } = await supabaseAdmin.from('subscriptions').update(updates).eq('id', subscriptionId).select('id, shop_id, provider, provider_subscription_id, plan_key, status, current_period_start, current_period_end, updated_at').maybeSingle();
  if (error) throw error;
  if (!subscription) throw new AppError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found.');
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: subscription.shop_id, actor_user_id: actorUserId, action: 'admin.subscription_updated', entity_type: 'subscription', entity_id: subscription.id, metadata: input });
  if (auditError) throw auditError;
  return subscription;
}

export async function listAdminUsers(limit = 50) {
  requireDatabase();
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: limit });
  if (error) throw error;
  const users = data?.users ?? [];
  const ids = users.map((user) => user.id);
  const { data: memberships, error: membershipError } = ids.length ? await supabaseAdmin.from('shop_users').select('user_id, shop_id, role, shops (name, slug)').in('user_id', ids) : { data: [], error: null };
  if (membershipError) throw membershipError;
  const membershipMap = new Map();
  for (const membership of memberships ?? []) membershipMap.set(membership.user_id, [...(membershipMap.get(membership.user_id) ?? []), membership]);
  const { data: admins, error: adminError } = ids.length ? await supabaseAdmin.from('platform_admins').select('user_id').in('user_id', ids) : { data: [], error: null };
  if (adminError) throw adminError;
  const adminIds = new Set((admins ?? []).map((admin) => admin.user_id));
  return users.map((user) => ({ id: user.id, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at, confirmed: Boolean(user.email_confirmed_at), is_platform_admin: adminIds.has(user.id), memberships: membershipMap.get(user.id) ?? [] }));
}
