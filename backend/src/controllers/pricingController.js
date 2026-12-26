import { supabaseAdmin } from '../config/supabase.js';
import { pricingSchema, pricingUpdateSchema } from '../validators/pricing.js';
import { AppError } from '../utils/http.js';

export async function listPricing(req, res) {
  const { data, error } = await supabaseAdmin.from('shop_pricing').select('id, service_key, unit, amount, enabled, updated_at').eq('shop_id', req.shopId).order('service_key');
  if (error) throw error;
  res.json({ pricing: data ?? [] });
}

export async function createPricing(req, res) {
  const input = pricingSchema.parse(req.body);
  const { data, error } = await supabaseAdmin.from('shop_pricing').upsert({ ...input, shop_id: req.shopId }, { onConflict: 'shop_id,service_key' }).select('id, service_key, unit, amount, enabled, updated_at').single();
  if (error) {
    if (error.code === '23505') throw new AppError(409, 'PRICING_RULE_EXISTS', 'A pricing rule with this key already exists.');
    throw error;
  }
  res.status(201).json({ pricing: data });
}

export async function updatePricing(req, res) {
  const input = pricingUpdateSchema.parse(req.body);
  const { data, error } = await supabaseAdmin.from('shop_pricing').update(input).eq('id', req.params.id).eq('shop_id', req.shopId).select('id, service_key, unit, amount, enabled, updated_at').maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(404, 'PRICING_RULE_NOT_FOUND', 'Pricing rule not found.');
  res.json({ pricing: data });
}

export async function deletePricing(req, res) {
  const { error } = await supabaseAdmin.from('shop_pricing').update({ enabled: false }).eq('id', req.params.id).eq('shop_id', req.shopId);
  if (error) throw error;
  res.status(204).send();
}
