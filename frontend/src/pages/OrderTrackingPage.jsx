import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, LoaderCircle, Store, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';

const statusCopy = { new: 'Order received', accepted: 'Shop accepted your order', printing: 'Your documents are being printed', ready: 'Ready for collection', completed: 'Order completed', cancelled: 'Order cancelled' };

export function OrderTrackingPage() {
  const { token } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState('');
  const load = useCallback(() => api.get(`/orders/${token}/status`).then(({ data }) => setOrder(data.order)).catch(() => setError('This tracking link is invalid or has expired.')), [token]);

  useEffect(() => { let active = true; const refresh = () => load().catch(() => { if (active) setError('This tracking link is invalid or has expired.'); }); refresh(); const interval = setInterval(refresh, 15000); return () => { active = false; clearInterval(interval); }; }, [load]);

  async function deleteDocuments() {
    if (!window.confirm('Delete all uploaded documents now? Your order and payment records will remain.')) return;
    setDeleteBusy(true); setDeleteMessage('');
    try { const { data } = await api.delete(`/orders/${token}/documents`); setDeleteMessage(`${data.deleted_count} document${data.deleted_count === 1 ? '' : 's'} deleted.`); await load(); } catch (deleteError) { setDeleteMessage(deleteError.response?.data?.error?.message || 'Documents could not be deleted. Please try again.'); } finally { setDeleteBusy(false); }
  }

  if (error) return <div className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="text-xl font-bold text-ink">{error}</h1><Link to="/" className="mt-4 inline-block text-sm font-semibold text-brand-700">Back to Printoo</Link></div></div>;
  if (!order) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  const shop = order.shops;
  const activeDocuments = (order.order_files ?? []).filter((file) => !file.deleted_at);
  const earliestExpiry = activeDocuments.map((file) => file.expires_at).sort()[0];
  return <div className="min-h-screen bg-slate-50"><header className="border-b border-slate-200 bg-white px-5 py-5"><div className="mx-auto flex max-w-xl items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white"><Store size={18} /></div><div className="font-bold text-ink">{shop.name}</div></div></header><main className="mx-auto max-w-xl px-5 py-10"><div className="rounded-3xl bg-white p-6 shadow-soft sm:p-8"><div className="flex items-center justify-between"><div><div className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Order tracking</div><h1 className="mt-2 text-2xl font-bold text-ink">{order.order_number}</h1></div><CheckCircle2 className="text-emerald-500" size={28} /></div><div className="mt-8 rounded-2xl bg-brand-50 p-5"><div className="flex items-center gap-3"><Clock3 className="text-brand-600" size={19} /><span className="font-semibold text-brand-900">{statusCopy[order.status] || order.status}</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-brand-100"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${statusProgress(order.status)}%` }} /></div></div><div className="mt-7 grid grid-cols-2 gap-3"><Info label="Estimated amount" value={formatINR(order.estimated_total)} /><Info label="Payment" value={order.payment_status} /><Info label="Submitted" value={new Date(order.submitted_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} /><Info label="Auto-delete" value={earliestExpiry ? new Date(earliestExpiry).toLocaleString('en-IN', { timeStyle: 'short' }) : 'Deleted'} /><Info label="Shop" value={shop.name} /></div><section className="mt-6 rounded-2xl border border-slate-200 p-4"><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-ink">Document privacy</h2><p className="mt-1 text-xs leading-5 text-slate-500">{activeDocuments.length ? 'Your uploaded files remain private until their selected expiry time.' : 'Your uploaded documents have been deleted.'}</p></div><Trash2 className={activeDocuments.length ? 'text-brand-600' : 'text-slate-300'} size={19} /></div>{activeDocuments.length > 0 && <button disabled={deleteBusy} onClick={deleteDocuments} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={16} />{deleteBusy ? 'Deleting documents…' : 'Delete documents now'}</button>}{deleteMessage && <p className="mt-3 text-xs font-medium text-slate-600">{deleteMessage}</p>}</section>{order.payment_method === 'online' && order.payment_status !== 'paid' && <div className="mt-6 rounded-2xl border border-brand-100 bg-brand-50 p-4"><div className="text-sm font-semibold text-brand-900">Complete online payment</div><p className="mt-1 text-xs leading-5 text-brand-800">Your order remains pending until Printoo verifies the payment with Razorpay.</p><button disabled={paymentBusy} onClick={() => payOnline(token, shop, setPaymentBusy, setPaymentMessage, load)} className="mt-4 w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{paymentBusy ? 'Opening secure checkout…' : `Pay ${formatINR(order.estimated_total)} online`}</button>{paymentMessage && <p className="mt-3 text-xs font-medium text-brand-800">{paymentMessage}</p>}</div>}<p className="mt-7 text-xs leading-5 text-slate-400">Keep this private tracking link. It is the only way to view this order without signing in.</p></div></main></div>;
}

async function payOnline(token, shop, setBusy, setMessage, reload) {
  setBusy(true); setMessage('');
  try {
    const { data } = await api.post(`/orders/${token}/payments/razorpay`);
    await loadRazorpayScript();
    const checkout = new window.Razorpay({ key: data.payment.key_id, amount: data.payment.amount, currency: data.payment.currency, name: 'Printoo', description: `Print order for ${shop.name}`, order_id: data.payment.razorpay_order_id, prefill: { name: data.payment.customer_name, email: data.payment.customer_email || undefined, contact: data.payment.customer_mobile }, handler: async (response) => { try { await api.post(`/orders/${token}/payments/razorpay/verify`, response); setMessage('Payment verified.'); await reload(); } catch (error) { setMessage(error.response?.data?.error?.message || 'Payment verification is still pending. Refresh this page shortly.'); } } });
    checkout.on('payment.failed', () => setMessage('Payment failed or was cancelled. You can try again.'));
    checkout.open();
  } catch (error) { setMessage(error.response?.data?.error?.message || 'Online checkout is unavailable right now.'); } finally { setBusy(false); }
}

function loadRazorpayScript() { if (window.Razorpay) return Promise.resolve(); return new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = 'https://checkout.razorpay.com/v1/checkout.js'; script.onload = resolve; script.onerror = () => reject(new Error('Razorpay checkout could not be loaded.')); document.body.appendChild(script); }); }
function Info({ label, value }) { return <div className="rounded-xl bg-white p-3"><div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div><div className="mt-1 truncate text-sm font-semibold capitalize text-ink">{value}</div></div>; }
function statusProgress(status) { return ({ new: 18, accepted: 38, printing: 62, ready: 82, completed: 100, cancelled: 100 })[status] || 18; }
function formatINR(amount) { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount); }
