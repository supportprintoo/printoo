import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { getCurrentUser } from '../controllers/authController.js';
import { deleteAccount } from '../controllers/accountController.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, asyncHandler(getCurrentUser));
authRouter.delete('/account', requireAuth, asyncHandler(deleteAccount));
