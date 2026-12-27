import { z } from 'zod';

export const createShopSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-zA-Z0-9\s_-]+$/),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  email: z.string().trim().email().max(254).optional().or(z.literal(''))
});

export const updateShopSchema = createShopSchema.extend({ shop_id: z.string().uuid() });
