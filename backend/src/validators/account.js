import { z } from 'zod';

export const deleteAccountSchema = z.object({
  reason: z.enum(['test_account', 'no_longer_needed', 'switching_service', 'other']),
  export_status: z.enum(['not_needed', 'exported', 'understood_no_export']),
  confirmation: z.literal('DELETE PERMANENTLY')
});
