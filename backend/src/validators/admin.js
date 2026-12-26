import { z } from 'zod';

export const adminShopListQuerySchema = z.object({
  status: z.enum(['pending', 'active', 'suspended']).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const adminAnalyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30)
});

export const adminShopStatusSchema = z.object({
  status: z.enum(['pending', 'active', 'suspended'])
});

export const adminSubscriptionListQuerySchema = z.object({
  status: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const adminSubscriptionPatchSchema = z.object({
  status: z.string().trim().min(1).max(40).optional(),
  plan_key: z.string().trim().min(1).max(80).optional(),
  current_period_start: z.string().datetime().nullable().optional(),
  current_period_end: z.string().datetime().nullable().optional(),
  provider_subscription_id: z.string().trim().max(160).nullable().optional()
}).refine((value) => Object.keys(value).length > 0, { message: 'At least one subscription field is required.' });
