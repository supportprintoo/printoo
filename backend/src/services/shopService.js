import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/http.js';
import { normalizeSlug } from '../utils/slug.js';

function requireDatabase() {
  if (!supabaseAdmin) {
    throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
  }
}

export async function createShopForUser(input, userId) {
  requireDatabase();
  const slug = normalizeSlug(input.slug);
  if (slug.length < 2) {
    throw new AppError(400, 'INVALID_SLUG', 'The shop slug must contain at least two URL-safe characters.');
  }

  const { data: existing } = await supabaseAdmin.from('shops').select('id').eq('slug', slug).maybeSingle();
  if (existing) {
    throw new AppError(409, 'SLUG_TAKEN', 'That shop URL is already in use.');
  }

  const { data: shop, error: shopError } = await supabaseAdmin
    .from('shops')
    .insert({
      name: input.name,
      slug,
      address: input.address || null,
      phone: input.phone || null,
      email: input.email || null,
      created_by: userId,
      status: 'active'
    })
    .select('*')
    .single();

  if (shopError) {
    if (shopError.code === '23505') {
      throw new AppError(409, 'SLUG_TAKEN', 'That shop URL is already in use.');
    }
    throw shopError;
  }

  const { error: membershipError } = await supabaseAdmin.from('shop_users').insert({
    shop_id: shop.id,
    user_id: userId,
    role: 'owner'
  });

  if (membershipError) {
    await supabaseAdmin.from('shops').delete().eq('id', shop.id);
    throw membershipError;
  }

  const { error: settingsError } = await supabaseAdmin.from('shop_settings').insert({ shop_id: shop.id });
  if (settingsError) {
    await supabaseAdmin.from('shops').delete().eq('id', shop.id);
    throw settingsError;
  }

  return shop;
}

export async function updateShopForUser(input, shopId) {
  requireDatabase();
  const slug = normalizeSlug(input.slug);
  if (slug.length < 2) throw new AppError(400, 'INVALID_SLUG', 'The username must contain at least two lowercase URL-safe characters.');

  const { data: existing, error: existingError } = await supabaseAdmin.from('shops').select('id').eq('slug', slug).neq('id', shopId).maybeSingle();
  if (existingError) throw existingError;
  if (existing) throw new AppError(409, 'SLUG_TAKEN', 'That username is already in use.');

  const { data: shop, error } = await supabaseAdmin.from('shops').update({
    name: input.name,
    slug,
    address: input.address || null,
    phone: input.phone || null,
    email: input.email || null,
    updated_at: new Date().toISOString()
  }).eq('id', shopId).select('*').maybeSingle();
  if (error) throw error;
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Your shop could not be found.');
  return shop;
}

export async function getShopsForUser(userId) {
  requireDatabase();
  const { data, error } = await supabaseAdmin
    .from('shop_users')
    // Include shop_id because the Railway query adapter uses it to hydrate
    // the nested shops relation. Omitting it made every owner membership look
    // like it had no shop in the frontend.
    .select('role, shop_id, shops (*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getPublicShopBySlug(slug) {
  requireDatabase();
  const { data: shop, error } = await supabaseAdmin
    .from('shops')
    .select('id, slug, name, logo_path, address, phone, email, operating_hours, status')
    .eq('slug', normalizeSlug(slug))
    .eq('status', 'active')
    .maybeSingle();

  if (error) throw error;
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'This printing shop is not available.');

  const { data: services, error: serviceError } = await supabaseAdmin
    .from('shop_services')
    .select('id, name, service_key, metadata')
    .eq('shop_id', shop.id)
    .eq('enabled', true)
    .order('created_at', { ascending: true });

  if (serviceError) throw serviceError;

  const { data: settings, error: settingsError } = await supabaseAdmin
    .from('shop_settings')
    .select('retention_minutes, allow_counter_payment, allow_online_payment')
    .eq('shop_id', shop.id)
    .maybeSingle();
  if (settingsError) throw settingsError;

  const { data: paymentDetails, error: paymentError } = await supabaseAdmin
    .from('shop_payment_details')
    .select('upi_id, method, qr_storage_path')
    .eq('shop_id', shop.id)
    .maybeSingle();
  if (paymentError) throw paymentError;

  return {
    ...shop,
    services: services ?? [],
    settings: settings ?? { retention_minutes: 360, allow_counter_payment: true, allow_online_payment: false },
    payment_details: paymentDetails ? { upi_id: paymentDetails.upi_id, method: paymentDetails.method, has_qr_code: Boolean(paymentDetails.qr_storage_path) } : null
  };
}
