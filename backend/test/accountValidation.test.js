import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteAccountSchema } from '../src/validators/account.js';

test('account deletion requires both chooser answers and an exact confirmation', () => {
  const valid = deleteAccountSchema.parse({ reason: 'test_account', export_status: 'not_needed', confirmation: 'DELETE PERMANENTLY' });
  assert.equal(valid.confirmation, 'DELETE PERMANENTLY');
  assert.throws(() => deleteAccountSchema.parse({ reason: 'test_account', export_status: 'not_needed', confirmation: 'delete permanently' }));
  assert.throws(() => deleteAccountSchema.parse({ reason: 'invalid', export_status: 'not_needed', confirmation: 'DELETE PERMANENTLY' }));
});
