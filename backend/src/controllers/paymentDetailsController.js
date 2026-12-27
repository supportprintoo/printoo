import { paymentDetailsSchema } from '../validators/paymentDetails.js';
import { getPaymentDetails, savePaymentDetails } from '../services/paymentDetailsService.js';

export async function listPaymentDetails(req, res) {
  res.json({ payment_details: await getPaymentDetails(req.shopId) });
}

export async function updatePaymentDetails(req, res) {
  const input = paymentDetailsSchema.parse({ ...req.body, shop_id: req.shopId });
  res.json({ payment_details: await savePaymentDetails(req.shopId, input, req.file) });
}
