import { api } from './api.js';

export async function getAdminSnapshot() {
  const [analytics, shops, subscriptions, users] = await Promise.all([
    api.get('/admin/analytics?days=30'),
    api.get('/admin/shops?limit=50'),
    api.get('/admin/subscriptions?limit=50'),
    api.get('/admin/users')
  ]);
  return { analytics: analytics.data.analytics, shops: shops.data.shops ?? [], subscriptions: subscriptions.data.subscriptions ?? [], users: users.data.users ?? [] };
}

export async function setShopStatus(id, status) {
  const { data } = await api.patch(`/admin/shops/${id}/status`, { status });
  return data.shop;
}

export async function setSubscriptionStatus(id, status) {
  const { data } = await api.patch(`/admin/subscriptions/${id}`, { status });
  return data.subscription;
}
