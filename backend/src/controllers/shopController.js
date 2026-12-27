import { createShopSchema, updateShopSchema } from '../validators/shop.js';
import { createShopForUser, getPublicShopBySlug, getShopsForUser, updateShopForUser } from '../services/shopService.js';

export async function createShop(req, res) {
  const input = createShopSchema.parse({ ...req.body, email: req.user.email || req.body.email || '' });
  const shop = await createShopForUser(input, req.user.id);
  res.status(201).json({ shop });
}

export async function updateShop(req, res) {
  const input = updateShopSchema.parse({ ...req.body, shop_id: req.shopId, email: req.user.email || '' });
  const shop = await updateShopForUser(input, req.shopId);
  res.json({ shop });
}

export async function listMyShops(req, res) {
  res.json({ memberships: await getShopsForUser(req.user.id) });
}

export async function getPublicShop(req, res) {
  res.json({ shop: await getPublicShopBySlug(req.params.slug) });
}
