import { orderListQuerySchema, orderRevisionSchema, statusUpdateSchema } from '../validators/ownerOrder.js';
import { consumeOwnerDocument, getOwnerOrder, listOwnerOrders, reviseOrder, updateOrderStatus } from '../services/ownerOrderService.js';

export async function listOrders(req, res) {
  const query = orderListQuerySchema.parse(req.query);
  res.json({ orders: await listOwnerOrders(req.shopId, query) });
}

export async function getOrder(req, res) {
  res.json({ order: await getOwnerOrder(req.params.id, req.shopId) });
}

export async function printDocument(req, res) {
  const document = await consumeOwnerDocument(req.params.id, req.shopId, req.params.fileId, req.user.id);
  res.set({
    'Content-Type': document.mimeType,
    'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(document.fileName)}`,
    'Content-Length': document.buffer.length,
    'Cache-Control': 'no-store, private'
  });
  res.send(document.buffer);
}

export async function patchOrderStatus(req, res) {
  const input = statusUpdateSchema.parse({ ...req.body, shop_id: req.shopId });
  res.json({ order: await updateOrderStatus(req.params.id, req.shopId, input.status, input.note, req.user.id) });
}

export async function patchOrder(req, res) {
  const input = orderRevisionSchema.parse({ ...req.body, shop_id: req.shopId });
  res.json({ order: await reviseOrder(req.params.id, req.shopId, input.items, req.user.id) });
}
