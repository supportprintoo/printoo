import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { getCurrentUser } from '../controllers/authController.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, asyncHandler(getCurrentUser));
