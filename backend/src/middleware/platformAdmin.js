import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/http.js';
import { isPlatformAdminRecord } from '../utils/access.js';

export async function requirePlatformAdmin(req, _res, next) {
  try {
    if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
    const { data, error } = await supabaseAdmin.from('platform_admins').select('user_id').eq('user_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!isPlatformAdminRecord(data, req.user.id)) throw new AppError(403, 'FORBIDDEN', 'Platform administrator access is required.');
    req.isPlatformAdmin = true;
    next();
  } catch (error) {
    next(error);
  }
}
