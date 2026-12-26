import { z } from 'zod';

export const checkoutPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(5).max(100),
  razorpay_payment_id: z.string().trim().min(5).max(100),
  razorpay_signature: z.string().trim().regex(/^[a-f0-9]{64}$/i)
});

export const webhookHeadersSchema = z.object({
  signature: z.string().trim().min(10),
  eventId: z.string().trim().min(1).max(200).optional()
});
