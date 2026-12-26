import { createShopSchema } from '../validators/shop.js';
import { createShopForUser, getPublicShopBySlug, getShopsForUser } from '../services/shopService.js';

export async function createShop(req, res) {
  const input = createShopSchema.parse(req.body);
  const shop = await createShopForUser(input, req.user.id);
  res.status(201).json({ shop });
}

export async function listMyShops(req, res) {
  res.json({ memberships: await getShopsForUser(req.user.id) });
}

export async function getPublicShop(req, res) {
  res.json({ shop: await getPublicShopBySlug(req.params.slug) });
}
