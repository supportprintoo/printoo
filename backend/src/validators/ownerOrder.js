import { z } from 'zod';

const editableItem = z.object({
  id: z.string().uuid(),
  copies: z.coerce.number().int().min(1).max(100),
  color_mode: z.enum(['bw', 'color']),
  sides: z.enum(['single', 'double']),
  paper_size: z.string().trim().min(1).max(30),
  orientation: z.enum(['portrait', 'landscape']),
  page_selection: z.string().trim().min(1).max(100)
});

export const orderListQuerySchema = z.object({
  status: z.enum(['new', 'accepted', 'printing', 'ready', 'completed', 'cancelled']).optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const statusUpdateSchema = z.object({
  shop_id: z.string().uuid(),
  status: z.enum(['new', 'accepted', 'printing', 'ready', 'completed', 'cancelled']),
  note: z.string().trim().max(500).optional().or(z.literal(''))
});

export const orderRevisionSchema = z.object({
  shop_id: z.string().uuid(),
  items: z.array(editableItem).min(1).max(10)
});
