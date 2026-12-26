import { z } from 'zod';

export const pricingSchema = z.object({
  shop_id: z.string().uuid(),
  service_key: z.string().trim().min(2).max(80).regex(/^[a-z0-9_]+$/),
  unit: z.enum(['page', 'sheet', 'document', 'job']),
  amount: z.coerce.number().finite().min(0).max(1_000_000),
  enabled: z.boolean().optional().default(true)
});

export const pricingUpdateSchema = pricingSchema.omit({ shop_id: true }).partial();
