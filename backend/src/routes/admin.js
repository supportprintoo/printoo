import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePlatformAdmin } from '../middleware/platformAdmin.js';
import { asyncHandler } from '../utils/http.js';
import { getAdminAnalytics, getAdminMe, getAdminShops, getAdminSubscriptions, getAdminUsers, patchAdminShopStatus, patchAdminSubscription } from '../controllers/adminController.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requirePlatformAdmin);
adminRouter.get('/me', getAdminMe);
adminRouter.get('/analytics', asyncHandler(getAdminAnalytics));
adminRouter.get('/shops', asyncHandler(getAdminShops));
adminRouter.patch('/shops/:id/status', asyncHandler(patchAdminShopStatus));
adminRouter.get('/subscriptions', asyncHandler(getAdminSubscriptions));
adminRouter.patch('/subscriptions/:id', asyncHandler(patchAdminSubscription));
adminRouter.get('/users', asyncHandler(getAdminUsers));
