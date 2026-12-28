import { orderItemsSchema, quoteSchema, createOrderFieldsSchema } from '../validators/order.js';
import { addOrderDocumentsByToken, createOrder, deleteOrderDocumentsByToken, getOrderStatusByToken, quoteOrder } from '../services/orderService.js';

export async function createOrderQuote(req, res) {
  const input = quoteSchema.parse(req.body);
  res.json(await quoteOrder(req.params.slug, input.items));
}

export async function submitOrder(req, res) {
  const input = createOrderFieldsSchema.parse(req.body);
  const result = await createOrder(input, req.files);
  res.status(201).json(result);
}

export async function addOrderDocuments(req, res) {
  const items = orderItemsSchema.parse(JSON.parse(req.body.items || '[]'));
  res.status(201).json(await addOrderDocumentsByToken(req.params.token, items, req.files));
}

export async function getOrderStatus(req, res) {
  res.json({ order: await getOrderStatusByToken(req.params.token) });
}

export async function deleteOrderDocuments(req, res) {
  res.json(await deleteOrderDocumentsByToken(req.params.token));
}
