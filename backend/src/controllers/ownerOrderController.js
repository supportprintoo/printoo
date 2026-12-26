import { orderListQuerySchema, orderRevisionSchema, statusUpdateSchema } from '../validators/ownerOrder.js';
import { getOwnerOrder, listOwnerOrders, reviseOrder, updateOrderStatus } from '../services/ownerOrderService.js';

export async function listOrders(req, res) {
  const query = orderListQuerySchema.parse(req.query);
  res.json({ orders: await listOwnerOrders(req.shopId, query) });
}

export async function getOrder(req, res) {
  res.json({ order: await getOwnerOrder(req.params.id, req.shopId) });
}

export async function patchOrderStatus(req, res) {
  const input = statusUpdateSchema.parse({ ...req.body, shop_id: req.shopId });
  res.json({ order: await updateOrderStatus(req.params.id, req.shopId, input.status, input.note, req.user.id) });
}

export async function patchOrder(req, res) {
  const input = orderRevisionSchema.parse({ ...req.body, shop_id: req.shopId });
  res.json({ order: await reviseOrder(req.params.id, req.shopId, input.items, req.user.id) });
}
