import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/http.js';
import { isShopMemberRecord } from '../utils/access.js';

export async function requireShopMember(req, _res, next) {
  try {
    if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
    const shopId = req.query.shop_id || req.body?.shop_id;
    if (!shopId) throw new AppError(400, 'SHOP_ID_REQUIRED', 'A shop ID is required.');
    const { data, error } = await supabaseAdmin
      .from('shop_users')
      .select('shop_id, role')
      .eq('shop_id', shopId)
      .eq('user_id', req.user.id)
      .in('role', ['owner', 'staff'])
      .maybeSingle();
    if (error) throw error;
    if (!isShopMemberRecord(data, shopId)) throw new AppError(403, 'FORBIDDEN', 'You do not have access to this shop.');
    req.shopId = shopId;
    req.shopRole = data.role;
    next();
  } catch (error) {
    next(error);
  }
}
