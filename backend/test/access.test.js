import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlatformAdminRecord, isShopMemberRecord, isShopOwnerRecord } from '../src/utils/access.js';

test('tenant access helpers reject cross-shop membership records', () => {
  assert.equal(isShopMemberRecord({ shop_id: 'shop-a', role: 'staff' }, 'shop-a'), true);
  assert.equal(isShopMemberRecord({ shop_id: 'shop-a', role: 'staff' }, 'shop-b'), false);
  assert.equal(isShopMemberRecord({ shop_id: 'shop-a', role: 'customer' }, 'shop-a'), false);
  assert.equal(isShopOwnerRecord({ shop_id: 'shop-a', role: 'owner' }, 'shop-a'), true);
  assert.equal(isShopOwnerRecord({ shop_id: 'shop-a', role: 'staff' }, 'shop-a'), false);
});

test('platform admin access is bound to the verified user id', () => {
  assert.equal(isPlatformAdminRecord({ user_id: 'admin-1' }, 'admin-1'), true);
  assert.equal(isPlatformAdminRecord({ user_id: 'admin-1' }, 'admin-2'), false);
});
