import { supabaseAdmin, supabaseStorage } from '../config/supabase.js';
import { DOCUMENT_BUCKET } from '../config/upload.js';
import { AppError } from '../utils/http.js';
import { calculateOrderPrice, loadPricingForShop } from './pricingService.js';
import { canTransition } from '../utils/orderStatus.js';

function requireDatabase() {
  if (!supabaseAdmin) throw new AppError(503, 'DATABASE_NOT_CONFIGURED', 'Application database access is not configured.');
}

function mapOrder(order) {
  return {
    id: order.id,
    shop_id: order.shop_id,
    order_number: order.order_number,
    customer_name: order.customer_name,
    customer_mobile: order.customer_mobile,
    customer_email: order.customer_email,
    special_instructions: order.special_instructions,
    collection_preference: order.collection_preference,
    status: order.status,
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    estimated_total: order.estimated_total,
    locked_total: order.locked_total,
    original_total: order.original_total,
    revised_total: order.revised_total,
    submitted_at: order.submitted_at,
    completed_at: order.completed_at,
    created_at: order.created_at,
    updated_at: order.updated_at,
    files: (order.order_files ?? []).map((file) => ({ id: file.id, original_name: file.original_name, page_count: file.page_count, file_size_bytes: file.file_size_bytes, deleted_at: file.deleted_at })),
    items: order.order_items ?? [],
    status_history: order.order_status_history ?? []
  };
}

async function fetchOrder(orderId, shopId) {
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('*, order_files (id, storage_path, original_name, detected_mime_type, page_count, file_size_bytes, deleted_at), order_items (id, order_file_id, description, copies, color_mode, sides, paper_size, orientation, page_selection, unit, unit_price, line_total, pricing_snapshot), order_status_history (id, from_status, to_status, note, changed_by, created_at)')
    .eq('id', orderId)
    .eq('shop_id', shopId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return data;
}

async function signedFiles(order) {
  return Promise.all((order.order_files ?? []).map(async (file) => {
    if (file.deleted_at) return { id: file.id, original_name: file.original_name, page_count: file.page_count, deleted_at: file.deleted_at, signed_url: null };
    const { data, error } = await supabaseAdmin.storage.from(DOCUMENT_BUCKET).createSignedUrl(file.storage_path, 300);
    if (error) throw new AppError(502, 'DOCUMENT_LINK_FAILED', 'A secure document link could not be created.');
    return { id: file.id, original_name: file.original_name, page_count: file.page_count, file_size_bytes: file.file_size_bytes, signed_url: data.signedUrl, expires_in_seconds: 300 };
  }));
}

async function verifyStorageObjectRemoved(storagePath) {
  const parts = storagePath.split('/');
  const fileName = parts.pop();
  const parent = parts.join('/');
  const { data, error } = await supabaseStorage.storage.from(DOCUMENT_BUCKET).list(parent, { search: fileName, limit: 1 });
  if (error) throw error;
  if ((data ?? []).some((entry) => entry.name === fileName)) throw new Error('Storage object still exists after deletion.');
}

export async function consumeOwnerDocument(orderId, shopId, fileId, actorUserId) {
  requireDatabase();
  if (!supabaseStorage) throw new AppError(503, 'STORAGE_NOT_CONFIGURED', 'Document storage is not configured.');

  const order = await fetchOrder(orderId, shopId);
  const file = (order.order_files ?? []).find((entry) => entry.id === fileId);
  if (!file) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'This document does not belong to the selected order.');
  if (file.deleted_at) throw new AppError(410, 'DOCUMENT_DELETED', 'This document has already been deleted.');

  const { data: object, error: downloadError } = await supabaseStorage.storage.from(DOCUMENT_BUCKET).download(file.storage_path);
  if (downloadError || !object) throw new AppError(502, 'DOCUMENT_DOWNLOAD_FAILED', 'The document could not be prepared for printing.');
  const buffer = Buffer.from(await object.arrayBuffer());

  const { error: removeError } = await supabaseStorage.storage.from(DOCUMENT_BUCKET).remove([file.storage_path]);
  if (removeError) throw new AppError(502, 'DOCUMENT_DELETE_FAILED', 'The document was not deleted after printing was started.');
  try {
    await verifyStorageObjectRemoved(file.storage_path);
  } catch {
    throw new AppError(502, 'DOCUMENT_DELETE_FAILED', 'The document was not deleted after printing was started.');
  }

  const deletedAt = new Date().toISOString();
  const { error: updateError } = await supabaseAdmin.from('order_files').update({ deleted_at: deletedAt, deletion_claimed_at: null, last_deletion_error: null }).eq('id', file.id).eq('order_id', orderId);
  if (updateError) throw updateError;
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'document.deleted_after_print', entity_type: 'order_file', entity_id: file.id, metadata: { original_name: file.original_name } });
  if (auditError) throw auditError;

  return { buffer, fileName: file.original_name, mimeType: file.detected_mime_type || 'application/octet-stream' };
}

