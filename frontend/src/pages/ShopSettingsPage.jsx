import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, LoaderCircle, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { getPrimaryShop } from '../services/owner.js';

export function ShopSettingsPage() {
  const { user } = useAuth();
  const [shop, setShop] = useState(null);
  const [form, setForm] = useState({ name: '', slug: '', address: '', phone: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getPrimaryShop().then((currentShop) => {
      setShop(currentShop);
      if (currentShop) setForm({ name: currentShop.name || '', slug: currentShop.slug || '', address: currentShop.address || '', phone: currentShop.phone || '' });
    }).catch((loadError) => setError(loadError.response?.data?.error?.message || 'Unable to load shop details.')).finally(() => setLoading(false));
  }, []);

  function update(key, value) { setForm((current) => ({ ...current, [key]: key === 'slug' ? normalizeUsername(value) : value })); setSaved(false); }

  async function save(event) {
    event.preventDefault();
    if (!shop) return;
    setSaving(true); setSaved(false); setError('');
    try {
      const { data } = await api.patch(`/shops/${shop.id}`, { shop_id: shop.id, ...form, email: user?.email || '' });
      setShop(data.shop);
      setForm({ name: data.shop.name || '', slug: data.shop.slug || '', address: data.shop.address || '', phone: data.shop.phone || '' });
      setSaved(true);
    } catch (saveError) {
      setError(saveError.response?.data?.error?.message || 'Shop details could not be saved.');
    } finally { setSaving(false); }
  }

  if (loading) return <Loading />;
  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="animate-fade-up max-w-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/20"><Building2 size={23} /></div><div className="mt-6 text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">Shop workspace</div><h1 className="mt-2 text-3xl font-black tracking-tight text-ink">Edit shop details</h1><p className="mt-2 leading-7 text-slate-500">Update the public information customers see. Your username powers the permanent shop link.</p></div>{error && <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{saved && <div className="mt-8 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17} /> Shop details saved.</div>}<form onSubmit={save} className="animate-fade-up mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-soft sm:p-9"><div className="grid gap-5 sm:grid-cols-2"><Field label="Shop name" value={form.name} onChange={(event) => update('name', event.target.value)} required /><Field label="Username" value={form.slug} onChange={(event) => update('slug', event.target.value)} required /><p className="-mt-3 text-xs text-slate-500 sm:col-span-2">Unique customer link: <span className="font-semibold text-brand-700">/shop/{form.slug || 'your-username'}</span></p><Field label="Address" value={form.address} onChange={(event) => update('address', event.target.value)} className="sm:col-span-2" /><Field label="Phone" value={form.phone} onChange={(event) => update('phone', event.target.value)} /><Field label="Account email" value={user?.email || ''} readOnly className="bg-slate-50 text-slate-500" /></div><div className="mt-8 flex justify-end"><button disabled={saving || !shop} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:opacity-50">{saving ? <LoaderCircle size={17} className="animate-spin" /> : <Save size={17} />}{saving ? 'Saving…' : 'Save shop details'}</button></div></form></div>;
}

function Field({ label, className = '', ...props }) { return <label className={`block text-sm font-semibold text-slate-700 ${className}`}>{label}<input className="input mt-2" {...props} /></label>; }
function normalizeUsername(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '').slice(0, 60); }
function Loading() { return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>; }
