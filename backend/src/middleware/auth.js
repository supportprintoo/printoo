import { supabaseAuth } from '../config/supabase.js';
import { AppError } from '../utils/http.js';

export async function requireAuth(req, _res, next) {
  try {
    if (!supabaseAuth) {
      throw new AppError(503, 'AUTH_NOT_CONFIGURED', 'Supabase authentication is not configured.');
    }

    const authorization = req.get('authorization');
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : null;

    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'A bearer access token is required.');
    }

    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data.user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'The access token is invalid or expired.');
    }

    req.user = data.user;
    next();
  } catch (error) {
    next(error);
  }
}
