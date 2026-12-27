import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal(''));

export const paymentDetailsSchema = z.object({
  shop_id: z.string().uuid(),
  method: z.enum(['bank', 'qr']),
  account_holder_name: optionalText(120),
  bank_name: optionalText(120),
  account_number: optionalText(40),
  ifsc_code: optionalText(20),
  upi_id: optionalText(254)
}).superRefine((value, context) => {
  if (value.method === 'bank') {
    for (const field of ['account_holder_name', 'bank_name', 'account_number', 'ifsc_code']) {
      if (!value[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'This field is required for bank payments.' });
    }
  }
});
