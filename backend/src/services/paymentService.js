import crypto from 'node:crypto';
import { env, hasRazorpayConfig } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/http.js';
import { verifyHmacSignature } from '../utils/paymentCrypto.js';
import { hashTrackingToken } from '../utils/tokens.js';

function requireDatabase() {
  if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
}

function requireRazorpay() {
  if (!hasRazorpayConfig) throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payments are not configured for this deployment.');
}

function amountInPaise(amount) {
  return Math.round(Number(amount) * 100);
}

function providerError(message, details) {
  return new AppError(502, 'RAZORPAY_API_ERROR', message, details);
}

async function razorpayRequest(path, options = {}) {
  const response = await fetch(`${env.RAZORPAY_API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {})
    }
  });
  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!response.ok) throw providerError(body?.error?.description || 'The payment provider rejected the request.', { status: response.status });
  return body;
}

async function findOrderByToken(token) {
  requireDatabase();
  if (!token || token.length < 32) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, shop_id, order_number, customer_name, customer_mobile, customer_email, payment_method, payment_status, locked_total')
    .eq('tracking_token_hash', hashTrackingToken(token))
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return data;
}

function assertOnlineOrder(order) {
  if (order.payment_method !== 'online') throw new AppError(422, 'PAYMENT_METHOD_INVALID', 'This order is configured for payment at the shop.');
  if (order.payment_status === 'paid') throw new AppError(409, 'ORDER_ALREADY_PAID', 'This order has already been paid.');
  if (Number(order.locked_total) <= 0) throw new AppError(422, 'PAYMENT_AMOUNT_INVALID', 'This order has no payable amount.');
}

export async function createRazorpayOrder(token) {
  requireRazorpay();
  const order = await findOrderByToken(token);
  assertOnlineOrder(order);

  const providerOrder = await razorpayRequest('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: amountInPaise(order.locked_total),
      currency: 'INR',
      receipt: `${order.order_number}-${crypto.randomUUID().slice(0, 8)}`,
      notes: { printease_order_id: order.id }
    })
  });

  const { error } = await supabaseAdmin.from('payments').insert({
    order_id: order.id,
    shop_id: order.shop_id,
    provider: 'razorpay',
    provider_order_id: providerOrder.id,
    amount: order.locked_total,
    status: 'pending',
    idempotency_key: `razorpay:${providerOrder.id}`,
    raw_event: { type: 'order.created', provider_order_id: providerOrder.id }
  });
  if (error) throw error;

  return {
    key_id: env.RAZORPAY_KEY_ID,
    razorpay_order_id: providerOrder.id,
    amount: providerOrder.amount,
    currency: providerOrder.currency,
    order_number: order.order_number,
    customer_name: order.customer_name,
    customer_mobile: order.customer_mobile,
    customer_email: order.customer_email
  };
}

export async function createUpiIntent(token) {
  const order = await findOrderByToken(token);
  assertOnlineOrder(order);

  const { data: paymentDetails, error: detailsError } = await supabaseAdmin
    .from('shop_payment_details')
    .select('upi_id')
    .eq('shop_id', order.shop_id)
    .maybeSingle();
  if (detailsError) throw detailsError;
  if (!paymentDetails?.upi_id) throw new AppError(422, 'UPI_NOT_CONFIGURED', 'This shop has not configured a UPI ID yet.');

  const { data: shop, error: shopError } = await supabaseAdmin.from('shops').select('name').eq('id', order.shop_id).maybeSingle();
  if (shopError) throw shopError;
  const amount = Number(order.locked_total).toFixed(2);
  const upiUrl = new URL('upi://pay');
  upiUrl.searchParams.set('pa', paymentDetails.upi_id);
  upiUrl.searchParams.set('pn', shop?.name || 'Printoo shop');
  upiUrl.searchParams.set('am', amount);
  upiUrl.searchParams.set('cu', 'INR');
  upiUrl.searchParams.set('tn', `Printoo ${order.order_number}`);

  const { error: paymentError } = await supabaseAdmin.from('payments').upsert({
    order_id: order.id,
    shop_id: order.shop_id,
    provider: 'upi',
    provider_order_id: order.order_number,
    amount: order.locked_total,
    status: 'pending',
    idempotency_key: `upi:${order.id}`,
    raw_event: { type: 'upi_intent_opened', upi_id: paymentDetails.upi_id }
  }, { onConflict: 'idempotency_key' });
  if (paymentError) throw paymentError;

  return { upi_url: upiUrl.toString(), upi_id: paymentDetails.upi_id, amount: order.locked_total, order_number: order.order_number };
}

function verifyCheckoutSignature(orderId, paymentId, signature) {
  return verifyHmacSignature(`${orderId}|${paymentId}`, env.RAZORPAY_KEY_SECRET, signature);
}

export async function verifyCheckoutPayment(token, input) {
  requireRazorpay();
  const order = await findOrderByToken(token);
  if (order.payment_method !== 'online') throw new AppError(422, 'PAYMENT_METHOD_INVALID', 'This order is configured for payment at the shop.');
  if (order.payment_status === 'paid') return { status: 'paid', order_number: order.order_number };
  assertOnlineOrder(order);
  if (!verifyCheckoutSignature(input.razorpay_order_id, input.razorpay_payment_id, input.razorpay_signature)) {
    throw new AppError(400, 'INVALID_PAYMENT_SIGNATURE', 'The payment signature could not be verified.');
  }

  const { data: payment, error: paymentError } = await supabaseAdmin.from('payments')
    .select('*')
    .eq('order_id', order.id)
    .eq('provider', 'razorpay')
    .eq('provider_order_id', input.razorpay_order_id)
    .maybeSingle();
  if (paymentError) throw paymentError;
  if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'The payment attempt was not found.');

  const providerPayment = await razorpayRequest(`/v1/payments/${encodeURIComponent(input.razorpay_payment_id)}`);
  if (providerPayment.order_id !== input.razorpay_order_id || Number(providerPayment.amount) !== amountInPaise(order.locked_total)) {
    throw new AppError(400, 'PAYMENT_DETAILS_MISMATCH', 'The payment details do not match this order.');
  }

  if (providerPayment.status !== 'captured') {
    await supabaseAdmin.from('payments').update({ provider_payment_id: input.razorpay_payment_id, status: 'pending', raw_event: providerPayment, updated_at: new Date().toISOString() }).eq('id', payment.id);
    return { status: 'pending', order_number: order.order_number };
  }

  await markPaymentPaid(order, payment.id, input.razorpay_payment_id, providerPayment);
  return { status: 'paid', order_number: order.order_number };
}

async function markPaymentPaid(order, paymentId, providerPaymentId, rawEvent) {
  const paidAt = new Date().toISOString();
  const { error: paymentError } = await supabaseAdmin.from('payments').update({ provider_payment_id: providerPaymentId, status: 'paid', raw_event: rawEvent, paid_at: paidAt, updated_at: paidAt }).eq('id', paymentId).eq('order_id', order.id);
  if (paymentError) throw paymentError;
  const { error: orderError } = await supabaseAdmin.from('orders').update({ payment_status: 'paid', updated_at: paidAt }).eq('id', order.id).eq('payment_status', 'pending');
  if (orderError) throw orderError;
}

export function verifyWebhookSignature(rawBody, signature) {
  requireRazorpay();
  return verifyHmacSignature(Buffer.isBuffer(rawBody) ? rawBody : String(rawBody), env.RAZORPAY_WEBHOOK_SECRET, signature);
}

export async function processRazorpayWebhook(rawBody, signature, eventId) {
  requireRazorpay();
  if (!verifyWebhookSignature(rawBody, signature)) throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'The payment webhook signature could not be verified.');

  let payload;
  try { payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody); } catch { throw new AppError(400, 'INVALID_WEBHOOK_PAYLOAD', 'The payment webhook payload is invalid.'); }
  const durableEventId = eventId || crypto.createHash('sha256').update(rawBody).digest('hex');
  const eventType = payload.event || 'unknown';
  let { data: event, error: eventError } = await supabaseAdmin.from('payment_webhook_events').insert({ provider: 'razorpay', event_id: durableEventId, event_type: eventType, payload, signature }).select('id, processed_at, processing_error').maybeSingle();
  if (eventError?.code === '23505') {
    const existing = await supabaseAdmin.from('payment_webhook_events').select('id, processed_at, processing_error').eq('event_id', durableEventId).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data?.processed_at) return { duplicate: true, processed: true };
    event = existing.data;
    eventError = null;
  }
  if (eventError) throw eventError;
  if (!event) throw new AppError(500, 'WEBHOOK_EVENT_RECORD_FAILED', 'The webhook event could not be recorded.');

  try {
    await applyWebhookEvent(payload);
    await supabaseAdmin.from('payment_webhook_events').update({ processed_at: new Date().toISOString(), processing_error: null }).eq('id', event.id);
    return { duplicate: false, processed: true };
  } catch (error) {
    await supabaseAdmin.from('payment_webhook_events').update({ processing_error: error.message }).eq('id', event.id);
    throw error;
  }
}

async function applyWebhookEvent(payload) {
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;
  if (payload.event === 'payment.captured' || payload.event === 'payment.failed') {
    if (!paymentEntity?.order_id) return;
    const { data: payment, error } = await supabaseAdmin.from('payments').select('id, order_id, amount').eq('provider', 'razorpay').eq('provider_order_id', paymentEntity.order_id).maybeSingle();
    if (error) throw error;
    if (!payment) return;
    if (payload.event === 'payment.captured' && Number(paymentEntity.amount) !== amountInPaise(payment.amount)) throw new AppError(400, 'PAYMENT_DETAILS_MISMATCH', 'The webhook amount does not match the order.');
    const status = payload.event === 'payment.captured' ? 'paid' : 'failed';
    const { data: order, error: orderError } = await supabaseAdmin.from('orders').select('id, payment_status').eq('id', payment.order_id).single();
    if (orderError) throw orderError;
    if (status === 'paid') await markPaymentPaid(order, payment.id, paymentEntity.id, paymentEntity);
    else {
      await supabaseAdmin.from('payments').update({ provider_payment_id: paymentEntity.id, status, raw_event: paymentEntity, updated_at: new Date().toISOString() }).eq('id', payment.id);
      if (order.payment_status !== 'paid') await supabaseAdmin.from('orders').update({ payment_status: 'failed', updated_at: new Date().toISOString() }).eq('id', order.id);
    }
  } else if (payload.event === 'refund.processed' && refundEntity?.payment_id) {
    const { data: payment, error } = await supabaseAdmin.from('payments').select('id, order_id').eq('provider', 'razorpay').eq('provider_payment_id', refundEntity.payment_id).maybeSingle();
    if (error) throw error;
    if (!payment) return;
    await supabaseAdmin.from('payments').update({ status: 'refunded', raw_event: refundEntity, updated_at: new Date().toISOString() }).eq('id', payment.id);
    await supabaseAdmin.from('orders').update({ payment_status: 'refunded', updated_at: new Date().toISOString() }).eq('id', payment.order_id);
  }
}

export async function markCounterPayment(orderId, shopId, actorUserId) {
  requireDatabase();
  const { data: order, error } = await supabaseAdmin.from('orders').select('id, shop_id, order_number, payment_method, payment_status, locked_total').eq('id', orderId).eq('shop_id', shopId).maybeSingle();
  if (error) throw error;
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (order.payment_method !== 'counter') throw new AppError(422, 'PAYMENT_METHOD_INVALID', 'This order is configured for online payment.');
  if (order.payment_status === 'paid') return { order_number: order.order_number, payment_status: 'paid' };

  const now = new Date().toISOString();
  const { error: paymentError } = await supabaseAdmin.from('payments').upsert({ order_id: order.id, shop_id: shopId, provider: 'counter', amount: order.locked_total, status: 'paid', idempotency_key: `counter:${order.id}`, paid_at: now, updated_at: now, raw_event: { marked_by: actorUserId, type: 'counter_payment_received' } }, { onConflict: 'idempotency_key' });
  if (paymentError) throw paymentError;
  const { error: orderError } = await supabaseAdmin.from('orders').update({ payment_status: 'paid', updated_at: now }).eq('id', order.id).eq('payment_status', 'pending');
  if (orderError) throw orderError;
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'payment.counter_received', entity_type: 'order', entity_id: order.id, metadata: { amount: order.locked_total } });
  if (auditError) throw auditError;
  return { order_number: order.order_number, payment_status: 'paid' };
}

export async function markUpiPayment(orderId, shopId, actorUserId) {
  requireDatabase();
  const { data: order, error } = await supabaseAdmin.from('orders').select('id, shop_id, order_number, payment_method, payment_status, locked_total').eq('id', orderId).eq('shop_id', shopId).maybeSingle();
  if (error) throw error;
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (order.payment_method !== 'online') throw new AppError(422, 'PAYMENT_METHOD_INVALID', 'This order is configured for payment at the shop.');
  if (order.payment_status === 'paid') return { order_number: order.order_number, payment_status: 'paid' };

  const now = new Date().toISOString();
  const { error: paymentError } = await supabaseAdmin.from('payments').upsert({
    order_id: order.id,
    shop_id: shopId,
    provider: 'upi',
    provider_order_id: order.order_number,
    amount: order.locked_total,
    status: 'paid',
    idempotency_key: `upi:${order.id}`,
    paid_at: now,
    updated_at: now,
    raw_event: { marked_by: actorUserId, type: 'upi_payment_received' }
  }, { onConflict: 'idempotency_key' });
  if (paymentError) throw paymentError;
  const { error: orderError } = await supabaseAdmin.from('orders').update({ payment_status: 'paid', updated_at: now }).eq('id', order.id).eq('payment_status', 'pending');
  if (orderError) throw orderError;
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'payment.upi_received', entity_type: 'order', entity_id: order.id, metadata: { amount: order.locked_total } });
  if (auditError) throw auditError;
  return { order_number: order.order_number, payment_status: 'paid' };
}
