import { createUpiIntent, markCounterPayment, markUpiPayment } from '../services/paymentService.js';

export async function createCustomerUpiIntent(req, res) {
  res.status(201).json({ payment: await createUpiIntent(req.params.token) });
}

export async function markCounterOrderPaid(req, res) {
  res.json({ payment: await markCounterPayment(req.params.id, req.shopId, req.user.id) });
}

export async function markUpiOrderPaid(req, res) {
  res.json({ payment: await markUpiPayment(req.params.id, req.shopId, req.user.id) });
}
