import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { hasDatabaseConfig, hasSupabaseConfig } from './config/env.js';
import { supabaseAdmin } from './config/supabase.js';
import { authRouter } from './routes/auth.js';
import { shopsRouter } from './routes/shops.js';
import { ordersRouter } from './routes/orders.js';
import { pricingRouter } from './routes/pricing.js';
import { ownerOrdersRouter } from './routes/ownerOrders.js';
import { adminRouter } from './routes/admin.js';
import { paymentDetailsRouter } from './routes/paymentDetails.js';
import { receiveRazorpayWebhook } from './controllers/paymentController.js';
import { asyncHandler } from './utils/http.js';
import { errorHandler, notFound } from './middleware/error.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
const allowedFrontendOrigins = env.FRONTEND_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by the Printoo API CORS policy.'));
  },
  credentials: true
}));
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
app.post('/api/v1/payments/razorpay/webhook', express.raw({ type: 'application/json', limit: '1mb' }), asyncHandler(receiveRazorpayWebhook));
app.use(express.json({ limit: '1mb' }));

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'printease-api' });
});

app.get('/api/v1/ready', async (_req, res, next) => {
  try {
    if (!hasDatabaseConfig || !supabaseAdmin) return res.status(503).json({ status: 'not_ready', checks: { postgres: false, supabase_auth_storage: hasSupabaseConfig } });
    const { error } = await supabaseAdmin.from('shops').select('id', { head: true, count: 'exact' });
    if (error) return res.status(503).json({ status: 'not_ready', checks: { postgres: false, supabase_auth_storage: hasSupabaseConfig } });
    return res.json({ status: 'ready', checks: { postgres: true, supabase_auth_storage: hasSupabaseConfig } });
  } catch (error) {
    return next(error);
  }
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/shops', shopsRouter);
app.use('/api/v1/orders', ordersRouter);
app.use('/api/v1/owner/pricing', pricingRouter);
app.use('/api/v1/owner/payment-details', paymentDetailsRouter);
app.use('/api/v1/owner/orders', ownerOrdersRouter);
app.use('/api/v1/admin', adminRouter);
app.use(notFound);
app.use(errorHandler);
