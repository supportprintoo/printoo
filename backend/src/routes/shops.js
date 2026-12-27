import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { createShop, getPublicShop, listMyShops } from '../controllers/shopController.js';
import { updateShop } from '../controllers/shopController.js';
import { createOrderQuote } from '../controllers/orderController.js';
import { requireShopOwner } from '../middleware/shopOwner.js';

export const shopsRouter = Router();

shopsRouter.post('/', requireAuth, asyncHandler(createShop));

shopsRouter.get('/mine', requireAuth, asyncHandler(listMyShops));

shopsRouter.patch('/:id', requireAuth, requireShopOwner, asyncHandler(updateShop));

shopsRouter.get('/:slug', asyncHandler(getPublicShop));
shopsRouter.post('/:slug/quote', asyncHandler(createOrderQuote));
