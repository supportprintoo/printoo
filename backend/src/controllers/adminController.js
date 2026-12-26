import { adminAnalyticsQuerySchema, adminShopListQuerySchema, adminShopStatusSchema, adminSubscriptionListQuerySchema, adminSubscriptionPatchSchema } from '../validators/admin.js';
import { getPlatformAnalytics, listAdminShops, listAdminSubscriptions, listAdminUsers, updateAdminShopStatus, updateAdminSubscription } from '../services/adminService.js';

export function getAdminMe(req, res) {
  res.json({ user: { id: req.user.id, email: req.user.email }, is_platform_admin: true });
}

export async function getAdminAnalytics(req, res) {
  const query = adminAnalyticsQuerySchema.parse(req.query);
  res.json({ analytics: await getPlatformAnalytics(query.days) });
}

export async function getAdminShops(req, res) {
  const query = adminShopListQuerySchema.parse(req.query);
  res.json({ shops: await listAdminShops(query) });
}

export async function patchAdminShopStatus(req, res) {
  const input = adminShopStatusSchema.parse(req.body);
  res.json({ shop: await updateAdminShopStatus(req.params.id, input.status, req.user.id) });
}

export async function getAdminSubscriptions(req, res) {
  const query = adminSubscriptionListQuerySchema.parse(req.query);
  res.json({ subscriptions: await listAdminSubscriptions(query) });
}

export async function patchAdminSubscription(req, res) {
  const input = adminSubscriptionPatchSchema.parse(req.body);
  res.json({ subscription: await updateAdminSubscription(req.params.id, input, req.user.id) });
}

export async function getAdminUsers(req, res) {
  res.json({ users: await listAdminUsers(50) });
}
