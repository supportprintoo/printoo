import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, FilePlus2, LoaderCircle, Store, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';

const statusCopy = { new: 'Document reached shop', completed: 'Print done', cancelled: 'Order cancelled' };
const baseSettings = { copies: 1, color_mode: 'bw', sides: 'single', paper_size: 'a4', orientation: 'portrait', page_selection: 'all', page_count: 1 };

export function OrderTrackingPage() {
  const { token } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addMessage, setAddMessage] = useState('');
  const addInputRef = useRef(null);
  const load = useCallback(() => api.get(`/orders/${token}/status`).then(({ data }) => setOrder(data.order)).catch(() => setError('This tracking link is invalid or has expired.')), [token]);

  useEffect(() => { let active = true; const refresh = () => load().catch(() => { if (active) setError('This tracking link is invalid or has expired.'); }); refresh(); const interval = setInterval(refresh, 5000); return () => { active = false; clearInterval(interval); }; }, [load]);

  async function deleteDocuments() {
    if (!window.confirm('Delete all uploaded documents now? Your order and payment records will remain.')) return;
    setDeleteBusy(true); setDeleteMessage('');
    try { const { data } = await api.delete(`/orders/${token}/documents`); setDeleteMessage(`${data.deleted_count} document${data.deleted_count === 1 ? '' : 's'} deleted.`); await load(); } catch (deleteError) { setDeleteMessage(deleteError.response?.data?.error?.message || 'Documents could not be deleted. Please try again.'); } finally { setDeleteBusy(false); }
  }

  async function addDocuments(fileList) {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    const activeCount = (order?.order_files ?? []).filter((file) => !file.deleted_at).length;
    const availableSlots = Math.max(0, 10 - activeCount);
    if (!availableSlots) { setAddMessage('This order already has the maximum of 10 documents.'); return; }
    const selected = files.slice(0, availableSlots);
    setAddBusy(true); setAddMessage('');
    const formData = new FormData();
    formData.append('items', JSON.stringify(selected.map(() => ({ ...baseSettings }))));
    selected.forEach((file) => formData.append('documents', file));
    try {
      const { data } = await api.post(`/orders/${token}/files`, formData);
      setAddMessage(`${data.added_count} document${data.added_count === 1 ? '' : 's'} added to this order.`);
      await load();
    } catch (addError) {
      setAddMessage(addError.response?.data?.error?.message || 'Documents could not be added. Please try again.');
    } finally { setAddBusy(false); if (addInputRef.current) addInputRef.current.value = ''; }
  }

  if (error) return <div className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="text-xl font-bold text-ink">{error}</h1><Link to="/" className="mt-4 inline-block text-sm font-semibold text-brand-700">Back to Printoo</Link></div></div>;
  if (!order) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  // Keep the tracking page render-safe if a legacy order is missing its hydrated shop relation.
  const shop = order.shops || { name: 'Printoo shop' };
  const activeDocuments = (order.order_files ?? []).filter((file) => !file.deleted_at);
  const visibleStatus = order.status === 'completed' ? 'completed' : order.status === 'cancelled' ? 'cancelled' : 'new';
  return <div className="min-h-screen bg-slate-50"><header className="border-b border-slate-200 bg-white px-5 py-5"><div className="mx-auto flex max-w-xl items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white"><Store size={18} /></div><div className="font-bold text-ink">{shop.name}</div></div></header><main className="mx-auto max-w-xl px-5 py-10"><div className="rounded-3xl bg-white p-6 shadow-soft sm:p-8"><div className="flex items-center justify-between"><div><div className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Order tracking</div><h1 className="mt-2 text-2xl font-bold text-ink">{order.order_number}</h1></div><CheckCircle2 className="text-emerald-500" size={28} /></div><div className="mt-8 rounded-2xl bg-brand-50 p-5"><div className="flex items-center gap-3"><Clock3 className="text-brand-600" size={19} /><span className="font-semibold text-brand-900">{statusCopy[visibleStatus]}</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-brand-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${statusProgress(visibleStatus)}%` }} /></div><div className="mt-3 flex justify-between text-[11px] font-semibold text-brand-700"><span>Document reached shop</span><span>Print done</span></div></div><div className="mt-7 grid grid-cols-2 gap-3"><Info label="Estimated amount" value={formatINR(order.estimated_total)} /><Info label="Payment" value={order.payment_status} /><Info label="Submitted" value={new Date(order.submitted_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} /><Info label="Shop" value={shop.name} /></div>{order.status === 'completed' && <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Digital receipt</div><h2 className="mt-2 font-semibold text-emerald-950">Print request completed</h2><p className="mt-1 text-xs leading-5 text-emerald-800">Order {order.order_number} was marked completed by the shop.</p><div className="mt-3 grid grid-cols-2 gap-3 text-xs text-emerald-900"><Info label="Amount" value={formatINR(order.estimated_total)} /><Info label="Completed" value={order.completed_at ? new Date(order.completed_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now'} /></div></section>}<section className="mt-6 rounded-2xl border border-slate-200 p-4"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-ink">Documents</h2><p className="mt-1 text-xs leading-5 text-slate-500">{activeDocuments.length ? 'Your uploaded files remain private. You can delete them manually when you no longer need them.' : 'Your uploaded documents have been deleted.'}</p></div><Trash2 className={activeDocuments.length ? 'text-brand-600' : 'text-slate-300'} size={19} /></div><label className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-brand-200 px-4 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"><FilePlus2 size={16} />{addBusy ? 'Adding documents…' : 'Add more documents'}<input ref={addInputRef} type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className="hidden" disabled={addBusy || order.status === 'completed'} onChange={(event) => addDocuments(event.target.files)} /></label>{order.status === 'completed' && <p className="mt-2 text-xs text-slate-400">Printing is complete; additional documents require a new order.</p>}{activeDocuments.length > 0 && <button disabled={deleteBusy} onClick={deleteDocuments} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={16} />{deleteBusy ? 'Deleting documents…' : 'Delete documents now'}</button>}{(deleteMessage || addMessage) && <p className="mt-3 text-xs font-medium text-slate-600">{deleteMessage || addMessage}</p>}</section>{order.payment_method === 'online' && order.payment_status !== 'paid' && <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-4"><div className="text-sm font-semibold text-brand-900">Pay online securely</div><p className="mt-1 text-xs leading-5 text-brand-800">Your payment is confirmed by Razorpay after the provider verifies the bank transaction. No shopkeeper confirmation is needed.</p><button disabled={paymentBusy} onClick={() => payViaRazorpay(token, order, setPaymentBusy, setPaymentMessage, load)} className="mt-4 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{paymentBusy ? 'Opening secure checkout…' : `Pay ${formatINR(order.estimated_total)} online`}</button>{paymentMessage && <p className="mt-3 text-xs font-medium text-brand-800">{paymentMessage}</p>}</div>}<p className="mt-7 text-xs leading-5 text-slate-400">Keep this private tracking link. It is the only way to view this order without signing in.</p></div></main></div>;
}

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Secure checkout could not be loaded.'));
    document.body.appendChild(script);
  });
}

async function payViaRazorpay(token, order, setBusy, setMessage, reload) {
  setBusy(true); setMessage('');
  try {
    const { data } = await api.post(`/orders/${token}/payments/razorpay`);
    await loadRazorpayScript();
    const payment = data.payment;
    const checkout = new window.Razorpay({
      key: payment.key_id,
      amount: payment.amount,
      currency: payment.currency,
      name: 'Printoo',
      description: `Print order ${payment.order_number}`,
      order_id: payment.razorpay_order_id,
      prefill: { name: payment.customer_name || order.customer_name, email: payment.customer_email || order.customer_email || '', contact: payment.customer_mobile || order.customer_mobile || '' },
      handler: async (response) => {
        try {
          const verified = await api.post(`/orders/${token}/payments/razorpay/verify`, response);
          setMessage(verified.data.payment.status === 'paid' ? 'Payment confirmed automatically.' : 'Payment is pending provider confirmation.');
          await reload();
        } catch (error) {
          setMessage(error.response?.data?.error?.message || 'Payment was received by checkout but could not be verified yet.');
        } finally { setBusy(false); }
      }
    });
    checkout.on('payment.failed', () => { setMessage('Payment failed or was cancelled. No payment was marked as paid.'); setBusy(false); });
    checkout.open();
  } catch (error) {
    setMessage(error.response?.data?.error?.message || error.message || 'Online payment is unavailable right now.');
    setBusy(false);
  }
}

function Info({ label, value }) { return <div className="rounded-xl bg-white p-3"><div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div><div className="mt-1 truncate text-sm font-semibold capitalize text-ink">{value}</div></div>; }
function statusProgress(status) { return ({ new: 50, completed: 100, cancelled: 100 })[status] || 50; }
function formatINR(amount) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount); }
