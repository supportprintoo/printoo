import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal(''));
const upiId = z.string().trim().min(3).max(254).regex(/^[A-Za-z0-9][A-Za-z0-9._-]{1,127}@[A-Za-z0-9.-]{2,120}$/, 'Enter a valid UPI ID, for example shop@upi.');

export const paymentDetailsSchema = z.object({
  shop_id: z.string().uuid(),
  method: z.enum(['upi', 'bank', 'qr']),
  account_holder_name: optionalText(120),
  bank_name: optionalText(120),
  account_number: optionalText(40),
  ifsc_code: optionalText(20),
  upi_id: upiId
}).superRefine((value, context) => {
  if (value.method === 'bank') {
    for (const field of ['account_holder_name', 'bank_name', 'account_number', 'ifsc_code']) {
      if (!value[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: 'This field is required for bank payments.' });
    }
  }
});
