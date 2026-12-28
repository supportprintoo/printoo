import { z } from 'zod';

const itemSchema = z.object({
  copies: z.coerce.number().int().min(1).max(100),
  color_mode: z.enum(['bw', 'color']),
  sides: z.enum(['single', 'double']),
  paper_size: z.string().trim().min(1).max(30),
  orientation: z.enum(['portrait', 'landscape']),
  page_selection: z.string().trim().min(1).max(100).default('all'),
  page_count: z.coerce.number().int().positive().nullable().optional()
});

export const orderItemsSchema = z.array(itemSchema).min(1).max(10);
export const createOrderFieldsSchema = z.object({
  shop_slug: z.string().trim().min(2).max(80),
  customer_name: z.string().trim().min(1).max(120),
  customer_mobile: z.string().trim().max(30).optional().or(z.literal('')),
  customer_email: z.string().trim().email().max(254).optional().or(z.literal('')),
  special_instructions: z.string().trim().max(1000).optional().or(z.literal('')),
  collection_preference: z.string().trim().max(80).optional().or(z.literal('')),
  payment_method: z.enum(['online', 'counter']),
  items: z.string().transform((value, context) => {
    try {
      return orderItemsSchema.parse(JSON.parse(value));
    } catch (error) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Document settings are invalid.' });
      return z.NEVER;
    }
  })
});

export const quoteSchema = z.object({
  items: orderItemsSchema
});
