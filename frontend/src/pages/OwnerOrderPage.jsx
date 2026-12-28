import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, LoaderCircle, Pencil, Printer, Save, X } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, getAccessToken } from '../services/api.js';
import { formatDate, formatINR, getPrimaryShop, statusLabel } from '../services/owner.js';
import { StatusBadge } from '../components/StatusBadge.jsx';

const nextSteps = { new: 'accepted', accepted: 'printing', printing: 'ready', ready: 'completed' };
const editableKeys = ['copies', 'color_mode', 'sides', 'paper_size', 'orientation', 'page_selection'];

export function OwnerOrderPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [shop, setShop] = useState(null);
  const [order, setOrder] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editItems, setEditItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [availablePrinters, setAvailablePrinters] = useState([]);
  const [printerOverrides, setPrinterOverrides] = useState({});

  async function load() {
    try {
      const currentShop = shop || await getPrimaryShop();
      setShop(currentShop);
      const shopId = searchParams.get('shop_id') || currentShop?.id;
      const { data } = await api.get(`/owner/orders/${id}?shop_id=${shopId}`);
      setOrder(data.order);
      setEditItems(data.order.items.map((item) => ({ ...item })));
    } catch (loadError) {
      setError(loadError.response?.data?.error?.message || 'Unable to load this order.');
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [id]);
  useEffect(() => { discoverLocalPrinters().then(setAvailablePrinters).catch(() => {}); }, []);

  async function changeStatus(status) {
    setWorking(true); setError('');
    try { await api.patch(`/owner/orders/${id}/status`, { shop_id: shop.id, status }); await load(); } catch (statusError) { setError(statusError.response?.data?.error?.message || 'Status could not be updated.'); } finally { setWorking(false); }
  }

  async function saveRevision() {
    setWorking(true); setError('');
    try { await api.patch(`/owner/orders/${id}`, { shop_id: shop.id, items: editItems.map((item) => Object.fromEntries(editableKeys.map((key) => [key, item[key]]).concat([['id', item.id]]))) }); setEditing(false); await load(); } catch (revisionError) { setError(revisionError.response?.data?.error?.message || 'The revised settings could not be saved.'); } finally { setWorking(false); }
  }

  async function markCounterPayment() {
    setWorking(true); setError('');
    try { await api.post(`/owner/orders/${id}/payment/counter`, { shop_id: shop.id }); await load(); } catch (paymentError) { setError(paymentError.response?.data?.error?.message || 'The counter payment could not be recorded.'); } finally { setWorking(false); }
  }

  async function markUpiPayment() {
    setWorking(true); setError('');
    try { await api.post(`/owner/orders/${id}/payment/upi`, { shop_id: shop.id }); await load(); } catch (paymentError) { setError(paymentError.response?.data?.error?.message || 'The UPI payment could not be recorded.'); } finally { setWorking(false); }
  }

  const canCancel = order && !['completed', 'cancelled'].includes(order.status);
  const next = null;
  if (loading) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  if (!order) return <div className="p-10 text-center text-red-600">{error || 'Order not found.'}</div>;
  return <div className="mx-auto max-w-6xl px-6 py-8 lg:px-10"><div className="no-print flex items-center gap-3"><button onClick={() => navigate('/owner/orders')} className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-ink"><ArrowLeft size={19} /></button><Link to="/owner/orders" className="text-sm font-medium text-slate-500 hover:text-ink">Back to orders</Link></div><div className="mt-7 flex flex-wrap items-start justify-between gap-4"><div><div className="text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">{shop?.name}</div><div className="mt-2 flex items-center gap-3"><h1 className="text-3xl font-bold tracking-tight text-ink">{order.order_number}</h1><StatusBadge status={order.status === 'completed' ? 'completed' : order.status === 'cancelled' ? 'cancelled' : 'new'} /></div><p className="mt-2 text-sm text-slate-500">Submitted {formatDate(order.submitted_at)} by {order.customer_name}</p></div><div className="no-print flex flex-wrap gap-2">{next && <button disabled={working} onClick={() => changeStatus(next)} className="rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Mark {statusLabel(next)}</button>}{canCancel && <button disabled={working} onClick={() => changeStatus('cancelled')} className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">Cancel</button>}</div></div>{error && <div className="no-print mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{receipt && <section className="no-print mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><div className="flex items-start justify-between gap-4"><div><div className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Digital receipt</div><h2 className="mt-2 text-lg font-bold text-emerald-950">Print request successful</h2><p className="mt-1 text-sm text-emerald-800">{receipt.fileName} was sent to the browser print dialog.</p></div><Check className="text-emerald-600" size={22} /></div><div className="mt-4 grid gap-3 text-xs text-emerald-900 sm:grid-cols-3"><Info label="Order" value={order.order_number} /><Info label="Amount" value={formatINR(order.revised_total ?? order.estimated_total)} /><Info label="Time" value={formatDate(receipt.printedAt)} /></div><p className="mt-4 text-xs leading-5 text-emerald-800">This receipt confirms the browser print request. The physical printer’s completion is confirmed at the counter.</p></section>}<div className="mt-8 grid gap-5 lg:grid-cols-[1.35fr_0.65fr]"><div className="space-y-5"><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><div><h2 className="font-semibold text-ink">Documents and print settings</h2><p className="no-print mt-1 text-xs text-slate-500">The selected settings are sent to Printoo Bridge. Use the printer setup page to choose automatic B&W and colour routing.</p></div>{!editing && <button onClick={() => setEditing(true)} className="no-print inline-flex items-center gap-2 text-sm font-semibold text-brand-700"><Pencil size={15} /> Edit</button>}</div><div className="mt-4 space-y-4">{(editing ? editItems : order.items).map((item, index) => { const file = order.files.find((entry) => entry.id === order.items[index]?.order_file_id); const printerName = printerOverrides[item.id] || ''; return <ItemCard key={item.id} item={item} file={file} editing={editing} printers={availablePrinters} printerName={printerName} onPrinterChange={(value) => setPrinterOverrides((current) => ({ ...current, [item.id]: value }))} onChange={(key, value) => setEditItems((items) => items.map((entry) => entry.id === item.id ? { ...entry, [key]: value } : entry))} onPrint={() => printDocument(id, file.id, file.original_name, shop.id, { ...item, printer_name: printerName }, setError, () => { const completedAt = new Date().toISOString(); setReceipt({ fileName: file.original_name, printedAt: completedAt }); setOrder((current) => ({ ...current, status: 'completed', completed_at: completedAt })); })} />; })}</div>{editing && <div className="no-print mt-5 flex justify-end gap-2"><button onClick={() => { setEditing(false); setEditItems(order.items.map((item) => ({ ...item }))); }} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600"><X size={15} className="mr-1 inline" /> Cancel</button><button disabled={working} onClick={saveRevision} className="rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} className="mr-1 inline" /> Save revised settings</button></div>}</section><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Order timeline</h2><div className="mt-4 space-y-4">{(order.status_history ?? []).map((event, index) => <div key={`${event.created_at}-${index}`} className="flex gap-3"><div className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Check size={14} /></div><div><div className="text-sm font-medium text-ink">{statusLabel(event.to_status)}</div><div className="mt-1 text-xs text-slate-400">{formatDate(event.created_at)}{event.note ? ` · ${event.note}` : ''}</div></div></div>)}</div></section></div><aside className="space-y-5"><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Customer</h2><div className="mt-4 space-y-3 text-sm"><Info label="Name" value={order.customer_name} /><Info label="Mobile" value={order.customer_mobile} /><Info label="Email" value={order.customer_email || 'Not provided'} /><Info label="Collection" value={order.collection_preference || 'Not specified'} /><Info label="Instructions" value={order.special_instructions || 'None'} /></div></section><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-semibold text-ink">Price and payment</h2><div className="mt-4 space-y-3 text-sm"><Info label="Original price" value={formatINR(order.original_total ?? order.estimated_total)} /><Info label="Current price" value={formatINR(order.revised_total ?? order.locked_total)} /><Info label="Payment" value={`${order.payment_method} · ${order.payment_status}`} />{order.payment_method === 'counter' && order.payment_status !== 'paid' && <button disabled={working} onClick={markCounterPayment} className="no-print mt-2 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{working ? 'Saving…' : 'Mark payment received'}</button>}{order.payment_method === 'online' && order.payment_status !== 'paid' && <button disabled={working} onClick={markUpiPayment} className="no-print mt-2 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{working ? 'Saving…' : 'Mark UPI payment received'}</button>}</div></section></aside></div></div>;
}

async function printDocument(orderId, fileId, fileName, shopId, settings, setError, onPrinted) {
  try {
    const { data: documentBlob } = await api.get(`/owner/orders/${orderId}/files/${fileId}/print?shop_id=${encodeURIComponent(shopId)}`, { responseType: 'blob' });
    const printAgentResult = await tryPrintWithAgent(documentBlob, fileName, settings);
    if (printAgentResult === 'printed') {
      onPrinted();
      return;
    }
    if (printAgentResult === 'failed') return;
    const objectUrl = URL.createObjectURL(documentBlob);
    const printFrame = document.createElement('iframe');
    printFrame.title = `Printoo print frame for ${fileName}`;
    printFrame.setAttribute('aria-hidden', 'true');
    printFrame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
    printFrame.onload = () => window.setTimeout(() => {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
      onPrinted();
    }, documentBlob.type.startsWith('image/') ? 250 : 900);
    if (documentBlob.type.startsWith('image/')) {
      const paper = ({ a4: 'A4', a3: 'A3', legal: 'Legal' })[settings?.paper_size] || 'A4';
      const orientation = settings?.orientation === 'landscape' ? 'landscape' : 'portrait';
      printFrame.srcdoc = `<!doctype html><html><head><title>${fileName}</title><style>@page{size:${paper} ${orientation};margin:0}html,body{margin:0;min-height:100%;display:grid;place-items:center;background:#fff}img{display:block;max-width:100%;max-height:100vh;width:auto;height:auto;object-fit:contain}</style></head><body><img src="${objectUrl}" alt="${fileName.replace(/"/g, '')}"></body></html>`;
    } else printFrame.src = objectUrl;
    document.body.appendChild(printFrame);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    window.setTimeout(() => printFrame.remove(), 60_000);
  } catch (printError) {
    setError(printError.response?.data?.error?.message || 'The document could not be prepared for printing.');
  }
}

async function tryPrintWithAgent(documentBlob, fileName, settings) {
  const agentUrl = import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:8787';
  const payload = {
    file_name: fileName,
    printer_name: settings?.printer_name || '',
    mime_type: documentBlob.type || 'application/octet-stream',
    data_base64: arrayBufferToBase64(await documentBlob.arrayBuffer()),
    settings: {
      copies: Number(settings?.copies || 1),
      color_mode: settings?.color_mode === 'color' ? 'color' : 'bw',
      sides: settings?.sides === 'double' ? 'double' : 'single',
      paper_size: settings?.paper_size || 'a4',
      orientation: settings?.orientation || 'portrait',
      page_selection: settings?.page_selection || 'all'
    }
  };
  let token = window.localStorage.getItem('printoo-print-agent-token') || '';
  try {
    let response = await sendToPrintAgent(agentUrl, payload, token);
    if (response.status === 401) {
      token = window.prompt('Enter the Printoo print agent token shown in its terminal:')?.trim() || '';
      if (!token) return 'failed';
      window.localStorage.setItem('printoo-print-agent-token', token);
      response = await sendToPrintAgent(agentUrl, payload, token);
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      window.alert(body.error || 'The Printoo desktop agent could not submit this job to the printer.');
      return 'failed';
    }
    return 'printed';
  } catch {
    // The agent is optional during rollout. Keep the existing browser print fallback
    // when the owner has not installed or started the local service yet.
    return 'unavailable';
  }
}

async function sendToPrintAgent(agentUrl, payload, token) {
  const accessToken = await getAccessToken();
  return fetch(`${agentUrl}/print`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Printoo-Agent-Token': token } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    body: JSON.stringify(payload)
  });
}

