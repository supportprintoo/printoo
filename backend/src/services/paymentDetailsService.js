import { supabaseAdmin } from '../config/supabase.js';
import { DOCUMENT_BUCKET } from '../config/upload.js';
import { AppError } from '../utils/http.js';
import { detectDocumentType } from '../utils/fileValidation.js';

function requireDatabase() {
  if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
}

function publicDetails(row) {
  if (!row) return null;
  return {
    method: row.method,
    account_holder_name: row.account_holder_name,
    bank_name: row.bank_name,
    account_number: row.account_number,
    ifsc_code: row.ifsc_code,
    upi_id: row.upi_id,
    has_qr_code: Boolean(row.qr_storage_path),
    updated_at: row.updated_at
  };
}

export async function getPaymentDetails(shopId) {
  requireDatabase();
  const { data, error } = await supabaseAdmin.from('shop_payment_details').select('method, account_holder_name, bank_name, account_number, ifsc_code, upi_id, qr_storage_path, updated_at').eq('shop_id', shopId).maybeSingle();
  if (error) throw error;
  return publicDetails(data);
}

export async function savePaymentDetails(shopId, input, file) {
  requireDatabase();
  let qrStoragePath;
  if (file) {
    const detected = detectDocumentType(file.buffer);
    if (!detected || !['image/png', 'image/jpeg'].includes(detected.mime)) throw new AppError(400, 'UNSUPPORTED_PAYMENT_QR', 'Upload a valid PNG or JPG QR image.');
    qrStoragePath = `${shopId}/payment/qr-code.${detected.ext}`;
    const { error: uploadError } = await supabaseAdmin.storage.from(DOCUMENT_BUCKET).upload(qrStoragePath, file.buffer, { contentType: detected.mime, upsert: true });
    if (uploadError) throw new AppError(502, 'PAYMENT_QR_UPLOAD_FAILED', 'The payment QR image could not be stored securely.');
  }

  const existing = await getPaymentDetailsRow(shopId);
  if (input.method === 'qr' && !file && !existing?.qr_storage_path) throw new AppError(400, 'PAYMENT_QR_REQUIRED', 'Upload your payment QR image to use QR payments.');
  const row = { ...input, shop_id: shopId, qr_storage_path: qrStoragePath || existing?.qr_storage_path || null };
  const { data, error } = await supabaseAdmin.from('shop_payment_details').upsert(row, { onConflict: 'shop_id' }).select('method, account_holder_name, bank_name, account_number, ifsc_code, upi_id, qr_storage_path, updated_at').single();
  if (error) throw error;
  const { error: settingsError } = await supabaseAdmin.from('shop_settings').update({ allow_online_payment: true }).eq('shop_id', shopId);
  if (settingsError) throw settingsError;
  return publicDetails(data);
}

async function getPaymentDetailsRow(shopId) {
  const { data, error } = await supabaseAdmin.from('shop_payment_details').select('method, account_holder_name, bank_name, account_number, ifsc_code, upi_id, qr_storage_path, updated_at').eq('shop_id', shopId).maybeSingle();
  if (error) throw error;
  return data;
}
