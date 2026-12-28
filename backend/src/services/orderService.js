import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { DOCUMENT_BUCKET, MAX_TOTAL_UPLOAD_BYTES } from '../config/upload.js';
import { AppError } from '../utils/http.js';
import { validateDocument } from '../utils/fileValidation.js';
import { getReliablePageCount } from '../utils/pageCount.js';
import { calculateOrderPrice, loadPricingForShop } from './pricingService.js';
import { hashTrackingToken } from '../utils/tokens.js';

function requireDatabase() {
  if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
}

function createTrackingToken() {
  const raw = crypto.randomBytes(32).toString('base64url');
  return { raw, hash: hashTrackingToken(raw) };
}

// Kept inside the legacy NOT NULL database column while automatic deletion is disabled.
const NO_AUTO_DELETE_EXPIRY = '9999-12-31T23:59:59.999Z';

function createOrderNumber() {
  return `PE-${new Date().getUTCFullYear()}-${crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')}`;
}

async function getActiveShop(shopSlug) {
  const { data: shop, error } = await supabaseAdmin
    .from('shops')
    .select('id, slug, name, status')
    .eq('slug', shopSlug)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw error;
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'This printing shop is not available.');
  return shop;
}

async function getShopSettings(shopId) {
  const { data, error } = await supabaseAdmin
    .from('shop_settings')
    .select('allow_counter_payment, allow_online_payment')
    .eq('shop_id', shopId)
    .maybeSingle();
  if (error) throw error;
  return data ?? { allow_counter_payment: true, allow_online_payment: false };
}

function assertPaymentMethodAllowed(paymentMethod, settings) {
  if (paymentMethod === 'counter' && !settings.allow_counter_payment) throw new AppError(422, 'PAYMENT_METHOD_UNAVAILABLE', 'Pay at shop is not available for this shop.');
  if (paymentMethod === 'online' && !settings.allow_online_payment) throw new AppError(422, 'PAYMENT_METHOD_UNAVAILABLE', 'Online payment is not available for this shop.');
}

async function prepareFiles(files) {
  if (!files?.length) throw new AppError(400, 'DOCUMENTS_REQUIRED', 'Add at least one document before submitting the order.');
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_TOTAL_UPLOAD_BYTES) throw new AppError(413, 'UPLOAD_TOO_LARGE', 'The combined document size must be 100 MB or less.');

  return Promise.all(files.map(async (file) => {
    const detected = validateDocument(file);
    const pageCount = await getReliablePageCount(file.buffer, detected.mime);
    return { file, detected, pageCount };
  }));
}

async function uploadToStorage(preparedFiles, shopId, orderId) {
  const uploaded = [];
  for (const { file, detected } of preparedFiles) {
    const path = `${shopId}/${orderId}/${crypto.randomUUID()}.${detected.ext}`;
    const { error } = await supabaseAdmin.storage.from(DOCUMENT_BUCKET).upload(path, file.buffer, {
      contentType: detected.mime,
      upsert: false
    });
    if (error) {
      await Promise.all(uploaded.map((entry) => supabaseAdmin.storage.from(DOCUMENT_BUCKET).remove([entry.storage_path])));
      throw new AppError(502, 'DOCUMENT_STORAGE_FAILED', 'The documents could not be stored securely. Please try again.');
    }
    uploaded.push({ storage_path: path, original_name: file.originalname, detected_mime_type: detected.mime, file_size_bytes: file.size });
  }
  return uploaded;
}

async function verifyStorageObjectRemoved(storagePath) {
  const parts = storagePath.split('/');
  const fileName = parts.pop();
  const parent = parts.join('/');
  const { data, error } = await supabaseAdmin.storage.from(DOCUMENT_BUCKET).list(parent, { search: fileName, limit: 1 });
  if (error) throw error;
  if ((data ?? []).some((entry) => entry.name === fileName)) throw new Error('Storage object still exists after deletion.');
}

export async function quoteOrder(shopSlug, items) {
  requireDatabase();
  const shop = await getActiveShop(shopSlug);
  const pricing = await loadPricingForShop(supabaseAdmin, shop.id);
  return { shop: { id: shop.id, name: shop.name, slug: shop.slug }, ...calculateOrderPrice(items, pricing) };
}

