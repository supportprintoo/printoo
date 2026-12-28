import { useEffect, useState } from 'react';
import { CheckCircle2, CircleDollarSign, LoaderCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { extractShop } from '../services/owner.js';

const ruleCatalog = [
  { key: 'bw_single', label: 'B&W single-sided', unit: 'page', hint: 'Charged per printed page' },
  { key: 'bw_double', label: 'B&W double-sided', unit: 'sheet', hint: 'Charged per sheet' },
  { key: 'color_single', label: 'Colour single-sided', unit: 'page', hint: 'Charged per printed page' },
  { key: 'color_double', label: 'Colour double-sided', unit: 'sheet', hint: 'Charged per sheet' },
  { key: 'paper_a3_additional', label: 'A3 additional charge', unit: 'sheet', hint: 'Optional surcharge per sheet' },
  { key: 'paper_legal_additional', label: 'Legal additional charge', unit: 'sheet', hint: 'Optional surcharge per sheet' }
];

export function PricingPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [shop, setShop] = useState(null);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  useEffect(() => {
    let active = true;
    async function loadPricing() {
      try {
        const handedOffShop = location.state?.firstSetup ? location.state.shop : null;
        let currentShop = handedOffShop;
        if (!currentShop) {
          const { data } = await api.get('/auth/me');
          const membership = data.memberships?.find((entry) => entry.role === 'owner');
          currentShop = extractShop(membership);
          if (!currentShop) throw new Error('Your shop could not be loaded. Refresh and try again.');
        }
        const { data } = await api.get(`/owner/pricing?shop_id=${currentShop.id}`);
        if (active) {
          setShop(currentShop);
          setRules(data.pricing ?? []);
          setLoading(false);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.response?.data?.error?.message || loadError.message || 'Unable to load pricing.');
          setLoading(false);
        }
      }
    }
    loadPricing();
    return () => { active = false; };
  }, [location.state]);

  useEffect(() => {
    if (!rules.length) return;
    reset(Object.fromEntries(rules.map((rule) => [rule.service_key, rule.amount])));
  }, [reset, rules]);

  async function submit(values) {
    setError(''); setSaved(false);
    try {
      for (const rule of ruleCatalog) {
        const value = values[rule.key];
        if (value === '' || value === undefined) continue;
        await api.post('/owner/pricing', { shop_id: shop.id, service_key: rule.key, unit: rule.unit, amount: Number(value), enabled: true });
      }
      const { data } = await api.get(`/owner/pricing?shop_id=${shop.id}`);
      setRules(data.pricing ?? []); setSaved(true);
      navigate('/owner', { replace: true, state: { setupComplete: true } });
    } catch (submitError) {
      setError(submitError.response?.data?.error?.message || 'Pricing could not be saved.');
    }
  }

  if (loading) return <div className="grid min-h-screen place-items-center text-slate-500"><LoaderCircle className="animate-spin text-brand-600" /></div>;
  return <div className="mx-auto max-w-4xl px-6 py-10 lg:px-10"><div className="max-w-2xl"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white"><CircleDollarSign size={23} /></div><div className="mt-6 text-sm font-semibold uppercase tracking-[0.16em] text-brand-600">{shop?.name || 'Shop'} pricing</div><h1 className="mt-2 text-3xl font-bold tracking-tight text-ink">Set the rates customers will see.</h1><p className="mt-2 leading-7 text-slate-500">These rules belong only to your shop. Leave a rule blank to keep that print option unavailable until you configure it.</p></div>{error && <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}{saved && <div className="mt-8 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 size={17} /> Pricing saved. New estimates will use these rates.</div>}<form onSubmit={handleSubmit(submit)} className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="divide-y divide-slate-100">{ruleCatalog.map((rule) => <div key={rule.key} className="grid gap-3 py-5 first:pt-0 sm:grid-cols-[1fr_180px] sm:items-center"><div><div className="font-semibold text-ink">{rule.label}</div><div className="mt-1 text-xs text-slate-400">{rule.hint}</div></div><div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span><input className="input pl-8" type="number" min="0" step="0.01" placeholder="Not configured" {...register(rule.key)} /><span className="mt-1 block text-right text-[11px] uppercase tracking-wider text-slate-400">per {rule.unit}</span></div></div>)}</div><div className="mt-6 flex justify-end"><button disabled={isSubmitting || !shop} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{isSubmitting ? 'Saving…' : 'Save pricing'}</button></div></form></div>;
}
