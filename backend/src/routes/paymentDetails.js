import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireShopOwner } from '../middleware/shopOwner.js';
import { paymentQrUpload } from '../middleware/paymentUpload.js';
import { asyncHandler } from '../utils/http.js';
import { listPaymentDetails, updatePaymentDetails } from '../controllers/paymentDetailsController.js';

export const paymentDetailsRouter = Router();
paymentDetailsRouter.use(requireAuth, requireShopOwner);
paymentDetailsRouter.get('/', asyncHandler(listPaymentDetails));
paymentDetailsRouter.put('/', paymentQrUpload, asyncHandler(updatePaymentDetails));
