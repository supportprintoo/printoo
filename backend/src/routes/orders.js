import { Router } from 'express';
import multer from 'multer';
import { documentUpload } from '../middleware/upload.js';
import { asyncHandler } from '../utils/http.js';
import { addOrderDocuments, deleteOrderDocuments, getOrderStatus, submitOrder } from '../controllers/orderController.js';
import { createCustomerPayment, createCustomerUpiIntent, verifyCustomerPayment } from '../controllers/paymentController.js';

export const ordersRouter = Router();

ordersRouter.post('/', (req, res, next) => {
  documentUpload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      return next(Object.assign(new Error(error.code === 'LIMIT_FILE_SIZE' ? 'Each document must be 25 MB or less.' : 'Too many or too-large documents.'), { status: 413, code: 'UPLOAD_LIMIT_EXCEEDED' }));
    }
    if (error) return next(error);
    return asyncHandler(submitOrder)(req, res, next);
  });
});

ordersRouter.post('/:token/files', (req, res, next) => {
  documentUpload(req, res, (error) => {
    if (error instanceof multer.MulterError) return next(Object.assign(new Error(error.code === 'LIMIT_FILE_SIZE' ? 'Each document must be 25 MB or less.' : 'Too many or too-large documents.'), { status: 413, code: 'UPLOAD_LIMIT_EXCEEDED' }));
    if (error) return next(error);
    return asyncHandler(addOrderDocuments)(req, res, next);
  });
});

ordersRouter.get('/:token/status', asyncHandler(getOrderStatus));
ordersRouter.delete('/:token/documents', asyncHandler(deleteOrderDocuments));
ordersRouter.post('/:token/payments/razorpay', asyncHandler(createCustomerPayment));
ordersRouter.post('/:token/payments/razorpay/verify', asyncHandler(verifyCustomerPayment));
ordersRouter.post('/:token/payments/upi-intent', asyncHandler(createCustomerUpiIntent));
