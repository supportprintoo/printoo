import { checkoutPaymentSchema } from '../validators/payment.js';
import { createRazorpayOrder, createUpiIntent, markCounterPayment, markUpiPayment, processRazorpayWebhook, verifyCheckoutPayment } from '../services/paymentService.js';

export async function createCustomerPayment(req, res) {
  res.status(201).json({ payment: await createRazorpayOrder(req.params.token) });
}

export async function verifyCustomerPayment(req, res) {
  const input = checkoutPaymentSchema.parse(req.body);
  res.json({ payment: await verifyCheckoutPayment(req.params.token, input) });
}

export async function createCustomerUpiIntent(req, res) {
  res.status(201).json({ payment: await createUpiIntent(req.params.token) });
}

export async function receiveRazorpayWebhook(req, res) {
  const signature = req.get('x-razorpay-signature');
  const eventId = req.get('x-razorpay-event-id') || undefined;
  res.json(await processRazorpayWebhook(req.body, signature, eventId));
}

export async function markCounterOrderPaid(req, res) {
  res.json({ payment: await markCounterPayment(req.params.id, req.shopId, req.user.id) });
}

export async function markUpiOrderPaid(req, res) {
  res.json({ payment: await markUpiPayment(req.params.id, req.shopId, req.user.id) });
}