export async function createOrder(input, files) {
  requireDatabase();
  const shop = await getActiveShop(input.shop_slug);
  const settings = await getShopSettings(shop.id);
  assertPaymentMethodAllowed(input.payment_method, settings);
  const preparedFiles = await prepareFiles(files);
  if (input.items.length !== preparedFiles.length) {
    throw new AppError(400, 'DOCUMENT_SETTINGS_MISMATCH', 'Each uploaded document must have one set of printing settings.');
  }
  const items = input.items.map((item, index) => ({ ...item, page_count: preparedFiles[index].pageCount ?? item.page_count ?? 1 }));
  const pricing = await loadPricingForShop(supabaseAdmin, shop.id);
  const price = calculateOrderPrice(items, pricing);
  const tracking = createTrackingToken();
  const orderId = crypto.randomUUID();

  const { data: order, error: orderError } = await supabaseAdmin.from('orders').insert({
    id: orderId,
    shop_id: shop.id,
    order_number: createOrderNumber(),
    tracking_token_hash: tracking.hash,
    customer_name: input.customer_name,
    customer_mobile: input.customer_mobile || '',
    customer_email: input.customer_email || null,
    special_instructions: input.special_instructions || null,
    collection_preference: input.collection_preference || null,
    payment_method: input.payment_method,
    payment_status: 'pending',
    estimated_total: price.total,
    locked_total: price.total,
    original_total: price.total,
    revised_total: price.total
  }).select('id, order_number, status, payment_status, estimated_total, submitted_at').single();
  if (orderError) throw orderError;

  let uploaded = [];
  try {
    uploaded = await uploadToStorage(preparedFiles, shop.id, orderId);
    const fileRows = uploaded.map((file, index) => ({ ...file, order_id: orderId, shop_id: shop.id, page_count: preparedFiles[index].pageCount, retention_minutes: 1440, expires_at: NO_AUTO_DELETE_EXPIRY }));
    const { data: orderFiles, error: filesError } = await supabaseAdmin.from('order_files').insert(fileRows).select('id, original_name, page_count');
    if (filesError) throw filesError;

    const itemRows = items.map((item, index) => ({
      order_id: orderId,
      order_file_id: orderFiles[index].id,
      description: preparedFiles[index].file.originalname,
      copies: item.copies,
      color_mode: item.color_mode,
      sides: item.sides,
      paper_size: item.paper_size,
      orientation: item.orientation,
      page_selection: item.page_selection,
      unit: price.breakdown[index].unit,
      unit_price: price.breakdown[index].print_rate,
      line_total: price.breakdown[index].line_total,
      pricing_snapshot: price.breakdown[index]
    }));
    const { error: itemsError } = await supabaseAdmin.from('order_items').insert(itemRows);
    if (itemsError) throw itemsError;

    const { error: historyError } = await supabaseAdmin.from('order_status_history').insert({ order_id: orderId, shop_id: shop.id, from_status: null, to_status: 'new', note: 'Order submitted by customer.' });
    if (historyError) throw historyError;

    return { order, tracking_token: tracking.raw, shop: { name: shop.name, slug: shop.slug }, files: orderFiles, price };
  } catch (error) {
    await supabaseAdmin.from('order_files').delete().eq('order_id', orderId);
    await supabaseAdmin.from('order_items').delete().eq('order_id', orderId);
    await supabaseAdmin.from('orders').delete().eq('id', orderId);
    if (uploaded.length) await supabaseAdmin.storage.from(DOCUMENT_BUCKET).remove(uploaded.map((file) => file.storage_path));
    throw error;
  }
}