function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  return window.btoa(binary);
}

function ItemCard({ item, file, editing, onChange, onPrint, printers, printerName, onPrinterChange }) { return <div className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-semibold text-ink">{file?.original_name || item.description}</div><div className="mt-1 text-xs text-slate-400">{file?.page_count ? `${file.page_count} pages` : 'Page count unavailable'} · {formatINR(item.line_total)}</div></div>{file && !file.deleted_at && <button onClick={onPrint} className="no-print inline-flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100"><Printer size={14} /> Print document</button>}{file?.deleted_at && <span className="no-print rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">Document deleted</span>}</div>{printers?.length > 0 && <label className="no-print mt-4 block text-xs font-semibold text-slate-600">Printer override<select className="input mt-2" value={printerName} onChange={(event) => onPrinterChange(event.target.value)}><option value="">Automatic B&W/colour routing</option>{printers.map((printer) => <option key={printer.name} value={printer.name}>{printer.name}</option>)}</select></label>}{editing ? <div className="mt-4 grid gap-3 sm:grid-cols-2"><EditSelect label="Colour" value={item.color_mode} onChange={(value) => onChange('color_mode', value)} options={[["bw", "Black & white"], ["color", "Colour"]]} /><EditSelect label="Sides" value={item.sides} onChange={(value) => onChange('sides', value)} options={[["single", "Single-sided"], ["double", "Double-sided"]]} /><EditSelect label="Paper size" value={item.paper_size} onChange={(value) => onChange('paper_size', value)} options={[["a4", "A4"], ["a3", "A3"], ["legal", "Legal"]]} /><EditSelect label="Orientation" value={item.orientation} onChange={(value) => onChange('orientation', value)} options={[["portrait", "Portrait"], ["landscape", "Landscape"]]} /><EditField label="Copies" type="number" min="1" max="100" value={item.copies} onChange={(event) => onChange('copies', Number(event.target.value))} /><EditField label="Page selection" value={item.page_selection} onChange={(event) => onChange('page_selection', event.target.value)} /></div> : <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4"><Mini label="Copies" value={item.copies} /><Mini label="Colour" value={item.color_mode === 'bw' ? 'B&W' : 'Colour'} /><Mini label="Sides" value={item.sides === 'double' ? 'Double' : 'Single'} /><Mini label="Paper" value={item.paper_size.toUpperCase()} /></div>}</div>; }

async function discoverLocalPrinters() {
  const token = window.localStorage.getItem('printoo-print-agent-token');
  if (!token) return [];
  const agentUrl = import.meta.env.VITE_PRINT_AGENT_URL || 'http://127.0.0.1:8787';
  const response = await fetch(`${agentUrl}/printers`, { headers: { 'X-Printoo-Agent-Token': token } });
  if (!response.ok) return [];
  const data = await response.json();
  return data.printers ?? [];
}
function EditSelect({ label, value, onChange, options }) { return <label className="text-sm font-medium text-slate-700">{label}<select className="input mt-2" value={value} onChange={(event) => onChange(event.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>; }
function EditField({ label, ...props }) { return <label className="text-sm font-medium text-slate-700">{label}<input className="input mt-2" {...props} /></label>; }
function Mini({ label, value }) { return <div className="rounded-lg bg-slate-50 p-2.5"><div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div><div className="mt-1 font-semibold capitalize text-ink">{value}</div></div>; }
function Info({ label, value }) { return <div><div className="text-xs uppercase tracking-wider text-slate-400">{label}</div><div className="mt-1 break-words font-medium capitalize text-ink">{value}</div></div>; }
