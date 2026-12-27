import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentDetailsSchema } from '../src/validators/paymentDetails.js';

const base = { shop_id: '00000000-0000-0000-0000-000000000001', method: 'upi', account_holder_name: '', bank_name: '', account_number: '', ifsc_code: '' };

test('UPI payment details require a valid UPI ID', () => {
  assert.equal(paymentDetailsSchema.safeParse({ ...base, upi_id: 'brightprints@oksbi' }).success, true);
  assert.equal(paymentDetailsSchema.safeParse({ ...base, upi_id: '' }).success, false);
  assert.equal(paymentDetailsSchema.safeParse({ ...base, upi_id: 'not-a-upi-id' }).success, false);
});
