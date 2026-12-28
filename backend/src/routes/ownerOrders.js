import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireShopMember } from '../middleware/shopMember.js';
import { asyncHandler } from '../utils/http.js';
import { getOrder, listOrders, patchOrder, patchOrderStatus, printDocument } from '../controllers/ownerOrderController.js';
import { markCounterOrderPaid, markUpiOrderPaid } from '../controllers/paymentController.js';

export const ownerOrdersRouter = Router();

ownerOrdersRouter.use(requireAuth, requireShopMember);
ownerOrdersRouter.get('/', asyncHandler(listOrders));
ownerOrdersRouter.get('/:id/files/:fileId/print', asyncHandler(printDocument));
ownerOrdersRouter.get('/:id', asyncHandler(getOrder));
ownerOrdersRouter.patch('/:id/status', asyncHandler(patchOrderStatus));
ownerOrdersRouter.patch('/:id', asyncHandler(patchOrder));
ownerOrdersRouter.post('/:id/payment/counter', asyncHandler(markCounterOrderPaid));
ownerOrdersRouter.post('/:id/payment/upi', asyncHandler(markUpiOrderPaid));