export async function addOrderDocumentsByToken(token, inputItems, files) {
  requireDatabase();
  if (!token || token.length < 32) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (!files?.length) throw new AppError(400, 'DOCUMENTS_REQUIRED', 'Add at least one document.');
  const { data: order, error: orderError } = await supabaseAdmin.from('orders')
    .select('id, shop_id, status, payment_status, locked_total, order_files (id, deleted_at)')
    .eq('tracking_token_hash', hashTrackingToken(token))
    .maybeSingle();
  if (orderError) throw orderError;
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (order.status === 'completed' || order.status === 'cancelled') throw new AppError(409, 'ORDER_CLOSED', 'Documents cannot be added after this order is closed.');
  const activeFileCount = (order.order_files ?? []).filter((file) => !file.deleted_at).length;
  if (activeFileCount + files.length > 10) throw new AppError(400, 'DOCUMENT_LIMIT_REACHED', 'An order can contain a maximum of 10 documents.');
  if (order.payment_status === 'paid') throw new AppError(409, 'ADDITIONAL_PAYMENT_REQUIRED', 'This order is already paid. Create a new order for additional documents.');

  const preparedFiles = await prepareFiles(files);
  if (inputItems.length !== preparedFiles.length) throw new AppError(400, 'DOCUMENT_SETTINGS_MISMATCH', 'Each added document must have one set of printing settings.');
  const items = inputItems.map((item, index) => ({ ...item, page_count: preparedFiles[index].pageCount ?? item.page_count ?? 1 }));
  const pricing = await loadPricingForShop(supabaseAdmin, order.shop_id);
  const price = calculateOrderPrice(items, pricing);
  let uploaded = [];
  let insertedFileIds = [];
  try {
    uploaded = await uploadToStorage(preparedFiles, order.shop_id, order.id);
    const fileRows = uploaded.map((file, index) => ({ ...file, order_id: order.id, shop_id: order.shop_id, page_count: preparedFiles[index].pageCount, retention_minutes: 1440, expires_at: NO_AUTO_DELETE_EXPIRY }));
    const { data: orderFiles, error: filesError } = await supabaseAdmin.from('order_files').insert(fileRows).select('id, original_name, page_count');
    if (filesError) throw filesError;
    insertedFileIds = orderFiles.map((file) => file.id);
    const itemRows = items.map((item, index) => ({ order_id: order.id, order_file_id: orderFiles[index].id, description: preparedFiles[index].file.originalname, copies: item.copies, color_mode: item.color_mode, sides: item.sides, paper_size: item.paper_size, orientation: item.orientation, page_selection: item.page_selection, unit: price.breakdown[index].unit, unit_price: price.breakdown[index].print_rate, line_total: price.breakdown[index].line_total, pricing_snapshot: price.breakdown[index] }));
    const { error: itemsError } = await supabaseAdmin.from('order_items').insert(itemRows);
    if (itemsError) throw itemsError;
    const newTotal = Number(order.locked_total) + price.total;
    const { error: updateError } = await supabaseAdmin.from('orders').update({ estimated_total: newTotal, locked_total: newTotal, revised_total: newTotal, updated_at: new Date().toISOString() }).eq('id', order.id).eq('payment_status', 'pending');
    if (updateError) throw updateError;
    return { added_count: orderFiles.length, added_files: orderFiles, new_total: newTotal };
  } catch (error) {
    if (insertedFileIds.length) await supabaseAdmin.from('order_files').delete().in('id', insertedFileIds);
    if (uploaded.length) await supabaseAdmin.storage.from(DOCUMENT_BUCKET).remove(uploaded.map((file) => file.storage_path));
    throw error;
  }
}

export async function getOrderStatusByToken(token) {
  requireDatabase();
  if (!token || token.length < 32) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const { data, error } = await supabaseAdmin
    .from('orders')
    // The Railway query adapter hydrates relations from the selected foreign keys.
    // Keep these columns in the projection even though they are not shown to the customer.
    .select('id, shop_id, order_number, status, payment_method, payment_status, estimated_total, submitted_at, shops (name, slug), order_files (id, order_id, original_name, expires_at, deleted_at)')
    .eq('tracking_token_hash', hashTrackingToken(token))
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return data;
}

export async function deleteOrderDocumentsByToken(token) {
  requireDatabase();
  if (!token || token.length < 32) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const { data: order, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('id, shop_id, order_files (id, storage_path, original_name, deleted_at, deletion_attempts)')
    .eq('tracking_token_hash', hashTrackingToken(token))
    .maybeSingle();
  if (orderError) throw orderError;
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  let deletedCount = 0;
  for (const file of order.order_files ?? []) {
    if (file.deleted_at) continue;
    try {
      const { error: removeError } = await supabaseAdmin.storage.from(DOCUMENT_BUCKET).remove([file.storage_path]);
      if (removeError) throw removeError;
      await verifyStorageObjectRemoved(file.storage_path);
      const deletedAt = new Date().toISOString();
      const { error: updateError } = await supabaseAdmin.from('order_files').update({ deleted_at: deletedAt, deletion_claimed_at: null, last_deletion_error: null }).eq('id', file.id);
      if (updateError) throw updateError;
      const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: order.shop_id, action: 'document.deleted_by_customer', entity_type: 'order_file', entity_id: file.id, metadata: { original_name: file.original_name, deletion_attempts: file.deletion_attempts } });
      if (auditError) throw auditError;
      deletedCount += 1;
    } catch (error) {
      await supabaseAdmin.from('order_files').update({ deletion_claimed_at: null, last_deletion_error: String(error.message || error).slice(0, 500) }).eq('id', file.id);
      throw new AppError(502, 'DOCUMENT_DELETE_FAILED', 'One or more documents could not be deleted. Please try again.');
    }
  }
  return { deleted_count: deletedCount };
}
