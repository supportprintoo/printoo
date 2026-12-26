const SHOP_ROLES = new Set(['owner', 'staff']);

export function isShopMemberRecord(record, shopId) {
  return Boolean(record && record.shop_id === shopId && SHOP_ROLES.has(record.role));
}

export function isShopOwnerRecord(record, shopId) {
  return Boolean(record && record.shop_id === shopId && record.role === 'owner');
}

export function isPlatformAdminRecord(record, userId) {
  return Boolean(record && record.user_id === userId);
}
