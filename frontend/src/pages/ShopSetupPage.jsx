import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Store } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { api } from '../services/api.js';
import { supabase } from '../lib/supabase.js';

export function ShopSetupPage() {
  const [createdShop, setCreatedShop] = useState(null);
  const [existingShops, setExistingShops] = useState([]);
  const [error, setError] = useState('');
  const { register, watch, formState: { isSubmitting } } = useForm();
  const slug = watch('slug', 'your-shop');

  useEffect(() => {
    api.get('/shops/mine').then(({ data }) => setExistingShops(data.memberships ?? [])).catch(() => {});
  }, []);

  async function onFormSubmit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!String(values.name || '').trim()) {
      setError('Enter your shop name.');
      return;
    }
    if (!String(values.slug || '').trim()) {
      setError('Choose a shop URL slug.');
      return;
    }
    await submit(values);
  }

  async function submit(values) {
    setError('');
    try {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setError('Your owner session has expired. Please sign in again, then return to shop setup.');
          return;
        }
      }
      const { data } = await api.post('/shops', values);
      setCreatedShop(data.shop);
      setExistingShops((current) => [...current, { role: 'owner', shops: data.shop }]);
    } catch (submitError) {
      const apiError = submitError.response?.data?.error;
      setError(apiError?.message || (submitError.response ? `Shop creation failed with HTTP ${submitError.response.status}.` : 'The API could not be reached. Please refresh and try again.'));
    }
  }

  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="max-w-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white"><Store size={23} /></div><h1 className="mt-6 text-3xl font-bold tracking-tight text-ink">Set up your shop</h1><p className="mt-2 leading-7 text-slate-500">This information is public on your shop page. After setup, configure pricing and download your permanent QR poster.</p></div>{createdShop ? <Success shop={createdShop} /> : <form onSubmit={onFormSubmit} className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="grid gap-5 sm:grid-cols-2"><Field label="Shop name" placeholder="Bright Prints" {...register('name')} /><Field label="Shop URL slug" placeholder="bright-prints" {...register('slug')} /></div><p className="mt-2 text-xs text-slate-500">Customer URL preview: <span className="font-medium text-slate-700">/shop/{slug || 'your-shop'}</span></p><div className="mt-5"><Field label="Address" placeholder="12 Market Road, Bengaluru" {...register('address')} /></div><div className="mt-5 grid gap-5 sm:grid-cols-2"><Field label="Phone" placeholder="+91 98765 43210" {...register('phone')} /><Field label="Public email" type="email" placeholder="hello@example.com" {...register('email')} /></div>{error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}<div className="mt-8 flex justify-end"><button type="submit" disabled={isSubmitting} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{isSubmitting ? 'Creating shop…' : 'Create shop'}</button></div></form>}{existingShops.length > 0 && <div className="mt-10"><h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">Your shops</h2><div className="mt-3 space-y-3">{existingShops.map((membership) => <div key={membership.shops.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"><div><div className="font-semibold text-ink">{membership.shops.name}</div><div className="mt-1 text-sm text-slate-500">/shop/{membership.shops.slug} · {membership.role}</div></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-700">{membership.shops.status}</span></div>)}</div></div>}</div>;
}

function Success({ shop }) { return <div className="mt-10 rounded-2xl border border-emerald-200 bg-emerald-50 p-6"><div className="flex gap-3"><CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" /><div><h2 className="font-semibold text-emerald-950">{shop.name} is ready</h2><p className="mt-1 text-sm leading-6 text-emerald-800">Your permanent shop URL is available now. Configure pricing, then use the QR code page to print customer signage.</p><a className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 underline" href={`/shop/${shop.slug}`} target="_blank" rel="noreferrer">Open shop URL <ExternalLink size={15} /></a></div></div></div>; }

const Field = ({ label, error, ...props }) => <div><label className="mb-2 block text-sm font-medium text-slate-700">{label}</label><input className="input" {...props} />{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div>;
