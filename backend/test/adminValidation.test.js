import test from 'node:test';
import assert from 'node:assert/strict';
import { adminShopStatusSchema, adminSubscriptionPatchSchema } from '../src/validators/admin.js';

test('admin shop status validation allows only supported lifecycle states', () => {
  assert.equal(adminShopStatusSchema.parse({ status: 'active' }).status, 'active');
  assert.throws(() => adminShopStatusSchema.parse({ status: 'deleted' }));
});

test('admin subscription updates require an explicit field', () => {
  assert.equal(adminSubscriptionPatchSchema.parse({ status: 'active' }).status, 'active');
  assert.throws(() => adminSubscriptionPatchSchema.parse({}));
});