export async function listOwnerOrders(shopId, query) {
  requireDatabase();
  let request = supabaseAdmin.from('orders').select('id, shop_id, order_number, customer_name, customer_mobile, status, payment_method, payment_status, estimated_total, locked_total, submitted_at, order_files (id, original_name, page_count), order_items (copies, order_file_id, color_mode, sides, paper_size)').eq('shop_id', shopId).order('created_at', { ascending: false }).limit(query.limit);
  if (query.status) request = request.eq('status', query.status);
  if (query.search) {
    const term = query.search.replace(/[,%()]/g, ' ').trim();
    if (term) request = request.or(`order_number.ilike.%${term}%,customer_name.ilike.%${term}%,customer_mobile.ilike.%${term}%`);
  }
  const { data, error } = await request;
  if (error) throw error;
  return data ?? [];
}

export async function getOwnerOrder(orderId, shopId) {
  requireDatabase();
  const order = await fetchOrder(orderId, shopId);
  return { ...mapOrder(order), files: await signedFiles(order) };
}

export async function updateOrderStatus(orderId, shopId, status, note, actorUserId) {
  requireDatabase();
  const current = await fetchOrder(orderId, shopId);
  if (current.status === status) return mapOrder(current);
  if (!canTransition(current.status, status)) throw new AppError(409, 'INVALID_STATUS_TRANSITION', `An order in ${current.status} cannot be moved to ${status}.`);

  const { data: updated, error } = await supabaseAdmin.from('orders').update({ status, completed_at: status === 'completed' ? new Date().toISOString() : null }).eq('id', orderId).eq('shop_id', shopId).select('*').single();
  if (error) throw error;
  const { error: historyError } = await supabaseAdmin.from('order_status_history').insert({ order_id: orderId, shop_id: shopId, from_status: current.status, to_status: status, changed_by: actorUserId, note: note || null });
  if (historyError) throw historyError;
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'order.status_changed', entity_type: 'order', entity_id: orderId, metadata: { from_status: current.status, to_status: status, note: note || null } });
  if (auditError) throw auditError;
  return mapOrder({ ...updated, order_files: current.order_files, order_items: current.order_items, order_status_history: [...(current.order_status_history ?? []), { from_status: current.status, to_status: status, note, changed_by: actorUserId, created_at: new Date().toISOString() }] });
}

export async function reviseOrder(orderId, shopId, items, actorUserId) {
  requireDatabase();
  const current = await fetchOrder(orderId, shopId);
  const currentItems = current.order_items ?? [];
  if (items.length !== currentItems.length || items.some((item) => !currentItems.some((currentItem) => currentItem.id === item.id))) {
    throw new AppError(400, 'ORDER_ITEMS_MISMATCH', 'The revised order must include each existing document exactly once.');
  }

  const fileById = new Map((current.order_files ?? []).map((file) => [file.id, file]));
  const pricedItems = items.map((item) => {
    const existing = currentItems.find((currentItem) => currentItem.id === item.id);
    const file = fileById.get(existing.order_file_id);
    return { ...item, page_count: file?.page_count ?? 1 };
  });
  const pricing = await loadPricingForShop(supabaseAdmin, shopId);
  const price = calculateOrderPrice(pricedItems, pricing);
  const originalTotal = Number(current.original_total ?? current.locked_total);
  const previousTotal = Number(current.locked_total);
  if (current.payment_status === 'paid' && price.total !== previousTotal) {
    throw new AppError(409, 'PAYMENT_ADJUSTMENT_REQUIRED', 'This order is already paid. A refund or additional-payment workflow is required before changing its total.', { current_total: previousTotal, revised_total: price.total });
  }

  for (const [index, item] of items.entries()) {
    const line = price.breakdown[index];
    const { error } = await supabaseAdmin.from('order_items').update({ copies: item.copies, color_mode: item.color_mode, sides: item.sides, paper_size: item.paper_size, orientation: item.orientation, page_selection: item.page_selection, unit: line.unit, unit_price: line.print_rate, line_total: line.line_total, pricing_snapshot: line }).eq('id', item.id).eq('order_id', orderId);
    if (error) throw error;
  }
  const { data: updated, error } = await supabaseAdmin.from('orders').update({ estimated_total: price.total, locked_total: price.total, original_total: originalTotal, revised_total: price.total }).eq('id', orderId).eq('shop_id', shopId).select('*').single();
  if (error) throw error;
  const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({ shop_id: shopId, actor_user_id: actorUserId, action: 'order.price_revised', entity_type: 'order', entity_id: orderId, metadata: { original_total: originalTotal, previous_total: previousTotal, revised_total: price.total, items: price.breakdown } });
  if (auditError) throw auditError;
  return { ...mapOrder({ ...updated, order_files: current.order_files, order_items: items.map((item, index) => ({ ...item, unit: price.breakdown[index].unit, unit_price: price.breakdown[index].print_rate, line_total: price.breakdown[index].line_total, pricing_snapshot: price.breakdown[index] })), order_status_history: current.order_status_history }), price };
}
