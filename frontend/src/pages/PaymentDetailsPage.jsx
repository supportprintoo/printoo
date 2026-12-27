import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, LoaderCircle, Save } from 'lucide-react';
import { api } from '../services/api.js';
import { getPrimaryShop } from '../services/owner.js';

export function PaymentDetailsPage() {
  const [shop, setShop] = useState(null);
  const [upiId, setUpiId] = useState('');
  const [qrCode, setQrCode] = useState(null);
  const [hasQr, setHasQr] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const currentShop = await getPrimaryShop();
        if (!currentShop) throw new Error('Create your shop before adding payment details.');
        const { data } = await api.get(`/owner/payment-details?shop_id=${currentShop.id}`);
        if (!active) return;
        setShop(currentShop);
        setUpiId(data.payment_details?.upi_id || '');
        setHasQr(Boolean(data.payment_details?.has_qr_code));
      } catch (loadError) {
        if (active) setError(loadError.response?.data?.error?.message || loadError.message || 'Unable to load payment details.');
      } finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, []);

  async function save(event) {
    event.preventDefault();
    if (!shop) return;
    setSaving(true); setSaved(false); setError('');
    const formData = new FormData(event.currentTarget);
    formData.set('method', 'upi');
    try {
      const { data } = await api.put(`/owner/payment-details?shop_id=${shop.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setHasQr(Boolean(data.payment_details?.has_qr_code));
      setSaved(true);
    } catch (saveError) {
      setError(saveError.response?.data?.error?.message || 'Payment details could not be saved.');
    } finally { setSaving(false); }
  }

  if (loading) return <Loading />;
  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="animate-fade-up max-w-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/20"><Banknote size={23} /></div><div className="mt-6 text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">{shop?.name || 'Shop'} payments</div><h1 className="mt-2 text-3xl font-black tracking-tight text-ink">Payment details</h1><p className="mt-2 leading-7 text-slate-500">Keep your UPI receiving details ready for customers who choose to pay online.</p></div>{error && <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{saved && <div className="mt-8 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17} /> Payment details saved.</div>}<form onSubmit={save} className="animate-fade-up mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm leading-6 text-brand-900">Customers are sent to their installed UPI app with the order amount and this ID filled in. You verify settlement in your own UPI app before marking an order paid.</div><label className="mt-6 block text-sm font-semibold text-slate-700">UPI ID<input className="input mt-2" name="upi_id" value={upiId} onChange={(event) => setUpiId(event.target.value.trim())} placeholder="your-shop@upi" required autoComplete="off" /></label><p className="mt-2 text-xs text-slate-500">Example: brightprints@oksbi or 9876543210@ybl</p><label className="mt-6 block text-sm font-semibold text-slate-700">Payment QR image <input className="input mt-2" type="file" name="qr_code" accept=".png,.jpg,.jpeg,image/png,image/jpeg" onChange={(event) => setQrCode(event.target.files?.[0] || null)} /></label><p className="mt-2 text-xs text-slate-500">Optional PNG/JPG up to 5 MB. {hasQr && !qrCode ? 'A QR image is already stored.' : ''}</p><div className="mt-8 flex justify-end"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:opacity-50">{saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}{saving ? 'Saving…' : 'Save payment details'}</button></div></form></div>;
}

function Loading() { return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>; }
