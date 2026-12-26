import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireShopOwner } from '../middleware/shopOwner.js';
import { asyncHandler } from '../utils/http.js';
import { createPricing, deletePricing, listPricing, updatePricing } from '../controllers/pricingController.js';

export const pricingRouter = Router();

pricingRouter.use(requireAuth, requireShopOwner);
pricingRouter.get('/', asyncHandler(listPricing));
pricingRouter.post('/', asyncHandler(createPricing));
pricingRouter.patch('/:id', asyncHandler(updatePricing));
pricingRouter.delete('/:id', asyncHandler(deletePricing));
